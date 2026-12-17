// Shared procedural textures (generated once, tiny): paper grain, worn-cardboard spine, cover edge wear.
// Used as CSS overlays on the tape faces. Output: public/generated/textures/*.webp
import { mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { OUT_DIR } from './paths.ts';

export const TEXTURE_DIR = join(OUT_DIR, 'textures');
export const TEXTURE_FILES = ['paper-grain.webp', 'paper-grain-a.webp', 'spine-wear.webp', 'cover-wear.webp', 'cloth.webp'];

function hash(x: number, y: number, s: number): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
/** value noise that wraps with the given period (tileable) */
function pnoise(x: number, y: number, cell: number, period: number, seed: number): number {
  const gx = x / cell;
  const gy = y / cell;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const fx = gx - x0;
  const fy = gy - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const P = Math.max(1, Math.round(period / cell));
  const w = (n: number) => ((n % P) + P) % P;
  const a = hash(w(x0), w(y0), seed);
  const b = hash(w(x0 + 1), w(y0), seed);
  const c = hash(w(x0), w(y0 + 1), seed);
  const d = hash(w(x0 + 1), w(y0 + 1), seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Bookcloth / linen weave (tileable, grayscale multiply layer, near white).
 * Warp and weft threads with slubs (thickness variation) and a soft mottle, like book cloth.
 */
async function clothWeave(): Promise<Buffer> {
  const N = 192;
  const P = 3; // thread pitch (px)
  const buf = Buffer.alloc(N * N * 3);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const cx = x % P;
      const cy = y % P;
      const col = Math.floor(x / P);
      const row = Math.floor(y / P);
      // over/under: alternate which thread is on top in a plain weave
      const warpTop = (col + row) % 2 === 0;
      const slubX = pnoise(x, y, 24, N, 51); // thickness variation along threads
      const slubY = pnoise(y, x, 24, N, 52);
      const warp = 1 - Math.abs(cx - (P - 1) / 2) / (P / 2); // 1 at the thread centre
      const weft = 1 - Math.abs(cy - (P - 1) / 2) / (P / 2);
      const thread = warpTop ? warp * (0.7 + 0.3 * slubX) : weft * (0.7 + 0.3 * slubY);
      const gapDark = (1 - Math.max(warp, weft)) * 0.6; // the tiny holes between threads
      const mott = pnoise(x, y, 48, N, 61);
      let v = 250 - 16 * gapDark - 10 * (1 - thread) - 6 * (1 - mott) - 4 * hash(x, y, 71);
      v = Math.max(206, Math.min(255, v));
      const i = (y * N + x) * 3;
      buf[i] = v;
      buf[i + 1] = v - 1;
      buf[i + 2] = v - 3;
    }
  return sharp(buf, { raw: { width: N, height: N, channels: 3 } }).webp({ quality: 82, effort: 6 }).toBuffer();
}

async function paperGrain(): Promise<Buffer> {
  const N = 256;
  const buf = Buffer.alloc(N * N * 3);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const fine = hash(x, y, 11);
      const fibre = pnoise(x, y, 3, N, 21);
      const mott = pnoise(x, y, 64, N, 31);
      const mid = pnoise(x, y, 16, N, 41);
      // multiply layer: near white, darker flecks and mottling
      let v = 249 - 4 * (1 - mott) - 3 * (1 - mid) - 8 * Math.max(0, fibre - 0.5) - 5 * (1 - fine) * fibre;
      v = Math.max(214, Math.min(255, v));
      const i = (y * N + x) * 3;
      buf[i] = v;
      buf[i + 1] = v - 1.5;
      buf[i + 2] = v - 5; // warm
    }
  return sharp(buf, { raw: { width: N, height: N, channels: 3 } }).webp({ quality: 86, effort: 6 }).toBuffer();
}

/**
 * The same grain as a translucent layer for normal blending: a warm dark tint whose alpha reproduces
 * the multiply darkening of paperGrain() to within ~1% (R, G, B darken by about 0.55 : 0.68 : 1).
 * The faces use this instead of mix-blend-mode: multiply, which made Chrome give every grain layer its
 * own blended render surface: slow to raster on the 3D flip card and when a detail page opens.
 */
async function paperGrainAlpha(): Promise<Buffer> {
  const N = 256;
  const buf = Buffer.alloc(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const fine = hash(x, y, 11);
      const fibre = pnoise(x, y, 3, N, 21);
      const mott = pnoise(x, y, 64, N, 31);
      const mid = pnoise(x, y, 16, N, 41);
      let v = 249 - 4 * (1 - mott) - 3 * (1 - mid) - 8 * Math.max(0, fibre - 0.5) - 5 * (1 - fine) * fibre;
      v = Math.max(214, Math.min(255, v));
      const i = (y * N + x) * 4;
      buf[i] = 115;
      buf[i + 1] = 81;
      buf[i + 2] = 0;
      buf[i + 3] = Math.round(255 * (1 - (v - 5) / 255));
    }
  return sharp(buf, { raw: { width: N, height: N, channels: 4 } }).webp({ quality: 86, alphaQuality: 100, effort: 6 }).toBuffer();
}

/** RGBA wear layer: light scuffed edges (paper showing through), faint dark smudges. */
async function wearLayer(w: number, h: number, o: { seed: number; edge: number; corner: number; smudge: number; scuffs: number; crease?: boolean }): Promise<Buffer> {
  const buf = Buffer.alloc(w * h * 4);
  const S = w / 192; // scale relative to the spine texture
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dEdge = Math.min(x, w - 1 - x, y, h - 1 - y);
      const dx = Math.min(x, w - 1 - x);
      const dy = Math.min(y, h - 1 - y);
      const dCorner = Math.hypot(dx, dy); // distance to the nearest corner
      const n1 = pnoise(x, y, 5 * S, 99999, o.seed);
      const n2 = pnoise(x, y, 22 * S, 99999, o.seed + 1);
      const n3 = pnoise(x, y, 2, 99999, o.seed + 2);
      // edge wear: ragged band
      const band = o.edge * S * (0.55 + 0.9 * n2);
      let edge = smooth(band, 0, dEdge + (n1 - 0.5) * 7 * S) * (0.35 + 0.65 * smooth(0.25, 0.8, n1 * 0.6 + n3 * 0.5));
      // corner rubs
      edge = Math.max(edge, smooth(o.corner * S, 0, dCorner + (n1 - 0.5) * 20 * S) * (0.5 + 0.5 * n2));
      let r = 244;
      let g = 236;
      let b = 218;
      let a = Math.min(0.9, edge * 0.95);
      // dark smudges
      const sm = Math.max(0, pnoise(x, y, 18 * S, 99999, o.seed + 3) - 0.7) * 1.2 * o.smudge * (0.6 + n3 * 0.8);
      if (sm > a) {
        // dark-only grime (never pale blotches)
        r = 40;
        g = 28;
        b = 20;
        a = Math.min(0.06, sm);
      }
      const i = (y * w + x) * 4;
      buf[i] = r;
      buf[i + 1] = g;
      buf[i + 2] = b;
      buf[i + 3] = Math.round(Math.min(1, a) * 255);
    }
  // scuffs: short pale strokes + hairline creases, composited via SVG
  let s = o.seed * 7;
  const rnd = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  let svg = '';
  for (let i = 0; i < o.scuffs; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const len = (14 + rnd() * 60) * S;
    const ang = (rnd() - 0.5) * 0.5 + (rnd() < 0.7 ? Math.PI / 2 : 0);
    svg += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}q${((rnd() - 0.5) * 8 * S).toFixed(1)} ${(len / 2).toFixed(1)} ${(Math.cos(ang) * len).toFixed(1)} ${(Math.sin(ang) * len).toFixed(1)}" stroke="rgb(246,238,222)" stroke-opacity="${(0.08 + rnd() * 0.16).toFixed(2)}" stroke-width="${(0.6 + rnd() * 1.4) * S}" fill="none" stroke-linecap="round"/>`;
  }
  if (o.crease)
    for (let i = 0; i < 3; i++) {
      const yy = (0.15 + rnd() * 0.7) * h;
      svg += `<path d="M0 ${yy.toFixed(1)}q${w / 2} ${((rnd() - 0.5) * 6).toFixed(1)} ${w} ${((rnd() - 0.5) * 3).toFixed(1)}" stroke="rgb(40,28,20)" stroke-opacity="0.10" stroke-width="${1.1 * S}" fill="none"/>`;
    }
  const scuff = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${svg}</svg>`);
  return sharp(buf, { raw: { width: w, height: h, channels: 4 } })
    .composite([{ input: scuff }])
    .webp({ quality: 66, alphaQuality: 60, effort: 6 })
    .toBuffer();
}

let done: Promise<void> | null = null;

/** Generate the shared textures once (skipped when present; delete public/generated/textures to refresh). */
export function ensureTextures(version: string): Promise<void> {
  if (done) return done;
  done = (async () => {
    mkdirSync(TEXTURE_DIR, { recursive: true });
    const stamp = join(TEXTURE_DIR, `.v-${version}`);
    if (existsSync(stamp) && TEXTURE_FILES.every((f) => existsSync(join(TEXTURE_DIR, f)))) return;
    const { writeFileSync, readdirSync, unlinkSync } = await import('node:fs');
    for (const f of readdirSync(TEXTURE_DIR)) if (f.startsWith('.v-')) unlinkSync(join(TEXTURE_DIR, f));
    writeFileSync(join(TEXTURE_DIR, 'paper-grain.webp'), await paperGrain());
    writeFileSync(join(TEXTURE_DIR, 'paper-grain-a.webp'), await paperGrainAlpha());
    writeFileSync(join(TEXTURE_DIR, 'cloth.webp'), await clothWeave());
    writeFileSync(join(TEXTURE_DIR, 'spine-wear.webp'), await wearLayer(192, 1152, { seed: 3, edge: 5, corner: 22, smudge: 1, scuffs: 46, crease: true }));
    writeFileSync(join(TEXTURE_DIR, 'cover-wear.webp'), await wearLayer(296, 548, { seed: 8, edge: 4, corner: 20, smudge: 0, scuffs: 38 }));
    writeFileSync(stamp, '');
  })();
  return done;
}
