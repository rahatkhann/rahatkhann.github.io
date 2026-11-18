/** Right side: wall calendar, corkboard, jersey on a hook, soccer ball, CRT TV on a VCR on a cabinet, plant. */
import { E, INK, L, PAPER, R, RR, SPOT, colorOf, fill, hatch, ink, lines, muted, n, obj, poly, solid } from './kit';
import { FLOOR_Y } from './base';
import type { RoomConfig } from '../../types';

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

/** A framed engraved circuit schematic (an ECE wall print). */
export function schematic(): string {
  const x = 1416, y = 372, w = 118, h = 88;
  const frame = `M${x} ${y}h${w}v${h}h${-w}ZM${x + 8} ${y + 8}v${h - 16}h${w - 16}v${-(h - 16)}Z`;
  const mat = R(x + 8, y + 8, w - 16, h - 16);
  // a little RC filter + op-amp, drawn like a textbook plate
  const wires =
    `M${x + 18} ${y + 34}h12l3 -5 5 10 5 -10 5 10 5 -10 3 5h10` + // resistor
    `M${x + 66} ${y + 34}v12M${x + 60} ${y + 46}h12M${x + 60} ${y + 50}h12M${x + 66} ${y + 50}v10M${x + 60} ${y + 60}h12M${x + 63} ${y + 63}h6` + // capacitor to ground
    `M${x + 66} ${y + 34}h12M${x + 78} ${y + 24}v22l20 -11Z` + // op-amp
    `M${x + 98} ${y + 35}h8M${x + 72} ${y + 41}h6`;
  const col = fill(frame, SPOT.ochreTint, 'fill-rule="evenodd"') + fill(mat, PAPER);
  const inkL =
    hatch(frame, 'h45', 'fill-rule="evenodd"') +
    ink(frame, 1.2, 'fill-rule="evenodd"') +
    ink(R(x + 12, y + 12, w - 24, h - 24), 0.4) +
    ink(wires, 0.8) +
    `<circle cx="${x + 18}" cy="${y + 34}" r="1.6" fill="${INK}"/><circle cx="${x + 106}" cy="${y + 35}" r="1.6" fill="${INK}"/><circle cx="${x + 66}" cy="${y + 34}" r="1.4" fill="${INK}"/>` +
    `<text x="${x + w / 2}" y="${y + h - 13}" class="t-cap" font-size="5" text-anchor="middle">FIG. 7 · ACTIVE LOW-PASS</text>` +
    ink(L(x + w / 2, y - 12, x + 20, y) + L(x + w / 2, y - 12, x + w - 20, y), 0.6) +
    `<circle cx="${x + w / 2}" cy="${y - 13}" r="1.6" fill="${INK}"/>` +
    hatch(R(x + 3, y + h, w, 4), 'h45d');
  return obj('schematic', col, inkL);
}

export function corkboard(): string {
  const x = 1346, y = 194, w = 210, h = 158;
  const frame = `M${x} ${y}h${w}v${h}h${-w}ZM${x + 10} ${y + 10}v${h - 20}h${w - 20}v${-(h - 20)}Z`;
  const cork = R(x + 10, y + 10, w - 20, h - 20);
  const card = (cx: number, cy: number, cw: number, chh: number, rot: number, inner: string, colr: string = PAPER) =>
    `<g transform="rotate(${rot} ${cx} ${cy})">${fill(R(cx - cw / 2, cy - chh / 2, cw, chh), colr)}${ink(R(cx - cw / 2, cy - chh / 2, cw, chh), 0.8)}${inner}</g>`;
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
    card(1392, 240, 62, 40, -4, scribble(1392, 232, 44, 3)) +
    card(1460, 256, 46, 56, 3, `${fill(R(1442, 234, 36, 32), SPOT.burgundyTint)}${hatch(R(1442, 234, 36, 32), 'h45d')}${ink(R(1442, 234, 36, 32), 0.6)}`) +
    card(1518, 236, 40, 44, -6, scribble(1518, 230, 28, 3), SPOT.ochreLight) +
    card(1410, 310, 78, 30, 2, `${ink(`M1384 298v24`, 0.6, 'stroke-dasharray="2 2"')}<text x="1416" y="313" class="t-cap" font-size="6" text-anchor="middle">MATCH DAY</text>${ink(L(1396, 318, 1440, 318), 0.5)}`) +
    card(1500, 312, 52, 34, -3, scribble(1500, 306, 36, 2)) +
    pin(1392, 222, SPOT.vermilion) +
    pin(1460, 230, SPOT.burgundy) +
    pin(1518, 216, SPOT.burgundy) +
    pin(1410, 296, SPOT.ochre) +
    pin(1500, 297, SPOT.vermilion) +
    hatch(R(x + 4, y + h, w, 5), 'h45d');
  return obj('corkboard', col, inkL);
}

