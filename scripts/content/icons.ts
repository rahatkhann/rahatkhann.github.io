// Favicons from the RK monogram: the letters are converted to outlines (no font needed by the
// browser or by sharp), so the SVG favicon and its PNG fallbacks look identical everywhere.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { color } from '../../src/theme/tokens.ts';
import { OUT_DIR } from './paths.ts';
import { displayFont, textPath } from './otfonts.ts';

const DIR = join(OUT_DIR, 'icons');

/** 48-unit square: cream ground, thin burgundy frame, "RK" in the condensed display serif. */
async function monogram(opts: { pad: number; frame: number }): Promise<string> {
  const font = await displayFont();
  const s = 48;
  const { d } = textPath(font, 'RK', { x: s / 2, y: 33.6, size: 28, tracking: -0.01, anchor: 'middle' });
  const p = opts.pad;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}">` +
    `<rect width="${s}" height="${s}" fill="${color.paper}"/>` +
    `<rect x="${p + opts.frame / 2}" y="${p + opts.frame / 2}" width="${s - 2 * p - opts.frame}" height="${s - 2 * p - opts.frame}" fill="none" stroke="${color.accent}" stroke-width="${opts.frame}"/>` +
    `<path d="${d}" fill="${color.accent}"/></svg>`
  );
}

export async function generateIcons(): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  // the favicon gets a slightly heavier frame so it survives 16px
  const svg = await monogram({ pad: 2.5, frame: 1.6 });
  writeFileSync(join(DIR, 'rk.svg'), svg);
  await sharp(Buffer.from(svg), { density: 300 }).resize(32, 32).png().toFile(join(DIR, 'rk-32.png'));
  const touch = await monogram({ pad: 5, frame: 1 });
  await sharp(Buffer.from(touch), { density: 600 }).resize(180, 180).png().toFile(join(DIR, 'rk-180.png'));
}
