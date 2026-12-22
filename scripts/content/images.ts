// Cover pipeline (Covers agent). Given a resolved item, produce:
//   cover art panel (webp 400/800/1200), spine crop, OG image, optional gallery, plus shared textures.
// Pure JS print treatment (riso.ts), engraved placeholders (motifs.ts), text-to-path OG cards (og.ts).
// Cached by content hash: unchanged inputs skip all work.
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import type { Sharp, WebpOptions } from 'sharp';
import { color, tape } from '../../src/theme/tokens.ts';
import type { Item, Motif, SiteConfig } from '../../src/types.ts';
import { MEDIA_DIR, OUT_DIR, PUBLIC_PREFIX, ROOT } from './paths.ts';
import { renderMotif, seedOf } from './motifs.ts';
import { addFrame, artLayers, croppedPhoto, hexToRgb, photoGray, photoLayers, print, svgCoverage, WORK_H, WORK_W, type PhotoCrop } from './riso.ts';
import { ensureTextures } from './textures.ts';
import { OG_VERSION, photoFile, renderItemOg, renderSiteOg } from './og.ts';
import { SPINE } from '../../src/tape/titleFit.ts';

export type ItemWithoutImages = Omit<Item, 'cover' | 'spineArt' | 'og' | 'galleryOut'>;
type Result = Pick<Item, 'cover' | 'spineArt' | 'og' | 'galleryOut'>;

/** Bump to force a full regeneration. (The source of the pipeline files is also hashed in automatically.) */
export const PIPELINE_VERSION = 3;

const COVER_WIDTHS = [400, 800, 1200] as const;
const COVER_RATIO = WORK_H / WORK_W; // 1.1
const SPINE_PX = { w: Math.round(77 * 2 * (1 - SPINE.artTop * 2)), h: Math.round(77 * 2 * SPINE.artH) };
const BUDGET = { spine: 8 * 1024, cover800: 90 * 1024 };

const sha = (...parts: (string | Buffer)[]) => {
  const h = createHash('sha1');
  for (const p of parts) h.update(p).update('\0');
  return h.digest('hex').slice(0, 16);
};

const here = dirname(fileURLToPath(import.meta.url));
const PIPELINE_HASH = sha(
  String(PIPELINE_VERSION),
  ...['riso.ts', 'motifs.ts', 'images.ts', 'textures.ts', 'og.ts', 'otfonts.ts', '../../src/tape/titleFit.ts'].map((f) => readFileSync(join(here, f))),
);

/* ---------------- cache manifest ---------------- */

const CACHE_FILE = join(ROOT, '.cache', 'covers.json');
type Manifest = Record<string, string>;
let manifest: Manifest | null = null;
const getManifest = (): Manifest => {
  if (!manifest) {
    try {
      manifest = JSON.parse(readFileSync(CACHE_FILE, 'utf8'));
    } catch {
      manifest = {};
    }
  }
  return manifest!;
};
const saveManifest = () => {
  mkdirSync(dirname(CACHE_FILE), { recursive: true });
  writeFileSync(CACHE_FILE, JSON.stringify(manifest, null, 1));
};
const fresh = (key: string, hash: string, files: string[]) => getManifest()[key] === hash && files.every((f) => existsSync(f));
const remember = (key: string, hash: string) => {
  getManifest()[key] = hash;
  saveManifest();
};

/* ---------------- sources ---------------- */

const outPath = (...p: string[]) => join(OUT_DIR, ...p);
const url = (...p: string[]) => `${PUBLIC_PREFIX}/${p.join('/')}`;

async function fetchBuf(u: string): Promise<Buffer | null> {
  try {
    const res = await fetch(u, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const b = Buffer.from(await res.arrayBuffer());
    return b.length > 6000 ? b : null; // YouTube serves a tiny grey stub for missing sizes
  } catch {
    return null;
  }
}

async function youtubeThumb(id: string): Promise<string | null> {
  const dir = join(MEDIA_DIR, 'youtube');
  const file = join(dir, `${id}.jpg`);
  if (existsSync(file)) return file;
  const buf = (await fetchBuf(`https://img.youtube.com/vi/${id}/maxresdefault.jpg`)) ?? (await fetchBuf(`https://img.youtube.com/vi/${id}/hqdefault.jpg`));
  if (!buf) {
    console.warn(`  ! [${id}] YouTube thumbnail unavailable (offline?) - using the illustration`);
    return null;
  }
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, '.gitignore'), '*\n');
  writeFileSync(file, buf);
  return file;
}

