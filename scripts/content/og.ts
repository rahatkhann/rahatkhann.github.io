// Open Graph images (1200x630). Text is converted to SVG paths with opentype.js; art is composited with sharp.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import type { OverlayOptions } from 'sharp';
import { color, tape } from '../../src/theme/tokens.ts';
import { COVER, SPINE, coverTitle, spineTitle, TITLE_TRACK, CAP_HEIGHT } from '../../src/tape/titleFit.ts';
import type { Item, SiteConfig } from '../../src/types.ts';
import { displayFont, sansFont, textPath } from './otfonts.ts';
import { TEXTURE_DIR } from './textures.ts';
import { hexToRgb } from './riso.ts';

const OG_W = 1200;
const OG_H = 630;

type F = Awaited<ReturnType<typeof displayFont>>;

const n1 = (n: number) => Math.round(n * 10) / 10;

interface Fonts {
  display: F;
  sans: F;
}
export const loadFonts = async (): Promise<Fonts> => ({ display: await displayFont(), sans: await sansFont() });

function badge(fonts: Fonts, word: string, rightX: number, bottomY: number, fs: number, fill: string): string {
  const padX = fs * 0.5;
  const padY = fs * 0.2;
  const { width } = textPath(fonts.display, word, { x: 0, y: 0, size: fs, tracking: 0.08 });
  const w = width + padX * 2;
  const h = fs * 0.72 + padY * 2;
  const x = rightX - w;
  const y = bottomY - h;
  const sw = fs * 0.07;
  const t = textPath(fonts.display, word, { x: x + padX, y: y + padY + fs * 0.72, size: fs, tracking: 0.08 });
  return (
    `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" fill="none" stroke="${fill}" stroke-width="${n1(sw)}"/>` +
    `<rect x="${n1(x + sw * 2.2)}" y="${n1(y + sw * 2.2)}" width="${n1(w - sw * 4.4)}" height="${n1(h - sw * 4.4)}" fill="none" stroke="${fill}" stroke-width="${n1(sw * 0.55)}"/>` +
    `<path d="${t.d}" fill="${fill}"/>`
  );
}

async function grainTile(): Promise<Buffer | null> {
  try {
    return readFileSync(join(TEXTURE_DIR, 'paper-grain.webp'));
  } catch {
    return null;
  }
}

/** Full cover (art + live-text equivalents) drawn as SVG at width W, positioned at (ox, oy). Art is composited separately. */
function coverSvg(fonts: Fonts, item: Item, ox: number, oy: number, W: number): { svg: string; art: { left: number; top: number; width: number; height: number } } {
  const ink = color.ink;
  const t = coverTitle(item.spineTitle || item.title);
  const artTop = COVER.artTop * W;
  const artL = COVER.pad * W;
  const artW = COVER.innerW * W;
  const artH = COVER.artH * W;
  let s = `<g transform="translate(${n1(ox)} ${n1(oy)})">`;
  s += `<rect width="${n1(W)}" height="${n1(W * 1.85)}" rx="${n1(W * 0.012)}" fill="${tape.cream}"/>`;
  // cover line + rule
  const cl = textPath(fonts.sans, item.coverLineText.toUpperCase(), { x: artL, y: COVER.lineTop * W + W * 0.026, size: W * 0.034, tracking: 0.12 });
  s += `<path d="${cl.d}" fill="${ink}"/>`;
  s += `<rect x="${n1(artL)}" y="${n1(COVER.lineTop * W + W * 0.065)}" width="${n1(artW)}" height="${n1(Math.max(1, W * 0.003))}" fill="${ink}"/>`;
  // title, bottom-anchored above the art
  const fs = t.fs * W;
  const blockBottom = artTop - COVER.gap * W * 0.9;
  t.lines.forEach((line, i) => {
    const fromBottom = t.lines.length - 1 - i;
    const baseline = blockBottom - 0.11 * fs - fromBottom * COVER.leading * fs;
    s += `<path d="${textPath(fonts.display, line, { x: artL, y: baseline, size: fs, tracking: TITLE_TRACK }).d}" fill="${ink}"/>`;
  });
  // art panel hairline (frame is baked into the art)
  // foot: year + badge
  const bottom = W * 1.85 - COVER.pad * W;
  s += `<path d="${textPath(fonts.sans, item.year, { x: artL, y: bottom - W * 0.012, size: W * 0.03, tracking: 0.14 }).d}" fill="${ink}"/>`;
  s += badge(fonts, item.badge, artL + artW, bottom, W * 0.05, ink);
  s += '</g>';
  return { svg: s, art: { left: Math.round(ox + artL), top: Math.round(oy + artTop), width: Math.round(artW), height: Math.round(artH) } };
}

