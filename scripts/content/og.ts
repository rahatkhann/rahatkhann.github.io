// Link-preview (Open Graph) images, 1200x630, in the gallery redesign's style: near-black paper, the violet
// monogram and wordmark (Instrument Serif, "Khan" in italic), Manrope labels, and the photographs.
// Text is converted to SVG paths with opentype.js (sharp/librsvg can't use the web fonts); photos are
// composited with sharp.
//   site: the homepage as it first appears: identity on the left, the photo globe on the right
//   item: a project / experience / page: its title on the left, its photograph on the right
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import type { OverlayOptions } from 'sharp';
import type { Item, SiteConfig } from '../../src/types.ts';
import { RK_PATHS } from '../../src/frame/rk.ts';
import { displayFont, displayItalicFont, manropeFont, textPath, type Font } from './otfonts.ts';
import { ROOT } from './paths.ts';

/** Bump to regenerate every preview (the build caches them by content). */
export const OG_VERSION = 'gallery-4';

const W = 1200;
const H = 630;
// the gallery palette (src/gallery/gallery.css)
const PAPER = '#090a13';
const VIOLET = '#a28aff';
const ACCENT = '#bfafff';
const INK = '#f1effb';
const SUB = '#c7c4dc';
const MUTED = '#adaac4';
const RULE = '#42415b';

const n1 = (n: number) => Math.round(n * 10) / 10;
const GALLERY_DIR = join(ROOT, 'src', 'gallery', 'images');

/** The photograph the site shows for an item (src/gallery/photos.ts), as a file; null if none. */
export function photoFile(item: Pick<Item, 'id'>, portrait?: string | null): string | null {
  if (item.id === 'about' && portrait && existsSync(portrait)) return portrait;
  const f = join(GALLERY_DIR, `${item.id}.webp`);
  return existsSync(f) ? f : null;
}

/** The RK monogram (80 x 62 units) as an SVG group at (x, y), `w` wide. */
const monogram = (x: number, y: number, w: number, fill: string) =>
  `<g transform="translate(${n1(x)} ${n1(y)}) scale(${n1(w / 80 * 1000) / 1000})" fill="${fill}">${RK_PATHS}</g>`;

/** "Rahat Khan" with the last word in italic, like the site's wordmark. Returns paths + width. */
function wordmark(reg: Font, ital: Font, name: string, x: number, y: number, size: number): { svg: string; width: number } {
  const m = name.match(/^(.*\s)(\S+)$/);
  const first = m ? m[1] : name;
  const last = m ? m[2] : '';
  const a = textPath(reg, first, { x, y, size, tracking: -0.025 });
  const b = last ? textPath(ital, last, { x: x + a.width, y, size, tracking: -0.025 }) : { d: '', width: 0 };
  // two paths: librsvg drops the second word when both are joined into one path
  return { svg: `<path d="${a.d}" fill="${VIOLET}"/>` + (b.d ? `<path d="${b.d}" fill="${VIOLET}"/>` : ''), width: a.width + b.width };
}

/** Greedy word wrap by measured width. */
function wrap(font: Font, text: string, size: number, maxW: number, tracking = 0): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const tryLine = line ? `${line} ${w}` : w;
    if (line && textPath(font, tryLine, { x: 0, y: 0, size, tracking }).width > maxW) {
      lines.push(line);
      line = w;
    } else line = tryLine;
  }
  if (line) lines.push(line);
  return lines;
}

/** A photo cut to `w` x `h` (cover crop, centred). */
const cropped = (file: string, w: number, h: number) =>
  sharp(file).rotate().resize(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), { fit: 'cover', position: 'centre' });

/* ---------------- the photo globe (same layout as src/gallery/globe.ts on first paint) ---------------- */
const TW = 92;
const TH = 114;
interface Tile { x: number; y: number; z: number; radius: number; size: number; pick: number; src: number }

function constellation(count: number): Tile[] {
  let seed = 7021;
  const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  return Array.from({ length: count }, (_, i) => {
    const y = 1 - (2 * (i + random())) / count;
    const angle = i * 2.39996323 + random() * 0.105;
    const ring = Math.sqrt(1 - y * y);
    return { x: ring * Math.cos(angle), y, z: ring * Math.sin(angle), radius: 0.88 + random() * 0.12, size: 0.52 + random() * 0.67, pick: random(), src: 0 };
  });
}