interface Source {
  kind: 'photo' | 'motif';
  file?: string;
  /** Hand-set framing (item.photoCrop). */
  crop?: PhotoCrop;
  motif?: Motif;
  sig: string;
}

async function resolveSource(item: ItemWithoutImages): Promise<Source> {
  if (item.photo) {
    const f = join(MEDIA_DIR, item.photo);
    if (existsSync(f)) return { kind: 'photo', file: f, crop: item.photoCrop, sig: `photo:${sha(readFileSync(f))}:${item.photoCrop?.join(',') ?? ''}` };
    console.warn(`  ! [${item.id}] photo "${item.photo}" not found in content/media - using the illustration`);
  } else if (item.youtubeId) {
    const f = await youtubeThumb(item.youtubeId);
    if (f) return { kind: 'photo', file: f, sig: `yt:${sha(readFileSync(f))}` };
  }
  const motif = item.motif ?? 'document';
  return { kind: 'motif', motif, sig: `motif:${motif}` };
}

/* ---------------- encode helpers ---------------- */

async function encodeWebp(input: Sharp, startQ: number, budget: number | null, file: string, opts: WebpOptions = {}): Promise<void> {
  let q = startQ;
  let buf = await input.clone().webp({ quality: q, effort: 6, smartSubsample: true, ...opts }).toBuffer();
  while (budget && buf.length > budget && q > 38) {
    q -= 6;
    buf = await input.clone().webp({ quality: q, effort: 6, smartSubsample: true, ...opts }).toBuffer();
  }
  if (budget && buf.length > budget) console.warn(`  ! ${file} is ${(buf.length / 1024).toFixed(1)}KB (budget ${(budget / 1024).toFixed(0)}KB)`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, buf);
}

/* ---------------- art ---------------- */

async function renderArt(item: ItemWithoutImages, src: Source, artHash: string) {
  const w = WORK_W;
  const h = WORK_H;
  let layers: { ink: Float32Array; accent: Float32Array };
  if (src.kind === 'photo') {
    const img = src.crop ? await croppedPhoto(src.file!, src.crop) : src.file!;
    layers = photoLayers(await photoGray(img, w, h, src.crop ? 'centre' : 'attention'), w, h);
  } else {
    const art = renderMotif(src.motif!, item.id);
    const [ink, acc] = await Promise.all([svgCoverage(art.ink, w, h), svgCoverage(art.accent, w, h)]);
    layers = artLayers(ink, acc, w, h);
  }
  addFrame(layers.ink, w, h);
  const raw = print({
    w,
    h,
    ink: layers.ink,
    accent: layers.accent,
    inkRgb: hexToRgb(color.ink),
    accentRgb: hexToRgb(item.accentHex),
    paperRgb: hexToRgb(tape.cream),
    seed: seedOf(item.id) & 0xffff,
  });
  const base = () => sharp(raw, { raw: { width: w, height: h, channels: 3 } });
  const id = item.id;
  for (const cw of COVER_WIDTHS) {
    const img = base().resize(cw, Math.round(cw * COVER_RATIO), { kernel: 'lanczos3' });
    await encodeWebp(img, cw === 400 ? 80 : 78, cw === 800 ? BUDGET.cover800 : null, outPath('covers', `${id}-${cw}.webp`));
  }
  // spine crop: centre-ish region, rendered from the full-res print so the dots stay crisp at 2x
  const cropW = Math.round(w * 0.62);
  const cropH = Math.round((cropW * SPINE_PX.h) / SPINE_PX.w);
  const left = Math.round((w - cropW) / 2);
  const top = Math.max(0, Math.min(h - cropH, Math.round(h * 0.47 - cropH / 2)));
  const spine = base().extract({ left, top, width: cropW, height: cropH }).resize(SPINE_PX.w, SPINE_PX.h, { kernel: 'lanczos3' });
  await encodeWebp(spine, 72, BUDGET.spine, outPath('spines', `${id}.webp`));
  remember(`art:${id}`, artHash);
}

/* ---------------- gallery ---------------- */

