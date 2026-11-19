// The room's family photo album (room.json → album): per photo, at build time,
//   - a small duotone "print" for the standing frame on the bookcase: ink → ochre → cream, lifted
//     blacks and softened whites (slightly reduced contrast), a fine deterministic grain;
//   - the full-colour original, web-sized, which the album lightbox loads only when it opens.
// Cached by content hash, like the covers.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import { color, tape } from '../../src/theme/tokens.ts';
import type { AlbumPhoto } from '../../src/types.ts';
import { MEDIA_DIR, OUT_DIR, PUBLIC_PREFIX, ROOT } from './paths.ts';

const VERSION = '1';
const PRINT_W = 240; // the frame opening is ~50 scene units: 240px is crisp at 2x on every screen
const FULL_WS = [960, 1600];
const DIR = join(OUT_DIR, 'room');
const url = (f: string) => `${PUBLIC_PREFIX}/room/${f}`;

const CACHE = join(ROOT, '.cache', 'album.json');
let cache: Record<string, string> = {};
try {
  cache = JSON.parse(readFileSync(CACHE, 'utf8'));
} catch {
  cache = {};
}
const sha = (...parts: (string | Buffer)[]) => {
  const h = createHash('sha1');
  for (const p of parts) h.update(p).update('\0');
  return h.digest('hex').slice(0, 16);
};

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** The print's three inks: shadows, mid-tones, highlights (the paper). */
const STOPS: [number, number[]][] = [
  [0, rgb('#2B211D')], // ink, a touch lifted from color.ink
  [0.52, rgb(tape.ochre)],
  [1, rgb(color.paper)],
];
const ramp = (t: number) => {
  for (let i = 1; i < STOPS.length; i++) {
    const [t1, c1] = STOPS[i];
    const [t0, c0] = STOPS[i - 1];
    if (t <= t1) {
      const u = (t - t0) / (t1 - t0);
      return c0.map((v, k) => v + (c1[k] - v) * u);
    }
  }
  return STOPS[STOPS.length - 1][1];
};

/** Duotone print: greyscale → reduced contrast → ochre-and-ink ramp → grain. */
async function printOf(src: Buffer, seed: string): Promise<Buffer> {
  const { data, info } = await sharp(src)
    .rotate()
    .resize(PRINT_W, Math.round((PRINT_W * 3) / 4), { fit: 'cover', position: 'attention' })
    .greyscale()
    .normalise({ lower: 1, upper: 99 })
    .raw()
    .toBuffer({ resolveWithObject: true });
  // deterministic grain (same output every build)
  let s = parseInt(seed.slice(0, 8), 16) || 1;
  const rand = () => ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) | 0), ((s >>> 0) % 10000) / 10000);
  const out = Buffer.alloc(info.width * info.height * 3);
  for (let i = 0; i < info.width * info.height; i++) {
    const g = data[i] / 255;
    const t = 0.1 + 0.8 * g; // slightly reduced contrast: no pure black, no pure white
    const grain = (rand() - 0.5) * 0.09;
    const c = ramp(Math.min(1, Math.max(0, t + grain)));
    out[i * 3] = c[0];
    out[i * 3 + 1] = c[1];
    out[i * 3 + 2] = c[2];
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 3 } }).webp({ quality: 80, effort: 5 }).toBuffer();
}

/** Fill in the generated urls (print + full) for each album photo whose file exists. */
export async function buildAlbum(album: AlbumPhoto[]): Promise<AlbumPhoto[]> {
  mkdirSync(DIR, { recursive: true });
  const out: AlbumPhoto[] = [];
  for (const [i, p] of album.entries()) {
    const f = join(MEDIA_DIR, p.file);
    if (!existsSync(f)) {
      console.warn(`  ! room.json album: "${p.file}" not found in content/media - skipped`);
      continue;
    }
    const buf = readFileSync(f);
    const id = `photo-${i + 1}`;
    const hash = sha(VERSION, buf);
    const meta = await sharp(buf).rotate().metadata();
    const W = meta.width ?? 1600, H = meta.height ?? 1200;
    const printFile = join(DIR, `${id}-print-${hash.slice(0, 8)}.webp`);
    if (cache[`print:${id}`] !== hash || !existsSync(printFile)) {
      writeFileSync(printFile, await printOf(buf, hash));
      cache[`print:${id}`] = hash;
    }
    const fulls: string[] = [];
    for (const w of FULL_WS.filter((w) => w <= W || w === FULL_WS[0])) {
      const name = `${id}-${w}-${hash.slice(0, 8)}.webp`;
      const file = join(DIR, name);
      if (cache[`full:${id}:${w}`] !== hash || !existsSync(file)) {
        await sharp(buf).rotate().resize(Math.min(w, W)).webp({ quality: 82, effort: 5 }).toFile(file);
        cache[`full:${id}:${w}`] = hash;
      }
      fulls.push(`${url(name)} ${Math.min(w, W)}w`);
    }
    out.push({
      ...p,
      id,
      print: url(`${id}-print-${hash.slice(0, 8)}.webp`),
      full: fulls[fulls.length - 1].split(' ')[0],
      fullSrcset: fulls.join(', '),
      w: W,
      h: H,
    });
  }
  mkdirSync(dirname(CACHE), { recursive: true });
  writeFileSync(CACHE, JSON.stringify(cache, null, 1));
  console.log(`album: ${out.length} photo${out.length === 1 ? '' : 's'} → public/generated/room`);
  return out;
}