/** The homepage's photo list, in the globe's order: each item's photo + its numbered extras, then two scenes. */
function globeSources(items: Item[], portrait: string | null): string[] {
  const priority = (i: Item) => (i.id === 'about' ? 0 : i.type === 'project' ? 1 : i.type === 'experience' ? 2 : 3);
  const all = [...items].sort((a, b) => priority(a) - priority(b) || a.order - b.order);
  const out: string[] = [];
  for (const it of all) {
    const p = photoFile(it, portrait);
    if (p) out.push(p);
    for (let k = 1; existsSync(join(GALLERY_DIR, `${it.id}-${k}.webp`)); k++) out.push(join(GALLERY_DIR, `${it.id}-${k}.webp`));
  }
  for (const [name, owner] of [['la', 'about'], ['scope', 'makers']]) {
    const f = join(GALLERY_DIR, `${name}.webp`);
    if (items.some((i) => i.id === owner) && existsSync(f)) out.push(f);
  }
  return out;
}

/** Tiles of the globe, `size` px square, painted onto (ox, oy). Back to front, faded with depth like the site. */
async function globe(items: Item[], portrait: string | null, ox: number, oy: number, size: number): Promise<OverlayOptions[]> {
  const sources = globeSources(items, portrait);
  if (!sources.length) return [];
  const tiles = constellation(425);
  // assign photos so repeats sit on different parts of the sphere (as the site does)
  const previous = new Map<number, Tile[]>();
  for (const t of tiles) {
    const first = Math.floor(t.pick * sources.length);
    let best = Infinity;
    for (let j = 0; j < sources.length; j++) {
      const src = (first + j) % sources.length;
      let nearest = -1;
      for (const o of previous.get(src) ?? []) nearest = Math.max(nearest, t.x * o.x + t.y * o.y + t.z * o.z);
      if (nearest < best) {
        best = nearest;
        t.src = src;
      }
      if (best < 0.89) break;
    }
    if (!previous.has(t.src)) previous.set(t.src, []);
    previous.get(t.src)!.push(t);
  }
  // the opening rotation
  const yaw = 0.47, pitch = -0.19;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const half = size / 2;
  const radius = half * 0.79;
  const unit = radius * 0.073;
  const placed = tiles.map((t) => {
    const a = cy * t.x + sy * t.z;
    const b = cy * t.z - sy * t.x;
    const z = sp * t.y + cp * b;
    const y = cp * t.y - sp * b;
    const depth = z * t.radius;
    const scale = 1 / (1 - 0.17 * depth);
    const w = unit * t.size * scale * (1 + 0.23 * depth);
    return { src: t.src, depth, px: half + radius * a * scale * t.radius, py: half + radius * y * scale * t.radius, w, h: (w * TH) / TW };
  });
  placed.sort((p, q) => p.depth - q.depth);
  const bg = [0x10, 0x0e, 0x10];
  const overlays: OverlayOptions[] = [];
  for (const t of placed) {
    const w = Math.round(t.w);
    const h = Math.round(t.h);
    if (w < 2 || h < 2) continue;
    // fading by depth = mixing toward the paper colour (the background is opaque and flat)
    const alpha = Math.min(1, 0.84 + 0.48 * t.depth);
    let img = cropped(sources[t.src], w, h).removeAlpha();
    if (alpha < 1) img = img.linear([alpha, alpha, alpha], bg.map((c) => c * (1 - alpha)));
    overlays.push({ input: await img.png().toBuffer(), left: Math.round(ox + t.px - w / 2), top: Math.round(oy + t.py - h / 2) });
  }
  return overlays;
}