export async function renderGallery(item: ItemWithoutImages): Promise<Item['galleryOut']> {
  if (!item.gallery?.length) return undefined;
  const out: NonNullable<Item['galleryOut']> = [];
  for (let i = 0; i < item.gallery.length; i++) {
    const g = item.gallery[i];
    const f = join(MEDIA_DIR, g.src);
    if (!existsSync(f)) {
      console.warn(`  ! [${item.id}] gallery image "${g.src}" not found`);
      continue;
    }
    const files = [800, 1400].map((w) => outPath('gallery', `${item.id}-${i}-${w}.webp`));
    const key = `gal:${item.id}:${i}`;
    const hash = sha(PIPELINE_HASH, readFileSync(f));
    const meta = await sharp(f).rotate().metadata();
    const ratio = (meta.height ?? 1) / (meta.width ?? 1);
    if (!fresh(key, hash, files)) {
      for (const w of [800, 1400]) {
        await encodeWebp(sharp(f).rotate().resize(w, null, { withoutEnlargement: true }), 80, null, outPath('gallery', `${item.id}-${i}-${w}.webp`));
      }
      remember(key, hash);
    }
    out.push({
      src: url('gallery', `${item.id}-${i}-800.webp`),
      srcset: `${url('gallery', `${item.id}-${i}-800.webp`)} 800w, ${url('gallery', `${item.id}-${i}-1400.webp`)} 1400w`,
      width: 800,
      height: Math.round(800 * ratio),
      alt: g.alt,
      caption: g.caption,
    });
  }
  return out;
}

/* ---------------- main ---------------- */

export async function processItemImages(item: ItemWithoutImages): Promise<Result> {
  await ensureTextures(PIPELINE_HASH);
  const src = await resolveSource(item);
  const id = item.id;
  const coverFiles = COVER_WIDTHS.map((w) => outPath('covers', `${id}-${w}.webp`));
  const spineFile = outPath('spines', `${id}.webp`);
  const artHash = sha(PIPELINE_HASH, id, src.sig, item.accentHex);

  if (!fresh(`art:${id}`, artHash, [...coverFiles, spineFile])) {
    const t0 = Date.now();
    await renderArt(item, src, artHash);
    console.log(`  art  ${id} (${src.kind}${src.motif ? ':' + src.motif : ''}) ${Date.now() - t0}ms`);
  }

  // its link-preview image is drawn later, with the others (generateOgImages: it needs the portrait)
  const height = Math.round(800 * COVER_RATIO);
  return {
    cover: {
      src: url('covers', `${id}-800.webp`),
      srcset: COVER_WIDTHS.map((w) => `${url('covers', `${id}-${w}.webp`)} ${w}w`).join(', '),
      width: 800,
      height,
    },
    spineArt: { src: url('spines', `${id}.webp`), width: SPINE_PX.w, height: SPINE_PX.h },
    og: url('og', `${id}.jpg`),
    galleryOut: await renderGallery(item),
  };
}

/**
 * Link-preview images (Open Graph) for the homepage and every page, in the gallery style (og.ts).
 * Call once, after the items and the homepage portrait (About's photo) have been built.
 */
export async function generateOgImages(items: Item[], site: SiteConfig, portrait: string | null): Promise<void> {
  const bytes = (f: string | null) => (f && existsSync(f) ? readFileSync(f) : '');
  const file = outPath('og', 'site.jpg');
  mkdirSync(dirname(file), { recursive: true });
  // the globe uses every photo, so the homepage preview depends on all of them
  const photos = [...new Set(items.flatMap((i) => [photoFile(i, portrait)]).filter((f): f is string => !!f))];
  const siteHash = sha(OG_VERSION, site.name, ...items.map((i) => `${i.id}|${i.type}|${i.order}`), ...photos.map((f) => sha(f, bytes(f))));
  if (!fresh('og:site', siteHash, [file])) {
    await renderSiteOg(items, site, portrait, file);
    remember('og:site', siteHash);
  }
  for (const item of items) {
    const ogFile = outPath('og', `${item.id}.jpg`);
    const photo = photoFile(item, portrait);
    const h = sha(OG_VERSION, item.title, item.kicker, item.year, site.name, bytes(photo));
    if (fresh(`og:${item.id}`, h, [ogFile])) continue;
    await renderItemOg(item, photo, site, ogFile);
    remember(`og:${item.id}`, h);
  }
  console.log(`og: ${items.length + 1} link previews → public/generated/og`);
}

void statSync;
