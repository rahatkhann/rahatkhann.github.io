import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { RK_PATHS } from '../../src/frame/rk.ts';
import { OUT_DIR, ROOT } from './paths.ts';

const DIR = join(OUT_DIR, 'icons');

function monogram(padding: number) {
  const size = 80 + 2 * padding;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">
    <rect width="100%" height="100%" fill="#184e90"/>
    <g transform="translate(${padding} ${padding + 9})" fill="#eef6ff">${RK_PATHS}</g>
  </svg>`;
}

/** A .ico holding PNG images (the format every current browser reads), e.g. 16, 32 and 48 px. */
function ico(pngs: { size: number; data: Buffer }[]): Buffer {
  const head = Buffer.alloc(6 + 16 * pngs.length);
  head.writeUInt16LE(0, 0); // reserved
  head.writeUInt16LE(1, 2); // type: icon
  head.writeUInt16LE(pngs.length, 4);
  let offset = head.length;
  pngs.forEach(({ size, data }, i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(size >= 256 ? 0 : size, e); // width
    head.writeUInt8(size >= 256 ? 0 : size, e + 1); // height
    head.writeUInt8(0, e + 2); // palette
    head.writeUInt8(0, e + 3); // reserved
    head.writeUInt16LE(1, e + 4); // planes
    head.writeUInt16LE(32, e + 6); // bits per pixel
    head.writeUInt32LE(data.length, e + 8);
    head.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...pngs.map((p) => p.data)]);
}

export async function generateIcons(): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  const svg = monogram(5);
  writeFileSync(join(DIR, 'rk.svg'), svg);
  await sharp(Buffer.from(svg), { density: 300 }).resize(32, 32).png().toFile(join(DIR, 'rk-32.png'));
  await sharp(Buffer.from(monogram(14)), { density: 600 }).resize(180, 180).png().toFile(join(DIR, 'rk-180.png'));
  // /favicon.ico: what browsers, bookmarks and search results fall back to when they don't read the
  // page's <link rel="icon"> (it used to 404, so some of them kept an old icon)
  const sizes = await Promise.all(
    [16, 32, 48].map(async (size) => ({ size, data: await sharp(Buffer.from(svg), { density: 300 }).resize(size, size).png().toBuffer() })),
  );
  writeFileSync(join(ROOT, 'public', 'favicon.ico'), ico(sizes));
}