async function compose(svg: string, overlays: OverlayOptions[], outFile: string): Promise<void> {
  const textLayer = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${svg}</svg>`);
  await sharp({ create: { width: W, height: H, channels: 3, background: PAPER } })
    .composite([...overlays, { input: textLayer, left: 0, top: 0 }])
    .jpeg({ quality: 86, mozjpeg: true, chromaSubsampling: '4:4:4' }) // 4:4:4 keeps the thin violet type crisp
    .toFile(outFile);
}

/** The homepage preview: identity on the left, the photo globe on the right. */
export async function renderSiteOg(items: Item[], site: SiteConfig, portrait: string | null, outFile: string): Promise<void> {
  const [reg, ital, sans5, sans6] = await Promise.all([displayFont(), displayItalicFont(), manropeFont(500), manropeFont(600)]);
  const L = 76;
  let svg = monogram(L, 66, 70, VIOLET);
  // the wordmark, as large as fits the left column
  let size = 128;
  let wm = wordmark(reg, ital, site.name, L - 4, 0, size);
  if (wm.width > 520) {
    size = Math.floor((size * 520) / wm.width);
    wm = wordmark(reg, ital, site.name, L - 4, 0, size);
  }
  const base = 330;
  svg += wordmark(reg, ital, site.name, L - 4, base, size).svg;
  // the subtitle, one fact per line (site.json subtitle: "Electrical & Computer Engineering · USC")
  const lines = ['Electrical & Computer Engineering', 'University of Southern California'];
  lines.forEach((l, i) => (svg += `<path d="${textPath(sans5, l, { x: L, y: base + 62 + i * 38, size: 26, tracking: 0.005 }).d}" fill="${SUB}"/>`));
  svg += `<rect x="${L}" y="${H - 104}" width="460" height="1" fill="${RULE}"/>`;
  svg += `<path d="${textPath(sans6, 'About Me  ·  Projects  ·  Experience', { x: L, y: H - 64, size: 19, tracking: 0.01 }).d}" fill="${MUTED}"/>`;
  const G = 600; // the globe's square
  const overlays = await globe(items, portrait, W - G - 18, (H - G) / 2, G);
  await compose(svg, overlays, outFile);
}

/** A page's preview: kicker, title and year on the left, its photograph on the right, the wordmark at the foot. */
export async function renderItemOg(item: Item, photo: string | null, site: SiteConfig, outFile: string): Promise<void> {
  const [reg, ital, sans5, sans6] = await Promise.all([displayFont(), displayItalicFont(), manropeFont(500), manropeFont(600)]);
  const L = 76;
  const textW = photo ? 560 : W - 2 * L;
  let svg = '';
  // kicker
  svg += `<path d="${textPath(sans6, item.kicker.replace(/^TODO:?\s*/, '').toUpperCase(), { x: L, y: 112, size: 18, tracking: 0.12 }).d}" fill="${ACCENT}"/>`;
  // title: largest size that fits in three lines
  const title = item.title.replace(/^TODO:?\s*/, '');
  let size = 92;
  let lines = wrap(reg, title, size, textW, -0.03);
  while (lines.length > 3 && size > 52) {
    size -= 6;
    lines = wrap(reg, title, size, textW, -0.03);
  }
  const lead = size * 1.0;
  let y = 112 + 28 + size * 0.86;
  for (const l of lines.slice(0, 3)) {
    svg += `<path d="${textPath(reg, l, { x: L - 3, y, size, tracking: -0.03 }).d}" fill="${INK}"/>`;
    y += lead;
  }
  // when (projects and experience; the "Me" pages have no dates worth showing)
  const when = item.type === 'me' ? '' : item.year.replace(/^TODO:?\s*/, '');
  if (when) svg += `<path d="${textPath(sans5, when, { x: L, y: y + 8, size: 22, tracking: 0.005 }).d}" fill="${MUTED}"/>`;
  // the foot: monogram + wordmark
  svg += `<rect x="${L}" y="${H - 104}" width="${Math.min(460, textW)}" height="1" fill="${RULE}"/>`;
  svg += monogram(L, H - 88, 50, VIOLET);
  svg += wordmark(reg, ital, site.name, L + 66, H - 52, 44).svg;
  const overlays: OverlayOptions[] = [];
  if (photo) {
    const pw = 476;
    const ph = H - 2 * 56;
    overlays.push({ input: await cropped(photo, pw, ph).removeAlpha().png().toBuffer(), left: W - pw - 56, top: 56 });
  }
  await compose(svg, overlays, outFile);
}