export function jersey(cfg: RoomConfig['jersey']): string {
  const primary = muted(colorOf(cfg.primary));
  const secondary = muted(colorOf(cfg.secondary));
  const hookX = 1290, hookY = 404;
  const shirt = `M1258 440L1232 452L1218 492L1240 500L1248 482L1248 566L1332 566L1332 482L1340 500L1362 492L1348 452L1322 440Q1290 458 1258 440Z`;
  const stripes = R(1268, 446, 12, 120) + R(1300, 446, 12, 120);
  const col =
    fill(shirt, primary) +
    `<clipPath id="jersey-clip"><path d="${shirt}"/></clipPath><g clip-path="url(#jersey-clip)">${fill(stripes, secondary)}</g>` +
    fill(`M1258 440Q1290 458 1322 440L1316 438Q1290 450 1264 438Z`, secondary);
  const inkL =
    ink(`M${hookX} ${hookY}q6 0 6 6t-6 6`, 1.4) +
    `<circle cx="${hookX}" cy="${hookY - 3}" r="2.2" fill="${SPOT.ochre}" stroke="${INK}" stroke-width=".8"/>` +
    ink(L(hookX, hookY + 12, 1256, 440) + L(hookX, hookY + 12, 1324, 440), 0.9) + // hanger
    hatch(`M1248 482L1248 566L1262 566L1262 470Z`, 'stip') +
    hatch(`M1332 482L1332 566L1318 566L1318 470Z`, 'stip') +
    hatch(`M1232 452L1218 492L1240 500L1246 470Z`, 'stip') +
    ink(shirt, 1.4) +
    ink(`M1248 482L1240 500M1332 482L1340 500`, 0.8) +
    ink(`M1270 490q4 30 -2 70M1312 488q-6 34 4 72M1290 520v40`, 0.5) + // folds
    ink(`M1300 470l12 0l0 9q0 9 -6 12q-6 -3 -6 -12Z`, 0.8) + // a plain shield crest (no club marks)
    `<text x="1290" y="530" class="t-serif" font-size="30" text-anchor="middle" fill="${INK}" fill-opacity=".85">${cfg.number}</text>`;
  return obj('jersey', col, inkL, 'data-sway');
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
  const col = fill(E(cx, cy, r, r), PAPER);
  const inkL =
    hatch(E(cx + 2, cy + r + 2, r * 1.1, 5), 'x45') +
    `<clipPath id="ball-clip"><path d="${E(cx, cy, r, r)}"/></clipPath><g clip-path="url(#ball-clip)">${hatch(centre + outer, 'x45d')}${ink(centre + outer, 0.9)}${ink(seams, 0.8)}${hatch(`M${cx + 10} ${cy - r}a${r} ${r} 0 0 1 0 ${2 * r}h30v${-2 * r}Z`, 'h45')}</g>` +
    ink(E(cx, cy, r, r), 1.5);
  return obj('ball', col, inkL);
}

