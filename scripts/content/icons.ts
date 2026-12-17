import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { RK_PATHS } from '../../src/frame/rk.ts';
import { OUT_DIR } from './paths.ts';

const DIR = join(OUT_DIR, 'icons');

function monogram(padding: number) {
  const size = 80 + 2 * padding;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">
    <rect width="100%" height="100%" fill="#801e39"/>
    <g transform="translate(${padding} ${padding + 9})" fill="#f1eae5">${RK_PATHS}</g>
  </svg>`;
}

export async function generateIcons(): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  const svg = monogram(5);
  writeFileSync(join(DIR, 'rk.svg'), svg);
  await sharp(Buffer.from(svg), { density: 300 }).resize(32, 32).png().toFile(join(DIR, 'rk-32.png'));
  await sharp(Buffer.from(monogram(14)), { density: 600 }).resize(180, 180).png().toFile(join(DIR, 'rk-180.png'));
}
