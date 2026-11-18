/** The desk corner: desk, chair, lamp (+ glow), Arduino + breadboard, soldering iron, mug, laptop, envelope, oscilloscope. */
import { E, L, PAPER, R, RR, SPOT, fill, hatch, ink, lines, n, obj, poly, solid } from './kit';
import { FLOOR_Y } from './base';

const BACK = 612; // back edge of the desk top
const FRONT = 640; // front edge of the desk top

export function desk(): string {
  const top = poly(26, BACK, 414, BACK, 422, FRONT, 18, FRONT);
  const apron = R(18, FRONT, 404, 16);
  const ped = R(26, FRONT + 16, 124, FLOOR_Y + 6 - FRONT - 16);
  const leg = R(398, FRONT + 16, 14, FLOOR_Y + 6 - FRONT - 16);
  let drawers = '';
  let knobs = '';
    for (const [y, h] of [[726, 58], [790, 50]]) {
    drawers += ink(R(33, y, 110, h), 0.9) + ink(R(37, y + 4, 102, h - 8), 0.5);
    knobs += ink(E(88, y + h / 2, 7, 2.2), 0.9);
  }
  const col = fill(top, SPOT.ochreTint) + fill(apron, SPOT.ochreTint) + fill(ped, SPOT.ochreTint) + fill(leg, SPOT.ochreTint);
  const inkL =
    hatch(R(150, FRONT + 16, 248, FLOOR_Y - FRONT - 16), 'x45') + // deep shadow under the desk
    hatch(top, 'hh', 'opacity=".55"') +
    ink(top, 1.4) +
    hatch(apron, 'h45') +
    ink(apron, 1.4) +
    hatch(R(136, FRONT + 16, 14, FLOOR_Y - FRONT - 10), 'h45d') +
    ink(ped, 1.4) +
    drawers +
    knobs +
    hatch(leg, 'h45') +
    ink(leg, 1.4);
  return obj('desk', col, inkL, '', top + apron + ped + leg);
}

/**
 * The desk's top drawer. Closed: a plain drawer front. Open (.drawer-open, hidden until toggled):
 * pulled towards us, a manila folder labelled RESUME standing up inside.
 */
export function drawer(): string {
  const front = R(33, 662, 110, 58);
  // open: pulled towards us, so we look down into it (its box overlaps the apron) at a folder lying inside
  const openFront = R(29, 680, 118, 60);
  const box = poly(32, 654, 144, 654, 147, 680, 29, 680);
  const folder = poly(42, 658, 134, 658, 137, 677, 39, 677);
  const tab = poly(48, 658, 50, 654.5, 74, 654.5, 76, 658);
  const closedCol = fill(front, SPOT.ochreTint);
  const closedInk = ink(front, 0.9) + ink(R(37, 666, 102, 50), 0.5) + ink(E(88, 691, 7, 2.2), 0.9);
  const openCol = fill(box, SPOT.ochreTint) + fill(folder + tab, SPOT.ochreLight) + fill(openFront, SPOT.ochreTint);
  const openInk =
    hatch(box, 'x45d') +
    ink(box, 0.9) +
    fill(folder + tab, SPOT.ochreLight) + // the folder sits on top of the box shadow
    hatch(poly(39, 674, 137, 674, 137, 677, 39, 677), 'h45d') +
    ink(folder + tab, 0.9) +
    `<text x="88" y="671.5" class="t-cap" font-size="10" font-weight="700" text-anchor="middle">RESUME</text>` +
    hatch(R(29, 680, 118, 6), 'hh') +
    ink(openFront, 1.2) +
    ink(R(33, 686, 110, 50), 0.5) +
    ink(E(88, 711, 7, 2.2), 0.9);
  return obj(
    'drawer',
    `<g class="drawer-closed">${closedCol}</g><g class="drawer-open" display="none">${openCol}</g>`,
    `<g class="drawer-closed">${closedInk}</g><g class="drawer-open" display="none">${openInk}</g>`,
  );
}

