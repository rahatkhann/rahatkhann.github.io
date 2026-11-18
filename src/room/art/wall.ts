/** Wall decor: the clock above the window, the jersey on its hook, the pirate flag. Same marks as the rest of the room (kit.ts). */
import { E, INK, L, PAPER, R, RR, SPOT, colorOf, fill, hatch, ink, mix, n, obj, poly, solid } from './kit';
import { color } from '../../theme/tokens';
import type { RoomConfig } from '../../types';

/**
 * Wall clock above the window, set to the time it was drawn. Hands are groups (.clock-h/.clock-m/
 * .clock-s) rotated about the centre; the room ticks them via their transform attribute.
 */
export const CLOCK = { cx: 150, cy: 122, r: 30 };
export function clock(now = new Date()): string {
  const { cx, cy, r } = CLOCK;
  const face = r - 6;
  let ticks = '';
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6, l = i % 3 ? 2.6 : 5;
    ticks += `M${n(cx + Math.sin(a) * (face - 1))} ${n(cy - Math.cos(a) * (face - 1))}L${n(cx + Math.sin(a) * (face - 1 - l))} ${n(cy - Math.cos(a) * (face - 1 - l))}`;
  }
  const h = now.getHours() % 12, m = now.getMinutes(), sec = now.getSeconds();
  const hand = (cls: string, deg: number, d: string, w: number, stroke: string = color.ink) =>
    `<g class="${cls}" transform="rotate(${n(deg)} ${cx} ${cy})"><path d="${d}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" fill="none"/></g>`;
  const col = hatch(E(cx + 3, cy + 4, r, r), 'h45d', 'opacity=".5"') + fill(E(cx, cy, r, r), SPOT.ochreTint) + fill(E(cx, cy, face, face), PAPER); // shadow on the wall, then the clock
  const inkL =
    hatch(`M${cx} ${cy - r}A${r} ${r} 0 0 1 ${cx} ${cy + r}L${cx} ${cy + face}A${face} ${face} 0 0 0 ${cx} ${cy - face}Z`, 'h45') +
    ink(E(cx, cy, r, r), 1.4) +
    ink(E(cx, cy, face, face), 1) +
    ink(ticks, 0.9) +
    `<text x="${cx}" y="${cy - 9}" class="t-serif" font-size="8" text-anchor="middle">12</text>` +
    hand('clock-h', (h + m / 60) * 30, `M${cx} ${cy + 3}V${cy - 11}`, 2.2) +
    hand('clock-m', (m + sec / 60) * 6, `M${cx} ${cy + 4}V${cy - 18}`, 1.4) +
    hand('clock-s', sec * 6, `M${cx} ${cy + 6}V${cy - 19}`, 0.7, SPOT.vermilion) +
    `<circle cx="${cx}" cy="${cy}" r="1.8" fill="${color.ink}"/>` +
    ink(L(cx, cy - r, cx, cy - r - 8), 0.8) +
    `<circle cx="${cx}" cy="${cy - r - 9}" r="1.6" fill="${color.ink}"/>`;
  return obj('clock', col, inkL);
}

/* ---------------- jersey ---------------- */
const SHIRT = `M1258 440L1232 452L1218 492L1240 500L1248 482L1248 566L1332 566L1332 482L1340 500L1362 492L1348 452L1322 440Q1290 458 1258 440Z`;
const COLLAR = `M1255 440Q1290 463 1325 440L1316 436Q1290 452 1264 436Z`;
const CUFFS = poly(1218, 492, 1240, 500, 1242.4, 493.4, 1220.4, 485.4) + poly(1362, 492, 1340, 500, 1337.6, 493.4, 1359.6, 485.4);

/**
 * A plain home kit on a hook: solid body, contrasting trim on the collar and cuffs, no marks. The
 * front has only a small plain circle where a crest would sit; the back (.jersey-back, hidden until
 * flipped) carries the name and number. `.jersey-shirt` (both layers) is what flips; the hook stays.
 */
