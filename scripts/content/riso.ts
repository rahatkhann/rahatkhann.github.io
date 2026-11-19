// "Risograph" two-colour print treatment, in pure JS over raw pixels.
// Everything works at a fixed working size (WORK_W x WORK_H); the caller downsamples to delivery sizes,
// so the dot pitch scales with the image and never moirés.
import sharp from 'sharp';

export const WORK_W = 2400;
export const WORK_H = 2640; // art panel aspect 1 : 1.1

/** Tunables: tweak the print look here. */
export const LOOK = {
  dotsAcross: 64, // halftone cells across the panel width (bigger = finer screen)
  inkAngle: 45,
  accentAngle: 15,
  misregister: [6, -4] as [number, number], // accent layer offset in working px (~1.5px at display size)
  inkOpacity: 0.94,
  accentOpacity: 0.9,
  grain: 0.045, // paper fibre / speckle strength
  dropout: 0.05, // chance-ish of tiny holes in solid ink
  // photo tone curves
  photo: { inkFrom: 0.44, inkTo: 0.95, accFrom: 0.08, accTo: 0.7 },
};

export type RGB = [number, number, number];
export const hexToRgb = (h: string): RGB => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];

/* ---------------- noise ---------------- */

function hash2(x: number, y: number, seed: number): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function valueNoise(x: number, y: number, cell: number, seed: number): number {
  const gx = x / cell;
  const gy = y / cell;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const fx = gx - x0;
  const fy = gy - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(x0, y0, seed);
  const b = hash2(x0 + 1, y0, seed);
  const c = hash2(x0, y0 + 1, seed);
  const d = hash2(x0 + 1, y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/* ---------------- tone sources ---------------- */

/** Grayscale float (1 = white) from an image buffer, cover-cropped to w x h, with auto levels. */
/** A crop as fractions of the (EXIF-rotated) image: [left, top, width, height], each 0..1. */
export type PhotoCrop = [number, number, number, number];

/**
 * The photo, EXIF-rotated and cut to `crop` (when given) as an encoded buffer, ready for further sharp
 * work. Used by the cover pipeline and the homepage portrait, so both frame the same part of the photo.
 */
export async function croppedPhoto(file: string, crop?: PhotoCrop | null): Promise<Buffer> {
  const rotated = await sharp(file).rotate().toBuffer();
  if (!crop) return rotated;
  if (crop.length !== 4 || crop.some((v) => typeof v !== 'number' || v < 0 || v > 1) || crop[0] + crop[2] > 1.0001 || crop[1] + crop[3] > 1.0001)
    throw new Error(`photoCrop for ${file} must be [left, top, width, height] as fractions 0..1 that stay inside the image`);
  const m = await sharp(rotated).metadata();
  const W = m.width ?? 0, H = m.height ?? 0;
  const left = Math.round(crop[0] * W), top = Math.round(crop[1] * H);
  const width = Math.min(W - left, Math.round(crop[2] * W)), height = Math.min(H - top, Math.round(crop[3] * H));
  return sharp(rotated).extract({ left, top, width, height }).toBuffer();
}

/** `position`: 'attention' finds the subject in an uncropped photo; a hand-set crop is already framed, so 'centre'. */
export async function photoGray(src: Buffer | string, w: number, h: number, position: 'attention' | 'centre' = 'attention'): Promise<Float32Array> {
  const { data } = await sharp(src)
    .rotate()
    .resize(w, h, { fit: 'cover', position })
    .greyscale()
    .normalise({ lower: 2, upper: 98 })
    .blur(3.2) // keeps dots clean: no per-pixel noise in the screen
    .raw()
    .toBuffer({ resolveWithObject: true });
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = data[i] / 255;
  return out;
}

/** Render an SVG (black on white) to a coverage float (1 = full ink). */
export async function svgCoverage(svg: string, w: number, h: number): Promise<Float32Array> {
  const { data } = await sharp(Buffer.from(svg), { density: 72 })
    .resize(w, h)
    .flatten({ background: '#ffffff' })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = 1 - data[i] / 255;
  return out;
}

/* ---------------- halftone ---------------- */

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** AM dot screen. tone: 0..1 darkness per pixel -> coverage 0..1. Solid areas (tone ~1) stay solid. */
export function halftone(tone: Float32Array, w: number, h: number, pitch: number, angleDeg: number): Float32Array {
  const out = new Float32Array(w * h);
  const a = (angleDeg * Math.PI) / 180;
  const ca = Math.cos(a) / pitch;
  const sa = Math.sin(a) / pitch;
  const k = pitch * 0.55; // edge softness ~ 1px
  const TAU = Math.PI * 2;
  let i = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i++) {
      const t = tone[i];
      if (t <= 0.004) continue;
      const u = x * ca + y * sa;
      const v = -x * sa + y * ca;
      const s = 0.5 + 0.25 * (Math.cos(TAU * u) + Math.cos(TAU * v)); // 1 at dot centre
      let c = (t - (1 - s)) * k + 0.5;
      c = c < 0 ? 0 : c > 1 ? 1 : c;
      // solid fills stay solid (placeholders' flat shapes)
      const solid = smooth(0.9, 0.985, t);
      out[i] = c > solid ? c : solid;
    }
  }
  return out;
}

