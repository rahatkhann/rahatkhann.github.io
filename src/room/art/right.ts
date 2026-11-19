/** Right side: wall calendar, corkboard, pirate flag, jersey on a hook, soccer ball, media console (turntable, VCR, CRT TV), plant. */
import { E, INK, L, PAPER, R, SPOT, fill, hatch, ink, n, obj, poly } from './kit';
import { FLOOR_Y } from './base';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Wall calendar showing the real current month, today circled. */
export function calendar(now = new Date()): string {
  const x = 1214, y = 214, w = 104;
  const pic = R(x, y + 6, w, 54);
  const head = R(x, y + 60, w, 15);
  const grid = R(x, y + 75, w, 78);
  const first = new Date(now.getFullYear(), now.getMonth(), 1).getDay();
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const cw = w / 7, ch = 12.4;
  let nums = '', gl = '', today = '';
  for (let d = 1; d <= days; d++) {
    const i = first + d - 1;
    const cx = x + (i % 7) * cw + cw / 2, cy = y + 88 + Math.floor(i / 7) * ch;
    nums += `<text x="${n(cx)}" y="${n(cy)}" text-anchor="middle">${d}</text>`;
    if (d === now.getDate()) today = `<circle cx="${n(cx)}" cy="${n(cy - 2.4)}" r="5.4" fill="none" stroke="${SPOT.vermilion}" stroke-width="1.2"/>`;
  }
  for (let c = 1; c < 7; c++) gl += `M${n(x + c * cw)} ${y + 77}v74`;
  let rings = '';
  for (let i = 0; i < 9; i++) rings += `M${n(x + 10 + i * 10.6)} ${y + 9}a2 3 0 1 1 0 -6`;
  const col = fill(pic, PAPER) + fill(head, SPOT.burgundy) + fill(grid, PAPER) + fill(`M${x + 8} ${y + 52}l22 -26 14 14 12 -10 22 22 18 -12 0 12Z`, SPOT.ochreTint) + `<circle cx="${x + 78}" cy="${y + 24}" r="8" fill="${SPOT.ochre}"/>`;
  const inkL =
    ink(L(x + 26, y + 4, x + w / 2, y - 14, x + w - 26, y + 4), 0.7) +
    `<circle cx="${x + w / 2}" cy="${y - 15}" r="1.8" fill="${INK}"/>` +
    hatch(pic, 'h45', 'opacity=".4"') +
    ink(`M${x + 8} ${y + 52}l22 -26 14 14 12 -10 22 22 18 -12`, 0.8) +
    hatch(`M${x + 30} ${y + 26}l14 14 12 -10 22 22H${x + 30}Z`, 'h45d') +
    ink(R(x, y + 6, w, 147), 1.3) +
    ink(L(x, y + 60, x + w, y + 60) + L(x, y + 75, x + w, y + 75), 0.9) +
    `<text x="${x + w / 2}" y="${y + 70.6}" class="t-cap" font-size="6.6" text-anchor="middle" fill="${PAPER}" style="fill:${PAPER}" data-cal-month>${MONTHS[now.getMonth()].toUpperCase()} ${now.getFullYear()}</text>` +
    ink(gl, 0.4) +
    `<g class="t-cap" font-size="5.6" letter-spacing="0" data-cal-days>${nums}</g>` +
    today +
    ink(rings, 0.9) +
    hatch(R(x + 3, y + 153, w, 4), 'h45d');
  return obj('calendar', col, inkL);
}

