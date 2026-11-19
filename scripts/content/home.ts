// Homepage data: src/generated/home.json (small: no room, no item bodies) + its images in public/generated/home.
//   - hover previews: item.preview (image / GIF / mp4 / webm) → photo → YouTube thumbnail (vlogs) → cover
//   - touch thumbnails: a 96px square of the same still
//   - the portrait (site.photo) or an engraved placeholder bust, and the "door ajar" illustration
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import sharp from 'sharp';
import type { HomeData, HomeRow, Item, Links, PreviewMedia, RoomConfig, RoomDefaults, SiteConfig } from '../../src/types.ts';
import { shelfRoute } from '../../src/routes.ts';
import { defs } from '../../src/room/art/defs.ts';
import { INK, L, PAPER, R, SPOT, fill, hatch, ink, mix, n, poly } from '../../src/room/art/kit.ts';
import { MEDIA_DIR, OUT_DIR, PUBLIC_PREFIX, ROOT } from './paths.ts';
import { croppedPhoto } from './riso.ts';

const HOME_DIR = join(OUT_DIR, 'home');
const url = (...p: string[]) => `${PUBLIC_PREFIX}/home/${p.join('/')}`;
const out = (...p: string[]) => join(HOME_DIR, ...p);
const sha = (...parts: (string | Buffer)[]) => {
  const h = createHash('sha1');
  for (const p of parts) h.update(p).update('\0');
  return h.digest('hex').slice(0, 16);
};
const VERSION = '2';

/* ---------------- cache (one stamp per output) ---------------- */
const CACHE = join(ROOT, '.cache', 'home.json');
let cache: Record<string, string> = {};
try {
  cache = JSON.parse(readFileSync(CACHE, 'utf8'));
} catch {
  cache = {};
}
const fresh = (key: string, hash: string, file: string) => cache[key] === hash && existsSync(file);
const stamp = (key: string, hash: string) => (cache[key] = hash);

/* ---------------- inline Markdown (links + emphasis only) ---------------- */
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** `[text](url)`, `[text](links:github)`, `*em*`. Everything else is escaped. */
export function inlineMd(src: string, links: Links): string {
  const parts: string[] = [];
  let last = 0;
  const re = /\[([^\]]+)\]\(([^)\s]+)\)/g;
  let m: RegExpExecArray | null;
  const em = (s: string) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');
  while ((m = re.exec(src))) {
    parts.push(em(src.slice(last, m.index)));
    let href = m[2];
    if (href.startsWith('links:')) href = (links as unknown as Record<string, string>)[href.slice(6)] ?? '#';
    const internal = href.startsWith('/') || href.startsWith('#');
    const ext = !internal && !href.startsWith('mailto:');
    parts.push(`<a href="${esc(href)}"${internal ? ' data-internal' : ''}${ext ? ' target="_blank" rel="noopener noreferrer"' : ''}>${em(m[1])}</a>`);
    last = m.index + m[0].length;
  }
  parts.push(em(src.slice(last)));
  return parts.join('');
}
/** Plain text of inline Markdown (meta descriptions). */
export const plainMd = (s: string) => s.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*([^*]+)\*/g, '$1');

/* ---------------- previews + thumbnails ---------------- */
const PREVIEW_W = 560; // 2x of the 280px max
const THUMB = 96; // 2x of 48px
const VIDEO = new Set(['.mp4', '.webm', '.mov', '.m4v']);

interface Still {
  file: string; // a raster file sharp can read
  sig: string;
}