export function chair(): string {
  const wood = SPOT.ochreTint;
  const posts = R(236, 662, 9, 222) + R(336, 662, 9, 222);
  const rail = `M230 664Q290 652 350 664L350 678Q290 668 230 678Z`;
  const seat = R(222, 754, 136, 14);
  const front = R(228, 768, 9, 118) + R(343, 768, 9, 118);
  let sp = '';
  for (const x of [262, 281, 300, 319]) sp += R(x, 676, 5, 78);
  const col = fill(posts + rail + seat + front + sp, wood);
  const inkL =
    hatch(sp, 'h45d') +
    ink(sp, 0.9) +
    hatch(R(240, 662, 5, 222) + R(340, 662, 5, 222), 'h45d') +
    ink(posts, 1.3) +
    hatch(rail, 'h45') +
    ink(rail, 1.4) +
    hatch(seat, 'hh') +
    ink(seat, 1.5) +
    ink(L(236, 832, 345, 832), 2.2) +
    hatch(front, 'h45') +
    ink(front, 1.4) +
    hatch(E(290, 890, 72, 5), 'x45');
  return obj('chair', col, inkL, '', posts + rail + seat + front + sp);
}

/**
 * Desk lamp: a short angle-poise standing fully on the desk (left end, under the window sill),
 * its shade aimed at the breadboard. The warm light is a flat ochre screen, not a gradient.
 */
export function lamp(): string {
  const base = `M30 ${BACK + 22}Q32 ${BACK + 10} 51 ${BACK + 10}Q70 ${BACK + 10} 72 ${BACK + 22}Z`;
  const arm1 = poly(48, BACK + 11, 54, BACK + 11, 41, 562, 35, 562); // base → elbow
  const arm2 = poly(34, 557, 38, 565, 80, 545, 76, 537); // elbow → head
  const shade = poly(70, 540, 88, 532, 100, 560, 80, 571);
  const glow = poly(80, 571, 100, 560, 178, BACK + 24, 66, BACK + 24);
  const col =
    fill(glow, SPOT.ochre, 'class="lamp-glow" fill-opacity=".32"') +
    fill(shade, SPOT.burgundy) +
    fill(base, SPOT.burgundy) +
    fill(E(90, 566, 5.5, 3.4), SPOT.ochre, 'class="lamp-bulb"');
  const inkL =
    hatch(base, 'h45d') +
    ink(base, 1.3) +
    ink(arm1, 1.1) +
    ink(arm2, 1.1) +
    `<circle cx="37" cy="561" r="4.4" fill="${PAPER}" stroke="#1A1412" stroke-width="1.1"/><circle cx="78" cy="541" r="3.6" fill="${PAPER}" stroke="#1A1412" stroke-width="1.1"/>` +
    hatch(poly(80, 536, 88, 532, 100, 560, 92, 565), 'h45d') +
    ink(shade, 1.4) +
    ink(L(80, 571, 100, 560), 1.2) +
    ink(L(44, 575, 58, 600), 0.6) + // counterweight spring
    ink(`M58 600q3 3 0 6q-3 3 0 6`, 0.6) +
    `<circle class="hit" cx="64" cy="580" r="34" fill="#000" fill-opacity="0"/>`;
  return obj('lamp', col, inkL);
}

export function arduino(): string {
  const board = R(98, 572, 64, 42);
  const bread = poly(90, FRONT - 4, 186, FRONT - 4, 180, BACK + 10, 96, BACK + 10);
  let holes = '';
  for (let r = 0; r < 3; r++) for (let c = 0; c < 18; c++) holes += `M${n(100 + c * 4.6 + r * 0.6)} ${n(BACK + 15 + r * 4.4)}h.6`;
  let pins = '';
  for (let i = 0; i < 12; i++) pins += R(108 + i * 4.4, 574, 2.6, 3) + R(108 + i * 4.4, 609, 2.6, 3);
  const col =
    fill(board, SPOT.burgundy) +
    fill(bread, PAPER) +
    `<circle cx="150" cy="584" r="2.6" fill="${SPOT.vermilion}" class="led"/>` +
    ink(`M112 612C114 624 124 626 130 ${BACK + 18}`, 1.6, `stroke="${SPOT.ochre}"`) +
    ink(`M136 612C140 622 150 626 158 ${BACK + 20}`, 1.6, `stroke="${SPOT.burgundy}"`);
  const inkL =
    ink(board, 1.2) +
    solid(pins) +
    solid(R(120, 588, 22, 9)) +
    ink(`M120 586v-2M124 586v-2M128 586v-2M132 586v-2M136 586v-2M140 586v-2M120 599v2M124 599v2M128 599v2M132 599v2M136 599v2M140 599v2`, 0.6) +
    fill(R(92, 580, 10, 12), PAPER) +
    hatch(R(92, 580, 10, 12), 'hhd') +
    ink(R(92, 580, 10, 12), 0.8) +
    ink(`M148 581.5a3 3 0 1 0 0.1 0`, 0.5) +
    ink(L(104, 614, 98, BACK + 10) + L(156, 614, 162, BACK + 10), 0.9) + // little stand
    ink(holes, 1.1) +
    hatch(poly(180, BACK + 10, 186, FRONT - 4, 186, FRONT, 90, FRONT), 'h45d') +
    ink(bread, 1.1) +
    ink(`M130 ${BACK + 18}c6 6 24 -2 28 4`, 1.4);
  return obj('arduino', col, inkL);
}