export function jersey(cfg: RoomConfig['jersey']): string {
  const body = mix(mix(colorOf(cfg.body), PAPER, 0.2), INK, 0.06); // toned into the print
  const trim = mix(colorOf(cfg.trim), PAPER, 0.45);
  const hookX = 1290, hookY = 404;
  const shade =
    hatch(`M1248 482L1248 566L1262 566L1262 470Z`, 'stip') +
    hatch(`M1332 482L1332 566L1318 566L1318 470Z`, 'stip') +
    hatch(`M1232 452L1218 492L1240 500L1246 470Z`, 'stip');
  const shirtInk = (side: 'front' | 'back') =>
    shade +
    ink(SHIRT, 1.4) +
    ink(COLLAR + CUFFS, 0.8) +
    ink(`M1248 482L1240 500M1332 482L1340 500`, 0.8) +
    ink(`M1270 490q4 30 -2 70M1312 488q-6 34 4 72`, 0.5) + // folds
    (side === 'front'
      ? `<circle cx="1306" cy="474" r="6.4" fill="none" stroke="${INK}" stroke-width=".9"/><circle cx="1306" cy="474" r="4" fill="none" stroke="${INK}" stroke-width=".5"/>`
      : `<text x="1290" y="486" class="t-cap" font-size="12" text-anchor="middle" fill="none" stroke="${INK}" stroke-width=".5" style="fill:none;letter-spacing:.2em">${cfg.name}</text>` +
        `<text x="1290" y="546" class="t-serif" font-size="50" text-anchor="middle" fill="none" stroke="${INK}" stroke-width=".7" style="fill:none">${cfg.number}</text>`);
  const shirtCol = (side: 'front' | 'back') =>
    fill(SHIRT, body) +
    fill(COLLAR + CUFFS, trim) +
    (side === 'front'
      ? fill(E(1306, 474, 6.4, 6.4), trim)
      : `<text x="1290" y="486" class="t-cap" font-size="12" text-anchor="middle" style="fill:${trim};letter-spacing:.2em">${cfg.name}</text>` +
        `<text x="1290" y="546" class="t-serif" font-size="50" text-anchor="middle" style="fill:${trim}">${cfg.number}</text>`);
  const flip = (inner: (s: 'front' | 'back') => string) =>
    `<g class="jersey-hang"><g class="jersey-shirt"><g class="jersey-front">${inner('front')}</g><g class="jersey-back" display="none">${inner('back')}</g></g></g>`;
  const hook =
    ink(`M${hookX} ${hookY}q6 0 6 6t-6 6`, 1.4) +
    `<circle cx="${hookX}" cy="${hookY - 3}" r="2.2" fill="${SPOT.ochre}" stroke="${INK}" stroke-width=".8"/>` +
    ink(L(hookX, hookY + 12, 1256, 440) + L(hookX, hookY + 12, 1324, 440), 0.9); // hanger
  return obj('jersey', flip(shirtCol), hook + flip(shirtInk), 'data-sway');
}