export function tvSet(): string {
  // cabinet
  const ctop = 712;
  const cab = R(1378, ctop + 10, 176, FLOOR_Y - ctop - 4);
  const ctopBoard = R(1370, ctop, 192, 10);
  const doors = R(1386, ctop + 18, 78, 98) + R(1468, ctop + 18, 78, 98);
  // VCR + TV
  const vcr = R(1392, 686, 148, 26);
  const tv = RR(1404, 552, 126, 134, 9);
  const screen = RR(1416, 564, 90, 108, 14);
  const col =
    fill(cab + ctopBoard, SPOT.ochreTint) +
    fill(tv, SPOT.ochreTint) +
    fill(vcr, SPOT.burgundy) +
    `<rect x="1500" y="693" width="20" height="8" fill="${PAPER}"/>`;
  let scan = '';
  for (let y = 568; y < 672; y += 3.2) scan += `M1416 ${n(y)}h90`;
  const inkL =
    // cabinet
    hatch(R(1378, ctop + 10, 176, 12), 'x45d') +
    hatch(doors, 'h45') +
    ink(cab, 1.4) +
    ink(doors, 1) +
    ink(R(1392, ctop + 24, 66, 86) + R(1474, ctop + 24, 66, 86), 0.5) +
    `<circle cx="1458" cy="${ctop + 68}" r="2.4" fill="${INK}"/><circle cx="1474" cy="${ctop + 68}" r="2.4" fill="${INK}"/>` +
    hatch(ctopBoard, 'hh') +
    ink(ctopBoard, 1.4) +
    hatch(R(1372, FLOOR_Y + 6, 188, 6), 'x45d') +
    // VCR
    hatch(vcr, 'x45') +
    ink(vcr, 1.3) +
    fill(R(1404, 696, 70, 4), INK) +
    ink(R(1404, 696, 70, 4), 0.7, `stroke="${PAPER}"`) +
    ink(R(1500, 693, 20, 8), 0.6) +
    `<text x="1510" y="699.6" font-size="5.6" text-anchor="middle" fill="${SPOT.vermilion}" class="t-cap vcr-clock" style="fill:${SPOT.vermilion};letter-spacing:.05em">12:00</text>` +
    `<circle cx="1528" cy="697" r="1.8" fill="${PAPER}"/><circle cx="1484" cy="697" r="1.8" fill="${PAPER}"/>` +
    // TV
    ink(`M1467 552L1436 486M1467 552L1500 480`, 1) +
    `<circle cx="1436" cy="486" r="1.6" fill="${INK}"/><circle cx="1500" cy="480" r="1.6" fill="${INK}"/>` +
    ink(`M1452 552q15 -14 30 0Z`, 1.1) +
    hatch(tv, 'hh', 'opacity=".55"') +
    ink(tv, 1.5) +
    solid(screen) +
    `<clipPath id="tv-clip"><path d="${screen}"/></clipPath><g clip-path="url(#tv-clip)" class="tv-screen"><path d="${screen}" fill="url(#stipd)" style="filter:invert(1)" opacity=".45"/>${ink(scan, 0.7, `stroke="${PAPER}" stroke-opacity=".16"`)}<rect class="tv-bar" x="1416" y="590" width="90" height="12" fill="${PAPER}" fill-opacity=".12"/>${ink(`M1424 574q20 -8 50 -4`, 1.2, `stroke="${PAPER}" stroke-opacity=".35"`)}</g>` +
    ink(screen, 1.2) +
    `<circle cx="1517" cy="584" r="5" fill="${PAPER}" stroke="${INK}" stroke-width="1"/><circle cx="1517" cy="602" r="5" fill="${PAPER}" stroke="${INK}" stroke-width="1"/>` +
    ink(`M1517 581v3M1517 599l2 2`, 0.8) +
    lines(1511, 618, 12, 50, 3.4, 'h', 0.7);
  return obj('tv', col, inkL);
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
  const col = fill(pot, SPOT.ochre) + fill(rim, SPOT.ochre) + fill(shapes, PAPER);
  const inkL = hatch(pot, 'h45') + ink(pot, 1.3) + hatch(rim, 'h45d') + ink(rim, 1.3) + stems + hatch(shapes, 'stip') + ink(shapes, 1.1) + ink(veins, 0.5);
  return obj('plant', col, `<g class="leaves">${inkL}</g>`, 'data-sway');
}

export { L };
