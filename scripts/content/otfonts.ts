// Build-time fonts for turning text into SVG paths (sharp/librsvg can't use custom fonts reliably on Windows).
// subset-font re-encodes to plain sfnt without most layout features (opentype.js can't parse some GSUB lookups).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import subsetFont from 'subset-font';
import opentype from 'opentype.js';
import { ROOT } from './paths.ts';

export type Font = any; // opentype.js Font (untyped)

const GLYPHS = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('') + '·–—’“”©';
const cache = new Map<string, Promise<Font>>();

async function load(file: string, axes?: Record<string, number>): Promise<Font> {
  const buf = readFileSync(join(ROOT, 'node_modules', file));
  const out = await subsetFont(buf, GLYPHS, {
    targetFormat: 'sfnt',
    ...(axes ? { variationAxes: axes } : {}),
  });
  return opentype.parse(out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength) as ArrayBuffer);
}
function memo(key: string, file: string, axes?: Record<string, number>) {
  if (!cache.has(key)) cache.set(key, load(file, axes));
  return cache.get(key)!;
}

export const displayFont = () => memo('display', '@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff');
export const sansFont = () =>
  memo('sans', '@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2', { wght: 600 });
/** The gallery redesign's faces: Instrument Serif italic (the "Khan" of the wordmark) and Manrope. */
export const displayItalicFont = () => memo('display-italic', '@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff');
export const manropeFont = (wght = 500) =>
  memo(`manrope-${wght}`, '@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2', { wght });

export interface TextOpts {
  x: number;
  y: number; // baseline
  size: number;
  tracking?: number; // em
  anchor?: 'start' | 'middle' | 'end';
}

/** SVG path data for a single line of text, plus its advance width. */
export function textPath(font: Font, text: string, o: TextOpts): { d: string; width: number } {
  const tr = (o.tracking ?? 0) * o.size;
  const scale = o.size / font.unitsPerEm;
  const glyphs = font.stringToGlyphs(text);
  const adv: number[] = glyphs.map((g: Font, i: number) => {
    let a = (g.advanceWidth ?? 0) * scale;
    if (i < glyphs.length - 1) {
      const k = font.getKerningValue(g, glyphs[i + 1]); // can be NaN for pairs the GPOS parser can't resolve
      if (Number.isFinite(k)) a += k * scale;
    }
    return a;
  });
  const w = adv.reduce((s, a) => s + a, 0) + tr * Math.max(0, glyphs.length - 1);
  let x = o.x - (o.anchor === 'middle' ? w / 2 : o.anchor === 'end' ? w : 0);
  let d = '';
  glyphs.forEach((g: Font, i: number) => {
    const p = g.getPath(x, o.y, o.size);
    // toPathData gives NaN for coordinates a hair off a whole number, and librsvg stops drawing there
    for (const c of p.commands) for (const k in c) if (typeof c[k] === 'number') c[k] = Math.round(c[k] * 100) / 100;
    d += p.toPathData(2);
    x += adv[i] + tr;
  });
  if (d.includes('NaN')) throw new Error(`textPath: broken outline for "${text}"`);
  return { d, width: w };
}