export function corkboard(): string {
  const x = 1346, y = 194, w = 210, h = 158;
  const frame = `M${x} ${y}h${w}v${h}h${-w}ZM${x + 10} ${y + 10}v${h - 20}h${w - 20}v${-(h - 20)}Z`;
  const cork = R(x + 10, y + 10, w - 20, h - 20);
  const card = (cx: number, cy: number, cw: number, chh: number, rot: number, inner: string, colr: string = PAPER, ctl = '') =>
    `<g${ctl ? ` data-ctl="${ctl}"` : ''}><g transform="rotate(${rot} ${cx} ${cy})">${fill(R(cx - cw / 2, cy - chh / 2, cw, chh), colr)}${ink(R(cx - cw / 2, cy - chh / 2, cw, chh), 0.8)}${inner}</g></g>`;
  const pin = (px: number, py: number, c: string) => `<circle cx="${px}" cy="${py}" r="3" fill="${c}" stroke="${INK}" stroke-width=".7"/>`;
  const scribble = (cx: number, cy: number, wdt: number, rows: number) => {
    let d = '';
    for (let i = 0; i < rows; i++) d += `M${n(cx - wdt / 2)} ${n(cy + i * 5)}q${n(wdt / 4)} -2 ${n(wdt / 2)} 0t${n(wdt / 2 - i * 3)} 0`;
    return ink(d, 0.5);
  };
  const col = fill(frame, SPOT.ochreTint, 'fill-rule="evenodd"') + fill(cork, SPOT.ochre);
  const inkL =
    hatch(cork, 'cork') +
    hatch(frame, 'h45', 'fill-rule="evenodd"') +
    ink(frame, 1.3, 'fill-rule="evenodd"') +
    card(1392, 240, 62, 40, -4, `<text x="1392" y="238" class="t-cap" font-size="9" text-anchor="middle">LINKEDIN</text>${scribble(1392, 245, 40, 2)}`, PAPER, 'corkboard-linkedin') +
    // the Instagram polaroid: a hatched photo with a little ink camera, lettered underneath
    card(
      1460,
      258,
      56,
      58,
      3,
      `${fill(R(1440, 235, 40, 31), SPOT.burgundyTint)}${hatch(R(1440, 235, 40, 31), 'h45d', 'opacity=".55"')}${ink(R(1440, 235, 40, 31), 0.6)}` +
        `${fill('M1452.5 243.5h15a3 3 0 0 1 3 3v9a3 3 0 0 1 -3 3h-15a3 3 0 0 1 -3 -3v-9a3 3 0 0 1 3 -3Z', PAPER)}${ink('M1452.5 243.5h15a3 3 0 0 1 3 3v9a3 3 0 0 1 -3 3h-15a3 3 0 0 1 -3 -3v-9a3 3 0 0 1 3 -3Z', 0.8)}` +
        `<circle cx="1460" cy="251" r="3.6" fill="none" stroke="${INK}" stroke-width=".8"/><circle cx="1466.3" cy="246.6" r=".7" fill="${INK}"/>` +
        `<text x="1460" y="279" class="t-cap" font-size="6.6" text-anchor="middle">INSTAGRAM</text>`,
      PAPER,
      'corkboard-instagram',
    ) +
    card(1518, 236, 40, 44, -6, scribble(1518, 230, 28, 3), SPOT.ochreLight) +
    card(1410, 310, 78, 30, 2, `${ink(`M1384 298v24`, 0.6, 'stroke-dasharray="2 2"')}<text x="1416" y="313" class="t-cap" font-size="6" text-anchor="middle">MATCH DAY</text>${ink(L(1396, 318, 1440, 318), 0.5)}`) +
    card(1500, 312, 52, 34, -3, `${scribble(1500, 306, 34, 4)}${scribble(1500, 316, 26, 5)}`, PAPER) +
    pin(1392, 222, SPOT.vermilion) +
    pin(1460, 232, SPOT.burgundy) +
    pin(1518, 216, SPOT.burgundy) +
    pin(1410, 296, SPOT.ochre) +
    pin(1500, 297, SPOT.vermilion) +
    hatch(R(x + 4, y + h, w, 5), 'h45d');
  return obj('corkboard', col, inkL);
}

export function ball(): string {
  const cx = 1296, cy = FLOOR_Y + 66, r = 34;
  const pent = (px: number, py: number, s: number, rot: number) => {
    let d = '';
    for (let i = 0; i < 5; i++) {
      const a = ((rot + i * 72) * Math.PI) / 180;
      d += `${i ? 'L' : 'M'}${n(px + Math.sin(a) * s)} ${n(py - Math.cos(a) * s)}`;
    }
    return d + 'Z';
  };
  const centre = pent(cx + 2, cy - 2, 11, 0);
  let seams = '', outer = '';
  for (let i = 0; i < 5; i++) {
    const a = (i * 72 * Math.PI) / 180;
    const sx = cx + 2 + Math.sin(a) * 11, sy = cy - 2 - Math.cos(a) * 11;
    const ex = cx + 2 + Math.sin(a) * 22, ey = cy - 2 - Math.cos(a) * 22;
    seams += `M${n(sx)} ${n(sy)}L${n(ex)} ${n(ey)}`;
    const ox = cx + 2 + Math.sin(a + 0.63) * 30, oy = cy - 2 - Math.cos(a + 0.63) * 30;
    outer += pent(ox, oy, 7, i * 72 + 36);
  }
  const col = `<g class="ball-roll">${fill(E(cx, cy, r, r), PAPER)}</g>`;
  const inkL =
    hatch(E(cx + 2, cy + r + 2, r * 1.1, 5), 'x45', 'class="ball-shadow"') +
    // .ball-roll moves + scales (perspective); only .ball-spin turns, so the shading keeps its light
    `<g class="ball-roll"><clipPath id="ball-clip"><path d="${E(cx, cy, r, r)}"/></clipPath><g clip-path="url(#ball-clip)"><g class="ball-spin">${hatch(centre + outer, 'x45d')}${ink(centre + outer, 0.9)}${ink(seams, 0.8)}</g>${hatch(`M${cx + 10} ${cy - r}a${r} ${r} 0 0 1 0 ${2 * r}h30v${-2 * r}Z`, 'h45')}</g>` +
    ink(E(cx, cy, r, r), 1.5) +
    `</g>`;
  return obj('ball', col, inkL, '', E(cx, cy, r, r));
}