/** The still image a row's preview/thumbnail comes from (not the video case). */
function stillOf(item: Item): Still {
  const tryFile = (f: string | undefined) => (f && existsSync(f) ? f : null);
  const pv = item.preview && !VIDEO.has(extname(item.preview).toLowerCase()) ? tryFile(join(MEDIA_DIR, item.preview)) : null;
  const photo = item.photo ? tryFile(join(MEDIA_DIR, item.photo)) : null;
  const croppedFile = photo && item.photoCrop ? join(ROOT, '.cache', 'crops', `${item.id}-${sha(readFileSync(photo), item.photoCrop.join(','))}.png`) : null;
  const yt = item.youtubeId ? tryFile(join(MEDIA_DIR, 'youtube', `${item.youtubeId}.jpg`)) : null;
  const cover = join(OUT_DIR, 'covers', `${item.id}-400.webp`);
  const file = pv ?? (croppedFile && existsSync(croppedFile) ? croppedFile : photo) ?? yt ?? cover;
  return { file, sig: sha(readFileSync(file)) };
}

/** Cut a row's photo to its photoCrop (once; cached by content + crop) so previews and thumbs frame it the same. */
async function prepareCrop(item: Item): Promise<void> {
  if (!item.photo || !item.photoCrop) return;
  const f = join(MEDIA_DIR, item.photo);
  if (!existsSync(f)) return;
  const file = join(ROOT, '.cache', 'crops', `${item.id}-${sha(readFileSync(f), item.photoCrop.join(','))}.png`);
  if (existsSync(file)) return;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, await sharp(await croppedPhoto(f, item.photoCrop)).png().toBuffer());
}

async function previewOf(item: Item): Promise<PreviewMedia | null> {
  await prepareCrop(item);
  mkdirSync(out('previews'), { recursive: true });
  if (item.preview) {
    const f = join(MEDIA_DIR, item.preview);
    const ext = extname(f).toLowerCase();
    if (!existsSync(f)) console.warn(`  ! [${item.id}] preview "${item.preview}" not found in content/media - falling back`);
    else if (VIDEO.has(ext)) {
      const name = `${item.id}${ext === '.mov' || ext === '.m4v' ? '.mp4' : ext}`;
      copyFileSync(f, out('previews', name));
      const kb = readFileSync(f).length / 1024;
      if (kb > 3000) console.warn(`  ! [${item.id}] preview video is ${kb.toFixed(0)}KB: keep hover clips short (under ~2MB)`);
      // aspect is read in the browser (loadedmetadata); 16:9 until then
      return { kind: 'video', src: url('previews', name), w: 480, h: 270 };
    }
  }
  const still = stillOf(item);
  const isCover = still.file.includes(join('generated', 'covers'));
  const meta = await sharp(still.file, { animated: true }).metadata();
  const w0 = meta.width ?? 400;
  const h0 = (meta.pageHeight ?? meta.height) || 300;
  if (isCover) return { kind: 'image', src: `${PUBLIC_PREFIX}/covers/${item.id}-400.webp`, w: w0, h: h0 };
  const file = out('previews', `${item.id}.webp`);
  const hash = sha(VERSION, still.sig);
  const w = Math.min(PREVIEW_W, w0);
  const h = Math.round((w * h0) / w0);
  if (!fresh(`pv:${item.id}`, hash, file)) {
    // GIFs stay animated (as an animated webp, much smaller)
    await sharp(still.file, { animated: true }).rotate().resize(w).webp({ quality: 78, effort: 5 }).toFile(file);
    stamp(`pv:${item.id}`, hash);
  }
  return { kind: 'image', src: url('previews', `${item.id}.webp`), w, h };
}

async function thumbOf(item: Item): Promise<string> {
  mkdirSync(out('thumbs'), { recursive: true });
  const still = stillOf(item);
  const file = out('thumbs', `${item.id}.webp`);
  const hash = sha(VERSION, still.sig);
  if (!fresh(`th:${item.id}`, hash, file)) {
    await sharp(still.file).rotate().resize(THUMB, THUMB, { fit: 'cover', position: 'attention' }).webp({ quality: 74 }).toFile(file);
    stamp(`th:${item.id}`, hash);
  }
  return url('thumbs', `${item.id}.webp`);
}