export async function renderItemOg(item: Item, artFile: string, outFile: string, siteUrl: string): Promise<void> {
  const fonts = await loadFonts();
  const W = 297;
  const ox = OG_W - 64 - W;
  const oy = (OG_H - W * 1.85) / 2;
  const cover = coverSvg(fonts, item, ox, oy, W);

  // cover drop shadow: hard offset print shadow
  let s = `<rect width="${OG_W}" height="${OG_H}" fill="${color.paper}"/>`;
  s += `<rect x="${n1(ox + 10)}" y="${n1(oy + 10)}" width="${W}" height="${n1(W * 1.85)}" fill="${color.ink}" fill-opacity="0.16"/>`;
  s += cover.svg;

  // left column
  const L = 72;
  const colW = ox - L - 64;
  s += `<path d="${textPath(fonts.sans, item.kicker.toUpperCase(), { x: L, y: 96, size: 19, tracking: 0.14 }).d}" fill="${color.accent}"/>`;
  s += `<rect x="${L}" y="116" width="${colW}" height="2" fill="${color.ink}"/>`;
  const t = coverTitle(item.title);
  // scale the cover's fit to the column: same line breaks, bigger type
  const maxEm = (await import('../../src/tape/titleFit.ts')).textEm;
  const widest = Math.max(...t.lines.map((l) => maxEm(l)));
  let fs = Math.min(colW / widest, 190);
  fs = Math.min(fs, 330 / (t.lines.length * 0.92));
  const lineH = fs * 0.92;
  if (process.env.DEBUG_OG) console.log(t.lines, fs, colW, widest);
  const lastBase = 468;
  t.lines.forEach((line, i) => {
    const baseline = lastBase - (t.lines.length - 1 - i) * lineH;
    s += `<path d="${textPath(fonts.display, line, { x: L - fs * 0.02, y: baseline, size: fs, tracking: TITLE_TRACK }).d}" fill="${color.ink}"/>`;
  });
  // the one-line summary, wrapped to the column (two lines at most)
  const sumOpts = { size: 15, tracking: 0.08 };
  const fits = (str: string) => textPath(fonts.sans, str, { x: 0, y: 0, ...sumOpts }).width <= colW;
  const sumLines: string[] = [];
  for (const word of item.summary.toUpperCase().split(/\s+/)) {
    const cur = sumLines[sumLines.length - 1];
    if (cur !== undefined && fits(`${cur} ${word}`)) sumLines[sumLines.length - 1] = `${cur} ${word}`;
    else sumLines.push(word);
  }
  if (sumLines.length > 2) {
    let last = sumLines[1];
    while (last.includes(' ') && !fits(`${last}…`)) last = last.slice(0, last.lastIndexOf(' '));
    sumLines.splice(1, sumLines.length, `${last}…`);
  }
  sumLines.forEach((ln, i) => {
    s += `<path d="${textPath(fonts.sans, ln, { x: L, y: (sumLines.length > 1 ? 508 : 522) + i * 24, ...sumOpts }).d}" fill="${color.inkMuted}"/>`;
  });
  s += `<rect x="${L}" y="560" width="${colW}" height="1.5" fill="${color.ink}"/>`;
  const host = siteUrl.replace(/^https?:\/\//, '').toUpperCase();
  s += `<path d="${textPath(fonts.sans, 'THE RAHAT KHAN COLLECTION', { x: L, y: 592, size: 14, tracking: 0.16 }).d}" fill="${color.ink}"/>`;
  s += `<path d="${textPath(fonts.sans, host, { x: L + colW, y: 592, size: 14, tracking: 0.12, anchor: 'end' }).d}" fill="${color.inkMuted}"/>`;
  void CAP_HEIGHT;

  const base = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${OG_W}" height="${OG_H}">${s}</svg>`);
  if (process.env.DEBUG_OG) {
    const { writeFileSync } = await import('node:fs');
    writeFileSync(process.env.DEBUG_OG + '.svg', base);
  }
  const art = await sharp(artFile).resize(cover.art.width, cover.art.height).png().toBuffer();
  const layers: OverlayOptions[] = [{ input: art, left: cover.art.left, top: cover.art.top }];
  const grain = await grainTile();
  if (grain) layers.push({ input: grain, tile: true, blend: 'multiply' });
  await sharp(base).composite(layers).png({ compressionLevel: 9, palette: false }).toFile(outFile);
}

/** Homepage OG: logotype + a row of spines. */
export async function renderSiteOg(items: Item[], site: SiteConfig, publicDir: string, outFile: string): Promise<void> {
  const fonts = await loadFonts();
  let s = `<rect width="${OG_W}" height="${OG_H}" fill="${color.paper}"/>`;
  const L = 72;
  s += `<path d="${textPath(fonts.sans, 'THE COLLECTION', { x: L, y: 96, size: 19, tracking: 0.14 }).d}" fill="${color.accent}"/>`;
  s += `<rect x="${L}" y="116" width="470" height="2" fill="${color.ink}"/>`;
  const name = textPath(fonts.display, site.name, { x: L - 6, y: 330, size: 138, tracking: -0.01 });
  s += `<path d="${name.d}" fill="${color.accent}"/>`;
  s += `<path d="${textPath(fonts.sans, site.subtitle.toUpperCase(), { x: L, y: 396, size: 15, tracking: 0.14 }).d}" fill="${color.ink}"/>`;
  s += `<path d="${textPath(fonts.sans, 'PROJECTS · VLOGS · EXPERIENCE · ME', { x: L, y: 560, size: 14, tracking: 0.16 }).d}" fill="${color.inkMuted}"/>`;
  s += `<rect x="${L}" y="530" width="470" height="1.5" fill="${color.ink}"/>`;

  // spines, standing on a shelf line, running off the bottom edge of the card
  const shown = items.slice(0, 6);
  const sw = 70;
  const gap = 14;
  const sh = sw * 6;
  const total = shown.length * sw + (shown.length - 1) * gap;
  const x0 = OG_W - 56 - total;
  const top = OG_H - sh + 70;
  const layers: OverlayOptions[] = [];
  for (let i = 0; i < shown.length; i++) {
    const it = shown[i];
    const x = x0 + i * (sw + gap);
    const y = top + (i % 3) * -14;
    s += `<rect x="${n1(x)}" y="${n1(y)}" width="${sw}" height="${n1(sh)}" rx="3" fill="${it.spineHex}"/>`;
    const st = spineTitle(it.spineTitle || it.title);
    const fs = st.fs * sw;
    const artBottom = y + (SPINE.artTop + SPINE.artH) * sw;
    s += `<rect x="${n1(x + SPINE.artTop * sw)}" y="${n1(artBottom + sw * 0.05)}" width="${n1(sw * (1 - SPINE.artTop * 2))}" height="1.2" fill="${it.onSpineHex}" fill-opacity="0.55"/>`;
    const p = textPath(fonts.display, st.text, { x: 0, y: 0, size: fs, tracking: TITLE_TRACK });
    s += `<g transform="translate(${n1(x + sw / 2 - fs * CAP_HEIGHT * 0.5)} ${n1(artBottom + sw * 0.3)}) rotate(90)"><path d="${p.d}" fill="${it.onSpineHex}"/></g>`;
    try {
      const f = join(publicDir, it.spineArt.src.replace(/^\//, ''));
      const aw = Math.round(sw * (1 - SPINE.artTop * 2));
      const ah = Math.round(SPINE.artH * sw);
      layers.push({ input: await sharp(f).resize(aw, ah, { fit: 'cover' }).png().toBuffer(), left: Math.round(x + SPINE.artTop * sw), top: Math.round(y + SPINE.artTop * sw) });
    } catch {
      /* art missing: skip */
    }
  }
  s += `<rect x="${n1(x0 - 24)}" y="${OG_H - 28}" width="${n1(total + 48)}" height="28" fill="${color.ink}"/>`;
  const base = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${OG_W}" height="${OG_H}">${s}</svg>`);
  const grain = await grainTile();
  const flat = await sharp(base).png().toBuffer();
  const withArt = layers.length ? await sharp(flat).composite(layers).png().toBuffer() : flat;
  await sharp(withArt)
    .composite(grain ? [{ input: grain, tile: true, blend: 'multiply' }] : [])
    .png({ compressionLevel: 9 })
    .toFile(outFile);
  void hexToRgb;
}