export function iron(): string {
  const base = E(190, FRONT - 6, 15, 4);
  let coil = '';
  for (let i = 0; i < 6; i++) {
    const cx = 188 + i * 3.4, cy = 626 - i * 5.4;
    coil += `M${n(cx - 6)} ${n(cy)}a6 2.4 -30 1 0 12 -3`;
  }
  const handle = poly(206, 596, 212, 600, 232, 578, 226, 573);
  const col = fill(base, SPOT.burgundy) + fill(handle, SPOT.burgundy) + fill(E(170, FRONT - 7, 9, 3), SPOT.ochre);
  const inkL =
    hatch(base, 'h45d') +
    ink(base, 1.2) +
    ink(coil, 0.8) +
    ink(L(209, 598, 190, 622), 1.4) + // shaft
    ink(L(190, 622, 186, 627), 0.8) + // tip
    ink(handle, 1.1) +
    hatch(handle, 'h45') +
    ink(`M232 576c6 -4 8 4 14 0`, 0.7) + // cable
    ink(E(170, FRONT - 7, 9, 3), 0.8) + // the tip-cleaning sponge
    hatch(E(170, FRONT - 7, 9, 3), 'stipd') +
    `<path class="smoke" d="M186 620c-4 -10 5 -16 0 -26s4 -14 0 -24" fill="none" stroke="#1A1412" stroke-width=".7" stroke-opacity=".7"/>`;
  return obj('iron', col, inkL);
}

export function mug(): string {
  const body = `M212 602h22v28q0 8 -11 8t-11 -8Z`;
  const col = fill(body, PAPER) + fill(R(212, 610, 22, 6), SPOT.burgundy);
  const inkL =
    hatch(`M226 602h8v28q0 8 -8 8Z`, 'h45') +
    ink(body, 1.3) +
    ink(`M234 608q9 0 9 8t-9 8`, 1.2) +
    ink(E(223, 602, 11, 2.4), 1) +
    hatch(E(223, 602.4, 9, 1.6), 'x45d') +
    `<g class="steam"><path d="M218 596c-4 -8 4 -12 0 -20s4 -12 0 -20" fill="none" stroke="#1A1412" stroke-width=".7" stroke-opacity=".75"/><path d="M227 594c-4 -8 4 -12 0 -18s4 -12 0 -18" fill="none" stroke="#1A1412" stroke-width=".7" stroke-opacity=".6"/></g>`;
  return obj('mug', col, inkL);
}

