/**
 * The welcome door: an engraved riso print of a closed bedroom door (6 panels, brass knob, "RK" plaque),
 * drawn with the room's own kit. Two stacked SVGs share one viewBox so the leaf can swing in CSS 3D:
 *   .wd-wall  wall hatch, door casing, the dark doorway, floor line
 *   .wd-leaf  the door itself (hinged on its left edge)
 */
import { defs } from '../room/art/defs';
import { INK, L, PAPER, R, SPOT, fill, hatch, ink, mix, n, solid } from '../room/art/kit';

export const DOOR = { w: 500, h: 700, x: 120, y: 70, dw: 260, dh: 570 };

const brass = mix(SPOT.ochre, PAPER, 0.3);

function wall(): string {
  const { x, y, dw, dh } = DOOR;
  const floorY = y + dh; // 640
  const casing = R(x - 20, y - 20, dw + 40, dh + 20);
  const cap = R(x - 30, y - 34, dw + 60, 16);
  const opening = R(x, y, dw, dh);
  const X0 = -1400, X1 = 1900; // wide, so any screen width stays filled
  const baseboardL = R(X0, floorY - 26, x - 20 - X0, 26);
  const baseboardR = R(x + dw + 20, floorY - 26, X1 - (x + dw + 20), 26);
  const floor = R(X0, floorY, X1 - X0, 60);
  const col =
    fill(casing + cap, SPOT.burgundyTint) +
    fill(baseboardL + baseboardR, SPOT.ochreTint) +
    fill(floor, SPOT.ochreLight) +
    fill(opening, mix(SPOT.burgundy, PAPER, 0.35));
  let planks = '';
  for (let i = -16; i < 22; i++) planks += L(i * 90, floorY, i * 90 - 40 + (i % 2) * 20, floorY + 60);
  const inkL =
    hatch(R(X0, 0, X1 - X0, floorY - 26), 'wall') +
    hatch(opening, 'x45d') +
    hatch(R(x, y, 34, dh), 'h45d') + // the doorway's shaded side
    hatch(casing, 'h45', 'opacity=".55"') +
    ink(casing, 1.6) +
    ink(opening, 1.2) +
    ink(cap, 1.4) +
    ink(L(x - 20, y - 8, x + dw + 20, y - 8), 0.6) +
    ink(L(x - 10, y, x - 10, floorY) + L(x + dw + 10, y, x + dw + 10, floorY), 0.6) +
    ink(baseboardL + baseboardR, 1.3) +
    hatch(floor, 'hh', 'opacity=".5"') +
    ink(L(X0, floorY, X1, floorY), 1.6) +
    `<clipPath id="wd-floor-clip"><path d="${floor}"/></clipPath><g clip-path="url(#wd-floor-clip)">${ink(planks, 0.7)}</g>` +
    hatch(R(x - 40, floorY, dw + 80, 14), 'x45d'); // contact shadow
  return `<g class="c">${col}</g><g class="i">${inkL}</g>`;
}

function leaf(): string {
  const { x, y, dw, dh } = DOOR;
  const body = R(x, y, dw, dh);
  const cols = [x + 20, x + dw / 2 + 8];
  const pw = dw / 2 - 28;
  const rows: [number, number][] = [[y + 22, 108], [y + 150, 128], [y + 300, 246]];
  let col = fill(body, SPOT.ochreTint);
  let inkL = hatch(body, 'h45', 'opacity=".5"');
  for (const [py, ph] of rows)
    for (const px of cols) {
      col += fill(R(px, py, pw, ph), SPOT.ochre);
      inkL +=
        hatch(R(px, py, 8, ph) + R(px, py, pw, 8), 'h45d') + // the bevel in shade
        ink(R(px, py, pw, ph), 1.2) +
        ink(R(px + 9, py + 9, pw - 18, ph - 18), 0.7) +
        ink(L(px + 14, py + ph - 14, px + pw - 14, py + ph - 14), 0.4);
    }
  inkL += ink(body, 1.6);
  // hinges
  for (const hy of [y + 44, y + 300, y + dh - 60]) {
    col += fill(R(x - 1, hy, 9, 30), brass);
    inkL += ink(R(x - 1, hy, 9, 30), 0.9) + ink(L(x - 1, hy + 15, x + 8, hy + 15), 0.5);
  }
  // the RK plaque (brass, ink caps) at eye level
  const px = x + dw / 2 - 36, py = y + 108 - 4;
  col += fill(R(px, py, 72, 38), brass);
  inkL +=
    hatch(R(px + 2, py + 3, 72, 38), 'h45d', 'opacity=".6"') +
    fill(R(px, py, 72, 38), brass) +
    ink(R(px, py, 72, 38), 1) +
    ink(R(px + 3, py + 3, 66, 32), 0.45) +
    `<circle cx="${n(px + 7)}" cy="${n(py + 19)}" r="1.6" fill="${INK}"/><circle cx="${n(px + 65)}" cy="${n(py + 19)}" r="1.6" fill="${INK}"/>` +
    `<text x="${n(px + 36)}" y="${n(py + 27)}" class="t-serif" font-size="25" text-anchor="middle">RK</text>`;
  // brass knob on a round rose, on the right stile
  const kx = x + dw - 22, ky = y + 330;
  col += fill(`M${kx - 14} ${ky}a14 14 0 1 0 28 0a14 14 0 1 0 -28 0Z`, brass);
  inkL +=
    `<circle cx="${kx}" cy="${ky}" r="14" fill="${brass}" stroke="${INK}" stroke-width="1.2"/>` +
    `<circle cx="${kx}" cy="${ky}" r="9" fill="${brass}" stroke="${INK}" stroke-width="1"/>` +
    hatch(`M${kx} ${ky - 9}a9 9 0 0 1 0 18a4 9 0 0 0 0 -18Z`, 'h45d') +
    `<circle cx="${kx - 3}" cy="${ky - 3}" r="2" fill="${PAPER}"/>` +
    ink(R(kx - 4, ky + 20, 8, 26), 0.9) + // keyhole escutcheon
    solid(`M${kx - 2} ${ky + 28}a2 2 0 1 1 4 0l1 8h-6Z`);
  return `<g class="c">${col}</g><g class="i">${inkL}</g>`;
}

const svg = (cls: string, inner: string, defsToo: boolean) =>
  `<svg class="${cls}" viewBox="-60 0 ${DOOR.w + 120} ${DOOR.h}" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">${defsToo ? defs() : ''}${inner}</svg>`;

export const doorHTML = () => `<div class="wd-door">${svg('wd-wall', wall(), true)}<div class="wd-leaf">${svg('wd-leafsvg', leaf(), false)}</div></div>`;