export function plant(): string {
  const pot = poly(1554, 786, 1600, 786, 1594, FLOOR_Y + 8, 1560, FLOOR_Y + 8);
  const rim = R(1550, 778, 54, 10);
  const leaf = (bx: number, by: number, tx: number, ty: number, wdt: number) => {
    const mx = (bx + tx) / 2, my = (by + ty) / 2;
    const dx = ty - by, dy = -(tx - bx);
    const len = Math.hypot(dx, dy) || 1;
    const ox = (dx / len) * wdt, oy = (dy / len) * wdt;
    const shape = `M${n(bx)} ${n(by)}Q${n(mx + ox)} ${n(my + oy)} ${n(tx)} ${n(ty)}Q${n(mx - ox)} ${n(my - oy)} ${n(bx)} ${n(by)}Z`;
    let veins = `M${n(bx)} ${n(by)}L${n(tx)} ${n(ty)}`;
    for (const t of [0.3, 0.5, 0.7]) {
      const px = bx + (tx - bx) * t, py = by + (ty - by) * t;
      veins += `M${n(px)} ${n(py)}l${n(ox * 0.5 + (tx - bx) * 0.08)} ${n(oy * 0.5 + (ty - by) * 0.08)}M${n(px)} ${n(py)}l${n(-ox * 0.5 + (tx - bx) * 0.08)} ${n(-oy * 0.5 + (ty - by) * 0.08)}`;
    }
    return { shape, veins };
  };
  const ls = [
    leaf(1578, 780, 1530, 640, 22),
    leaf(1580, 780, 1560, 606, 20),
    leaf(1582, 782, 1610, 650, 18),
    leaf(1576, 782, 1508, 712, 18),
    leaf(1584, 782, 1620, 720, 16),
  ];
  let shapes = '', veins = '', stems = '';
  for (const l of ls) {
    shapes += l.shape;
    veins += l.veins;
  }
  stems += ink(`M1578 784Q1574 720 1556 650M1580 784Q1584 700 1562 612M1582 784Q1596 720 1606 656`, 0.9);
  const col = fill(pot, SPOT.ochre) + fill(rim, SPOT.ochre) + `<g class="leaves">${fill(shapes, PAPER)}</g>`;
  const ko = pot + rim;
  const inkL = hatch(pot, 'h45') + ink(pot, 1.3) + hatch(rim, 'h45d') + ink(rim, 1.3) + `<g class="leaves">${stems + hatch(shapes, 'stip') + ink(shapes, 1.1) + ink(veins, 0.5)}</g>`;
  return obj('plant', col, inkL, 'data-sway', ko);
}

export { L };

/** A small wall shelf on two brackets (the plant stands on it): `x`, `y` = top-left of the plank. */
export function wallShelf(x: number, y: number, w: number): string {
  const plank = R(x, y, w, 7);
  const br = (bx: number) => `M${n(bx)} ${y + 7}h5v20q-2 -14 -5 -20Z`;
  const brackets = br(x + 12) + br(x + w - 17);
  return (
    `<g class="wall-shelf" aria-hidden="true">` +
    hatch(R(x + 4, y + 7, w - 2, 5), 'h45d', 'opacity=".55"') + // its shadow on the wall
    `<g class="c">${fill(plank + brackets, SPOT.ochreTint)}</g>` +
    `<g class="i">${hatch(plank, 'hh', 'opacity=".55"')}${ink(plank, 1.2)}${hatch(brackets, 'h45')}${ink(brackets, 0.9)}</g>` +
    `</g>`
  );
}