/** Photo -> {ink, accent} coverage via two rotated screens. */
export function photoLayers(gray: Float32Array, w: number, h: number) {
  const P = LOOK.photo;
  const inkTone = new Float32Array(w * h);
  const accTone = new Float32Array(w * h);
  for (let i = 0; i < gray.length; i++) {
    let g = gray[i];
    g = g * g * (3 - 2 * g) * 0.6 + g * 0.4; // gentle S-curve
    const dark = 1 - g;
    inkTone[i] = Math.pow(smooth(P.inkFrom, P.inkTo, dark), 0.9);
    accTone[i] = Math.pow(smooth(P.accFrom, P.accTo, dark), 0.85) * 0.96;
  }
  const pitch = w / LOOK.dotsAcross;
  return {
    ink: halftone(inkTone, w, h, pitch, LOOK.inkAngle),
    accent: halftone(accTone, w, h, pitch, LOOK.accentAngle),
  };
}

/** Placeholder line art: ink stays as drawn (crisp lines), accent tones are screened. */
export function artLayers(inkCov: Float32Array, accTone: Float32Array, w: number, h: number) {
  const pitch = w / LOOK.dotsAcross;
  return { ink: inkCov, accent: halftone(accTone, w, h, pitch, LOOK.accentAngle) };
}

/** Thin plate rule inset from the panel edge, burned into the ink layer (photos and illustrations alike). */
export function addFrame(ink: Float32Array, w: number, h: number, inset = 58, thick = 7): void {
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = Math.min(x, w - 1 - x) - inset;
      const dy = Math.min(y, h - 1 - y) - inset;
      const onEdge = (dx >= 0 && dx < thick && dy >= 0) || (dy >= 0 && dy < thick && dx >= 0);
      if (onEdge) ink[y * w + x] = 1;
    }
}

/* ---------------- print ---------------- */

export interface PrintOpts {
  w: number;
  h: number;
  ink: Float32Array;
  accent: Float32Array;
  inkRgb: RGB;
  accentRgb: RGB;
  paperRgb: RGB;
  seed: number;
}

/** Multiply both layers onto paper with misregistration, ink bleed, grain and dropout. Returns raw RGB. */
export function print(o: PrintOpts): Buffer {
  const { w, h, ink, accent, inkRgb, accentRgb, paperRgb, seed } = o;
  const out = Buffer.allocUnsafe(w * h * 3);
  const [dx, dy] = LOOK.misregister;
  const inkK = inkRgb.map((c) => 1 - c / 255);
  const accK = accentRgb.map((c) => 1 - c / 255);
  let i = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i++) {
      const fine = hash2(x >> 1, y >> 1, seed);
      const fine2 = hash2(x, y, seed + 7);
      const low = valueNoise(x, y, 46, seed + 3);
      const low2 = valueNoise(x, y, 9, seed + 5);

      // ink: slightly ragged edges, density variation, rare pinholes
      let ic = ink[i];
      if (ic > 0.001 && ic < 0.999) ic = Math.min(1, Math.max(0, (ic - 0.5 + (fine - 0.5) * 0.45) * 2.6 + 0.5));
      ic *= LOOK.inkOpacity - 0.08 * low;
      if (fine2 > 1 - LOOK.dropout * 0.35 && ic > 0.8) ic *= 0.55;

      // accent: misregistered
      const ax = x - dx;
      const ay = y - dy;
      let ac = ax >= 0 && ay >= 0 && ax < w && ay < h ? accent[ay * w + ax] : 0;
      if (ac > 0.001 && ac < 0.999) ac = Math.min(1, Math.max(0, (ac - 0.5 + (fine - 0.5) * 0.5) * 2.4 + 0.5));
      ac *= LOOK.accentOpacity - 0.16 * low - 0.06 * low2;
      if (fine2 > 1 - LOOK.dropout && ac > 0.5) ac *= 0.6;

      // paper fibre
      const paperMod = 1 + LOOK.grain * (low2 - 0.5) + LOOK.grain * 0.6 * (fine - 0.5);

      for (let c = 0; c < 3; c++) {
        let v = paperRgb[c] * paperMod;
        v *= 1 - ac * accK[c];
        v *= 1 - ic * inkK[c];
        out[i * 3 + c] = v > 255 ? 255 : v < 0 ? 0 : v;
      }
    }
  }
  return out;
}