export function laptop(): string {
  const base = poly(240, FRONT, 350, FRONT, 344, 625, 246, 625);
  const lid = poly(247, 625, 343, 625, 339, 546, 251, 546);
  const screen = poly(254, 618, 336, 618, 333, 553, 257, 553);
  // tiny code: rows of short bars in two spot colours + paper
  let code = '';
  const rows = [
    [0, 18, 'o'], [22, 10, 'p'], [6, 30, 'p'], [6, 14, 'b'], [24, 20, 'p'], [12, 26, 'o'], [0, 12, 'p'], [6, 34, 'p'], [6, 8, 'b'], [18, 22, 'p'],
    [0, 20, 'o'], [6, 28, 'p'], [12, 16, 'b'], [6, 24, 'p'], [0, 14, 'p'], [6, 30, 'o'], [12, 18, 'p'], [6, 10, 'b'],
  ] as const;
  rows.forEach(([x0, w, c], i) => {
    const colr = c === 'o' ? SPOT.ochre : c === 'b' ? SPOT.burgundyTint : PAPER;
    code += `<rect x="${262 + x0}" y="${558 + i * 5}" width="${w}" height="2.2" fill="${colr}"/>`;
  });
  const col = fill(base, PAPER) + fill(lid, PAPER);
  const inkL =
    ink(lid, 1.3) +
    solid(screen) +
    `<clipPath id="lap-clip"><path d="${screen}"/></clipPath><g clip-path="url(#lap-clip)"><g class="code">${code}${code.replace(/y="(\d+(\.\d+)?)"/g, (_m, y) => `y="${+y + 90}"`)}</g></g>` +
    `<circle cx="295" cy="549.6" r=".9" fill="#1A1412"/>` +
    hatch(base, 'hh', 'opacity=".8"') +
    ink(base, 1.3) +
    fill(poly(282, FRONT - 2, 308, FRONT - 2, 307, FRONT - 7, 283, FRONT - 7), PAPER) +
    ink(poly(282, FRONT - 2, 308, FRONT - 2, 307, FRONT - 7, 283, FRONT - 7), 0.7) +
    hatch(R(240, FRONT, 110, 3), 'x45d');
  return obj('laptop', col, inkL);
}

export function envelope(): string {
  const env = `<g transform="rotate(-12 356 610)">` + '%' + `</g>`;
  const shape = R(338, 594, 38, 26);
  const col = env.replace('%', fill(shape, PAPER) + `<circle cx="357" cy="606" r="4" fill="${SPOT.burgundy}"/>`);
  const inkL = env.replace(
    '%',
    ink(shape, 1.2) + ink(L(338, 594, 357, 606, 376, 594), 0.9) + ink(L(338, 620, 352, 608) + L(376, 620, 362, 608), 0.6) + ink(`M357 602.5l1 2.4 2.6.2-2 1.7.6 2.5-2.2-1.4-2.2 1.4.6-2.5-2-1.7 2.6-.2Z`, 0.5) + hatch(R(338, 616, 38, 4), 'h45'),
  );
  return obj('envelope', col, inkL);
}

export function scope(): string {
  const body = R(366, 552, 50, 76);
  const screen = R(371, 559, 32, 26);
  let grid = '';
  for (let i = 1; i < 4; i++) grid += `M${371 + i * 8} 559v26`;
  for (let i = 1; i < 3; i++) grid += `M371 ${559 + i * 8.7}h32`;
  const col = fill(body, PAPER) + fill(R(408, 552, 8, 76), SPOT.ochreTint);
  const inkL =
    hatch(R(408, 552, 8, 76), 'h45') +
    ink(body, 1.4) +
    ink(`M378 552q14 -10 28 0`, 1.2) + // handle
    solid(screen) +
    ink(grid, 0.4, `stroke="${PAPER}" stroke-opacity=".35"`) +
    `<clipPath id="scope-clip"><path d="${screen}"/></clipPath><g clip-path="url(#scope-clip)"><path class="trace" d="M371 572q4 -9 8 0t8 0 8 0 8 0 8 0 8 0 8 0 8 0" fill="none" stroke="${SPOT.ochre}" stroke-width="1.3"/></g>` +
    ink(screen, 1) +
    `<circle cx="377" cy="595" r="3.4" fill="${PAPER}" stroke="#1A1412" stroke-width=".9"/><circle cx="389" cy="595" r="3.4" fill="${PAPER}" stroke="#1A1412" stroke-width=".9"/><circle cx="401" cy="595" r="3.4" fill="${PAPER}" stroke="#1A1412" stroke-width=".9"/>` +
    ink(`M377 592v3M389 592.5l1.8 2.3M401 592l-1.5 2.8`, 0.7) +
    `<circle cx="378" cy="614" r="4" fill="${PAPER}" stroke="#1A1412" stroke-width="1"/><circle cx="378" cy="614" r="1.4" fill="#1A1412"/><circle cx="396" cy="614" r="4" fill="${PAPER}" stroke="#1A1412" stroke-width="1"/><circle cx="396" cy="614" r="1.4" fill="#1A1412"/>` +
    ink(`M378 618C380 640 400 650 398 676C396 700 414 702 418 690`, 1.1) + // probe lead over the edge
    lines(371, 604, 30, 4, 2, 'h', 0.5);
  return obj('scope', col, inkL);
}

export { RR };
