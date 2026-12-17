// Homepage data: src/generated/home.json (small: no room, no item bodies) + its images in public/generated/home.
//   - hover previews: item.preview (image / GIF / mp4 / webm) → photo → YouTube thumbnail (vlogs) → cover
//   - touch thumbnails: a 96px square of the same still
//   - the portrait (site.photo) or an engraved placeholder bust, and the "door ajar" illustration
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import type { HomeData, Item, Links, RoomConfig, RoomDefaults, SiteConfig } from '../../src/types.ts';
import { shelfRoute } from '../../src/routes.ts';
import { defs } from '../../src/room/art/defs.ts';
import { PAPER, R, SPOT, fill, hatch, ink, mix } from '../../src/room/art/kit.ts';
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

/* ---------------- engraved art (standalone SVGs, loaded as <img>) ---------------- */
const svgDoc = (vb: string, inner: string, label: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" role="img" aria-label="${esc(label)}">${defs()}${inner}</svg>`;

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

const clean = (s: string | undefined) => (s ?? '').trim();

export async function buildHome(site: SiteConfig, links: Links, items: Item[], room: RoomConfig): Promise<HomeData['portrait']> {
  mkdirSync(HOME_DIR, { recursive: true });
  writeFileSync(out('portrait.svg'), portraitPlaceholder());

  const data: HomeData = {
    name: site.name,
    nameAlt: site.nameAlt,
    headline: clean(site.headline) || `Hello, friend. I’m ${site.name.split(/\s+/)[0]}.`,
    year: site.year,
    portrait: await portraitOf(site),
    bio: site.bio.map((p) => inlineMd(p, links)),
    info: site.info.map((r) => ({ label: r.label, html: inlineMd(r.value, links) })),
    links,
    resumeRoute: items.find((i) => i.layout === 'resume')?.route ?? null,
    contactRoute: items.find((i) => i.layout === 'contact')?.route ?? null,
    shelves: { experience: shelfRoute('experience'), project: shelfRoute('project'), start: shelfRoute(site.startShelf) },
  };
  const gen = join(ROOT, 'src/generated');
  mkdirSync(gen, { recursive: true });
  writeFileSync(join(gen, 'home.json'), JSON.stringify(data, null, 1));
  const defaults: RoomDefaults = { weather: room.window.weather, scenery: room.window.scenery };
  writeFileSync(join(gen, 'room-defaults.json'), JSON.stringify(defaults));
  mkdirSync(dirname(CACHE), { recursive: true });
  writeFileSync(CACHE, JSON.stringify(cache, null, 1));
  const result = data.portrait;
  console.log('home: intro → src/generated/home.json');
  return result;
}