/* ---------------- engraved art (standalone SVGs, loaded as <img>) ---------------- */
const svgDoc = (vb: string, inner: string, label: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" role="img" aria-label="${esc(label)}">${defs()}${inner}</svg>`;

/** The room's door, slightly ajar, warm ochre light spilling out across the floor. */
function doorAjar(): string {
  const W = 360, H = 300;
  const ox = 132, oy = 34, ow = 112, oh = 214; // the opening
  const floorY = oy + oh; // 248
  // the leaf swings inward on its left hinge: a trapezoid, free edge further away (shorter, nearer the hinge)
  const fx = ox + 70; // free edge x
  const leafTop = (u: number) => oy + u * 9;
  const leafBot = (u: number) => floorY - u * 6;
  const P = (u: number, v: number) => [ox + u * (fx - ox), leafTop(u) + v * (leafBot(u) - leafTop(u))];
  const quad = (u0: number, v0: number, u1: number, v1: number) => poly(...P(u0, v0), ...P(u1, v0), ...P(u1, v1), ...P(u0, v1));
  const leaf = quad(0, 0, 1, 1);
  const gap = R(fx, oy, ox + ow - fx, oh);
  const wedge = poly(fx + 2, floorY, ox + ow, floorY, ox + ow + 64, H, fx - 26, H);
  const casing = R(ox - 14, oy - 14, ow + 28, oh + 14);
  const cap = R(ox - 22, oy - 26, ow + 44, 12);
  const glowRays = L(fx + 6, oy + 30, fx + 30, oy + 30) + L(fx + 6, oy + 70, fx + 34, oy + 70);

  const colour =
    fill(R(0, 0, W, floorY - 18), mix(SPOT.burgundyTint, PAPER, 0.72)) +
    fill(casing + cap, SPOT.burgundyTint) +
    fill(R(0, floorY - 18, ox - 14, 18) + R(ox + ow + 14, floorY - 18, W, 18), SPOT.ochreTint) +
    fill(R(0, floorY, W, H - floorY), SPOT.ochreLight) +
    fill(R(ox, oy, ow, oh), SPOT.ochre) + // the lit room behind
    fill(gap, mix(SPOT.ochre, PAPER, 0.55)) +
    fill(wedge, mix(SPOT.ochre, PAPER, 0.25)) +
    fill(leaf, SPOT.ochreTint);

  let panels = '';
  for (const [v0, v1] of [[0.05, 0.25], [0.3, 0.55], [0.6, 0.95]] as const)
    for (const [u0, u1] of [[0.12, 0.46], [0.54, 0.88]] as const) panels += ink(quad(u0, v0, u1, v1), 0.8) + ink(quad(u0 + 0.05, v0 + 0.02, u1 - 0.05, v1 - 0.02), 0.45);
  const [kx, ky] = P(0.9, 0.55);
  let planks = '';
  for (let i = -2; i < 12; i++) planks += L(i * 36, floorY, i * 36 - 24, H);

  const inkL =
    hatch(R(0, 0, W, floorY - 18), 'wall') +
    hatch(leaf, 'h45d', 'opacity=".75"') + // the leaf faces away from the light
    hatch(quad(0, 0, 0.1, 1), 'h45d') +
    panels +
    ink(leaf, 1.3) +
    `<circle cx="${n(kx)}" cy="${n(ky)}" r="4" fill="${mix(SPOT.ochre, PAPER, 0.3)}" stroke="${INK}" stroke-width=".9"/>` +
    hatch(R(ox, oy, 10, oh), 'h45d', 'opacity=".5"') +
    ink(glowRays, 0.5, 'opacity=".45"') +
    hatch(casing, 'h45', 'opacity=".5"') +
    ink(casing, 1.4) +
    ink(R(ox, oy, ow, oh), 1) +
    ink(cap, 1.2) +
    ink(R(0, floorY - 18, ox - 14, 18) + R(ox + ow + 14, floorY - 18, W, 18), 1.1) +
    `<clipPath id="fl"><path d="${R(0, floorY, W, H - floorY)}"/></clipPath><g clip-path="url(#fl)">${ink(planks, 0.6, 'opacity=".7"')}${hatch(R(0, floorY, W, H - floorY), 'hh', 'opacity=".35"')}</g>` +
    ink(L(0, floorY, W, floorY), 1.4) +
    ink(L(fx + 2, floorY, fx - 26, H) + L(ox + ow, floorY, ox + ow + 64, H), 0.5, 'opacity=".5"');
  return svgDoc(`0 0 ${W} ${H}`, `<rect width="${W}" height="${H}" fill="${PAPER}"/><g class="c">${colour}</g><g class="i">${inkL}</g>`, 'An engraved door, slightly ajar, warm light spilling out');
}

/** Placeholder portrait: an engraved bust, head-and-shoulders, hatched on cream. */
function portraitPlaceholder(): string {
  const W = 400, H = 500;
  const head = `M200 96c46 0 74 36 74 88 0 30-8 56-22 74-12 16-30 26-52 26s-40-10-52-26c-14-18-22-44-22-74 0-52 28-88 74-88Z`;
  const neck = `M168 270c2 22 0 40-6 52h76c-6-12-8-30-6-52-10 8-22 12-32 12s-22-4-32-12Z`;
  const body = `M40 500c4-80 30-140 92-168 18-8 30-10 36-10h64c6 0 18 2 36 10 62 28 88 88 92 168Z`;
  const hair = `M90 60H310V200C298 166 270 146 230 140C202 158 164 164 112 206Z`; // clipped to the head
  const shade = `M200 80h200v420H200Z`;
  const colour = fill(`M200 250m-150 0a150 150 0 1 0 300 0a150 150 0 1 0 -300 0Z`, mix(SPOT.burgundyTint, PAPER, 0.35)) + fill(body, SPOT.burgundyTint);
  const inkL =
    hatch(R(0, 0, W, H), 'hv', 'opacity=".25"') +
    hatch(body, 'h45') +
    `<clipPath id="sh"><path d="${shade}"/></clipPath>` +
    `<g clip-path="url(#sh)">${hatch(body, 'x45', 'opacity=".55"')}${hatch(head + neck, 'h45')}</g>` +
    hatch(neck, 'h45d', 'opacity=".7"') +
    hatch(head, 'stip', 'opacity=".45"') +
    `<path d="${head}" fill="url(#h135)" opacity=".18"/>` +
    `<clipPath id="hd"><path d="${head}"/></clipPath><g clip-path="url(#hd)">${hatch(hair, 'x45d')}${ink(hair, 1.1)}</g>` +
    ink(body, 1.6) +
    ink(neck, 1.2) +
    ink(head, 1.6) +
    ink(`M166 336l34 34 34-34`, 0.9, 'opacity=".7"');
  return svgDoc(`0 0 ${W} ${H}`, `<rect width="${W}" height="${H}" fill="${PAPER}"/><g class="c">${colour}</g><g class="i">${inkL}</g>`, 'Placeholder portrait');
}

async function portraitOf(site: SiteConfig): Promise<HomeData['portrait']> {
  if (site.photo) {
    const f = join(MEDIA_DIR, site.photo);
    if (existsSync(f)) {
      // the hand-set crop (site.json photoCrop) frames face and shoulders; without one the whole photo
      const img = await croppedPhoto(f, site.photoCrop);
      const meta = await sharp(img).metadata();
      const ratio = (meta.height ?? 5) / (meta.width ?? 4);
      const ws = [360, 720];
      const hash = sha(VERSION, readFileSync(f), site.photoCrop?.join(',') ?? '');
      for (const w of ws) {
        const file = out(`portrait-${w}.webp`);
        if (!fresh(`portrait:${w}`, hash, file)) {
          await sharp(img).resize(w).webp({ quality: 80 }).toFile(file);
          stamp(`portrait:${w}`, hash);
        }
      }
      return {
        src: url('portrait-720.webp'),
        srcset: ws.map((w) => `${url(`portrait-${w}.webp`)} ${w}w`).join(', '),
        w: 720,
        h: Math.round(720 * ratio),
        alt: site.photoAlt.replace(/^TODO:\s*/, ''),
        placeholder: false,
      };
    }
    console.warn(`  ! site.json photo "${site.photo}" not found in content/media - using the placeholder`);
  }
  return { src: url('portrait.svg'), w: 400, h: 500, alt: 'Placeholder portrait (an engraved bust)', placeholder: true };
}

/* ---------------- rows ---------------- */
const clean = (s: string | undefined) => (s ?? '').trim();

async function row(item: Item): Promise<HomeRow> {
  const start = clean(item.start);
  const end = clean(item.end);
  const when = start ? `${start} – ${end || 'Present'}` : clean(item.year);
  return {
    id: item.id,
    type: item.type,
    route: item.route,
    title: item.title,
    line: clean(item.summary),
    org: clean(item.org) || item.title,
    role: clean(item.role) || clean(item.summary),
    when,
    context: clean(item.context),
    ...(item.placeholder ? { placeholder: true } : {}),
    tags: item.tags ?? [],
    links: [item.primaryLink, ...(item.secondaryLinks ?? [])].filter((l): l is NonNullable<typeof l> => !!l?.url),
    cover: item.cover,
    alt: item.alt ?? '',
    preview: await previewOf(item),
    thumb: await thumbOf(item),
  };
}

export async function buildHome(site: SiteConfig, links: Links, items: Item[], room: RoomConfig): Promise<HomeData['portrait']> {
  mkdirSync(HOME_DIR, { recursive: true });
  writeFileSync(out('door.svg'), doorAjar());
  writeFileSync(out('portrait.svg'), portraitPlaceholder());

  const of = (t: Item['type']) => items.filter((i) => i.type === t);
  const projects = of('project');
  const featured = projects.filter((p) => p.featured).slice(0, 3);
  const rest = projects.filter((p) => !featured.includes(p));
  const data: HomeData = {
    name: site.name,
    nameAlt: site.nameAlt,
    headline: clean(site.headline) || `Hello, friend. I’m ${site.name.split(/\s+/)[0]}.`,
    sayHiHeading: clean(site.sayHiHeading) || 'Say hi.',
    year: site.year,
    portrait: await portraitOf(site),
    bio: site.bio.map((p) => inlineMd(p, links)),
    info: site.info.map((r) => ({ label: r.label, html: inlineMd(r.value, links) })),
    currently: inlineMd(site.currently, links),
    sayHi: inlineMd(site.sayHi, links),
    links,
    experience: await Promise.all(of('experience').map(row)),
    featured: await Promise.all(featured.map(row)),
    projects: await Promise.all(rest.map(row)),
    vlogs: await Promise.all(of('vlog').map(row)),
    resumeRoute: items.find((i) => i.layout === 'resume')?.route ?? null,
    shelves: { experience: shelfRoute('experience'), project: shelfRoute('project'), vlog: shelfRoute('vlog') },
    tracks: room.music.tracks.length ? room.music.tracks.map((t) => t.title) : ['Slow Static'],
    art: { door: url('door.svg') },
  };
  const gen = join(ROOT, 'src/generated');
  mkdirSync(gen, { recursive: true });
  writeFileSync(join(gen, 'home.json'), JSON.stringify(data, null, 1));
  const defaults: RoomDefaults = { weather: room.window.weather, scenery: room.window.scenery };
  writeFileSync(join(gen, 'room-defaults.json'), JSON.stringify(defaults));
  mkdirSync(dirname(CACHE), { recursive: true });
  writeFileSync(CACHE, JSON.stringify(cache, null, 1));
  const result = data.portrait;
  console.log(`home: ${data.experience.length} experience, ${data.featured.length}+${data.projects.length} projects, ${data.vlogs.length} vlogs → src/generated/home.json`);
  return result;
}