/* ---------------- pirate flag ---------------- */
/** Deterministic jitter for the frayed edges. */
const jit = (i: number, k: number) => {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * An original pirate flag: a black cloth with tattered, frayed fly and foot edges, hung from a
 * slim rod (a cord to one nail above its middle). On it, an engraved skull in a burgundy bandana over crossed tools (a soldering
 * iron and a screwdriver as the crossbones). `.flag-cloth` (both layers) is what waves.
 */
export function flag(): string {
  const x0 = 1414, x1 = 1532, top = 386, bot = 470;
  // outline: hoist (left) straight-ish, top edge sagging slightly, fly (right) + foot (bottom) tattered
  let d = `M${x0} ${top}Q${(x0 + x1) / 2} ${top + 7} ${x1} ${top}`;
  for (let i = 1; i <= 8; i++) {
    const y = top + ((bot - top) * i) / 8;
    d += `L${n(x1 - 2 - jit(i, 1) * 9 * (i / 8 + 0.3))} ${n(y - 4)}L${n(x1 - jit(i, 2) * 4)} ${n(y)}`;
  }
  for (let i = 1; i <= 12; i++) {
    const x = x1 - ((x1 - x0) * i) / 12;
    d += `L${n(x + 4)} ${n(bot - 2 - jit(i, 3) * 10)}L${n(x)} ${n(bot + jit(i, 4) * 5)}`;
  }
  d += `L${x0} ${top + 2}Z`;
  const holes = E(1428, 452, 3, 2) + E(1520, 404, 2, 3) + E(1496, 458, 2.5, 1.8);
  // frayed threads hanging off the foot
  let threads = '';
  for (let i = 0; i < 9; i++) {
    const x = x0 + 8 + i * 13 + jit(i, 5) * 6;
    threads += `M${n(x)} ${n(bot - 1)}q${n(-1 + jit(i, 6) * 2)} 4 ${n(-1 + jit(i, 7) * 3)} ${n(5 + jit(i, 8) * 5)}`;
  }

  // crossed tools behind the skull, built along +x then rotated into place
  const cx = 1473, cy = 426;
  const iron = (() => {
    const g = R(0, -4.5, 32, 9) + R(32, -3, 6, 6) + R(38, -1.5, 44, 3) + poly(82, -1.5, 94, 0, 82, 1.5);
    const col = fill(R(0, -4.5, 32, 9), SPOT.burgundy) + fill(R(32, -3, 6, 6), SPOT.ochre) + fill(R(38, -1.5, 44, 3) + poly(82, -1.5, 94, 0, 82, 1.5), PAPER);
    const k = ink(g, 0.8) + ink(`M7 -4.5v9M12 -4.5v9M17 -4.5v9`, 0.5) + ink(`M0 0q-6 2 -10 8`, 0.7, `stroke="${PAPER}"`);
    return { col: `<g transform="translate(${cx - 34} ${cy + 33}) rotate(-44)">${col}</g>`, ink: `<g transform="translate(${cx - 34} ${cy + 33}) rotate(-44)">${k}</g>` };
  })();
  const driver = (() => {
    const g = RR(0, -5, 30, 10, 3) + R(30, -2.5, 4, 5) + R(34, -1.4, 50, 2.8) + R(84, -2.4, 6, 4.8);
    const col = fill(RR(0, -5, 30, 10, 3), SPOT.ochre) + fill(R(30, -2.5, 4, 5) + R(34, -1.4, 50, 2.8) + R(84, -2.4, 6, 4.8), PAPER);
    const k = ink(g, 0.8) + ink(`M4 -2h22M4 2h22`, 0.5);
    return { col: `<g transform="translate(${cx - 34} ${cy - 33}) rotate(44)">${col}</g>`, ink: `<g transform="translate(${cx - 34} ${cy - 33}) rotate(44)">${k}</g>` };
  })();

  // skull: cranium + jaw, eye sockets, nose, teeth; bandana over the crown, knot + tails to the right
  const cranium = `M${cx - 17} ${cy + 2}C${cx - 19} ${cy - 22} ${cx + 19} ${cy - 22} ${cx + 17} ${cy + 2}C${cx + 16} ${cy + 8} ${cx + 11} ${cy + 9} ${cx + 10} ${cy + 12}L${cx + 10} ${cy + 18}Q${cx} ${cy + 22} ${cx - 10} ${cy + 18}L${cx - 10} ${cy + 12}C${cx - 11} ${cy + 9} ${cx - 16} ${cy + 8} ${cx - 17} ${cy + 2}Z`;
  const eyes = E(cx - 7, cy + 1, 4.6, 4.2) + E(cx + 7, cy + 1, 4.6, 4.2);
  const nose = `M${cx} ${cy + 6}l-2.6 5h5.2Z`;
  const bandana = `M${cx - 18} ${cy - 4}C${cx - 18} ${cy - 24} ${cx + 18} ${cy - 24} ${cx + 18} ${cy - 4}Q${cx} ${cy - 9} ${cx - 18} ${cy - 4}Z`;
  const knot = E(cx + 19, cy - 6, 3.6, 3);
  const tails = `M${cx + 21} ${cy - 5}q8 2 11 10l-4 1q-3 -6 -8 -8ZM${cx + 21} ${cy - 7}q9 -2 14 4l-3 3q-4 -4 -11 -4Z`;
  let dots = '';
  for (const [dx, dy] of [[-10, -11], [-2, -15], [7, -13], [12, -8], [-13, -6], [2, -8]]) dots += E(cx + dx, cy + dy, 1.3, 1.3);

  // skull + crossed tools, scaled up about the skull centre
  const big = (inner: string) => `<g clip-path="url(#flag-clip)"><g transform="translate(${cx} ${cy + 2}) scale(1.22) translate(${-cx} ${-cy - 2})">${inner}</g></g>`;
  const cloth = (inner: string) => `<g class="flag-cloth" style="transform-origin:${x0}px ${top}px">${inner}</g>`;
  const col = cloth(
    `<clipPath id="flag-clip"><path d="${d}"/></clipPath>` +
    fill(d, mix(INK, PAPER, 0.06)) +
      fill(holes, PAPER) +
      big(iron.col + driver.col + fill(cranium, PAPER) + fill(bandana + knot + tails, SPOT.burgundy) + fill(dots, PAPER)),
  );
  // white-line engraving on the black cloth: a few paper-coloured fold strokes
  const folds = ink(`M1440 ${top + 6}q-4 30 2 76M1508 ${top + 6}q5 34 -3 72M1474 ${bot - 20}q2 8 -1 16`, 0.6, `stroke="${PAPER}" stroke-opacity=".35"`);
  const inkL =
    // the rod it hangs from (cord to a nail above the middle) + rings
    ink(L(x0 + 4, top - 4, (x0 + x1) / 2, top - 18, x1 - 4, top - 4), 0.6) +
    `<circle cx="${(x0 + x1) / 2}" cy="${top - 18}" r="1.8" fill="${INK}"/>` +
    `<rect x="${x0 - 6}" y="${top - 5.6}" width="${x1 - x0 + 12}" height="3.2" fill="${SPOT.ochreTint}" stroke="${INK}" stroke-width="0.9"/>` +
    `<circle cx="${x0 - 6}" cy="${top - 4}" r="3" fill="${SPOT.ochre}" stroke="${INK}" stroke-width="0.9"/><circle cx="${x1 + 6}" cy="${top - 4}" r="3" fill="${SPOT.ochre}" stroke="${INK}" stroke-width="0.9"/>` +
    [x0 + 6, (x0 + x1) / 2, x1 - 6].map((rx) => ink(`M${rx - 2} ${top + 1}a2.2 3.4 0 1 1 4 0`, 0.7)).join('') +
    cloth(
      folds +
        ink(d, 1.1) +
        ink(threads, 0.6) +
        ink(holes, 0.6) +
        big(
          iron.ink +
          driver.ink +
          hatch(`M${cx + 4} ${cy - 4}C${cx + 16} ${cy - 4} ${cx + 17} ${cy + 2} ${cx + 10} ${cy + 12}L${cx + 10} ${cy + 18}Q${cx + 6} ${cy + 20} ${cx + 3} ${cy + 20}Z`, 'h45d', 'opacity=".55"') +
        ink(cranium, 1.1) +
        solid(eyes + nose) +
        ink(`M${cx - 6} ${cy + 14}v5M${cx - 2} ${cy + 14.5}v5.5M${cx + 2} ${cy + 14.5}v5.5M${cx + 6} ${cy + 14}v5M${cx - 9} ${cy + 14}h18`, 0.6) +
        hatch(bandana, 'h45', 'opacity=".5"') +
        ink(bandana + knot + tails, 0.9),
        ),
    ) +
    `<path class="hit" d="${R(x0 - 8, top - 20, x1 - x0 + 16, bot - top + 30)}" fill="#000" fill-opacity="0"/>`;
  return obj('flag', col, inkL);
}

