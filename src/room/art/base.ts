/** Wall, floor, rug, pendant lamp, window (+ sky), curtain. */
import { E, L, PAPER, R, SPOT, fill, hatch, ink, n, obj, poly, solid } from './kit';
import { color } from '../../theme/tokens';

export const FLOOR_Y = 840;
const VP = { x: 800, y: 420 }; // one-point perspective for the floor
const atY = (x: number, y: number) => VP.x + (x - VP.x) * ((y - VP.y) / (FLOOR_Y - VP.y));

/** Wall + baseboard + floor (drawn wide so any viewport aspect stays filled). */
export function wallAndFloor(): string {
  const X0 = -900, X1 = 2500;
  // the wall: paper with a faint vertical texture; slightly darker towards the corners
  const wall =
    fill(R(X0, -700, X1 - X0, FLOOR_Y + 700), PAPER) +
    hatch(R(X0, -700, X1 - X0, FLOOR_Y + 700), 'wall') +
    hatch(R(X0, -700, 900, FLOOR_Y + 700), 'h45', 'opacity=".18"') +
    hatch(R(1600, -700, 900, FLOOR_Y + 700), 'h45', 'opacity=".18"');
  // baseboard
  const bb = ink(L(X0, 806, X1, 806), 1.1) + ink(L(X0, 810, X1, 810), 0.6) + ink(L(X0, FLOOR_Y, X1, FLOOR_Y), 1.4) + hatch(R(X0, 822, X1 - X0, 18), 'h45');
  // floorboards in one-point perspective
  let boards = '';
  let joints = '';
  let grain = '';
  for (let x = X0; x <= X1; x += 58) {
    const xb = atY(x, 1300);
    boards += `M${n(x)} ${FLOOR_Y}L${n(xb)} 1300`;
    // staggered butt joints + a couple of grain strokes per board
    const s = Math.abs(Math.sin(x * 12.9898) * 43758.5453) % 1;
    for (const jy of [862 + s * 40, 930 + s * 55]) {
      const a = atY(x, jy), b = atY(x + 58, jy);
      joints += `M${n(a)} ${n(jy)}L${n(b)} ${n(jy)}`;
    }
    for (const t of [0.35, 0.68]) {
      const y0 = 852 + s * 30, y1 = y0 + 34 + s * 30;
      grain += `M${n(atY(x + 58 * t, y0))} ${n(y0)}L${n(atY(x + 58 * t, y1))} ${n(y1)}`;
    }
  }
  const floor =
    fill(R(X0, FLOOR_Y, X1 - X0, 500), SPOT.ochreLight) +
    hatch(R(X0, FLOOR_Y, X1 - X0, 14), 'x45') + // shadow along the wall
    ink(boards, 0.8) +
    ink(joints, 0.7) +
    ink(grain, 0.45, 'stroke-opacity=".7"');
  return `<g class="layer-wall">${wall}${bb}</g><g class="layer-floor">${floor}</g>`;
}

/** A small woven rug in front of the bookcase. */
export function rug(): string {
  const yb = 896, yf = 992;
  const xbL = 612, xbR = 988;
  const xfL = atY(612, yf) - 6, xfR = atY(988, yf) + 6;
  const outer = poly(xbL, yb, xbR, yb, xfR, yf, xfL, yf);
  const inset = (k: number) => poly(xbL + k * 1.2, yb + k * 0.7, xbR - k * 1.2, yb + k * 0.7, xfR - k * 1.6, yf - k, xfL + k * 1.6, yf - k);
  let fringe = '';
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const xb = xbL + (xbR - xbL) * t, xf = xfL + (xfR - xfL) * t;
    fringe += `M${n(xb)} ${yb}l0 -6M${n(xf)} ${yf}l0 7`;
  }
  const col = fill(outer, SPOT.burgundy) + fill(inset(9), SPOT.ochre) + fill(inset(14), SPOT.burgundy) + fill(inset(26), SPOT.ochreTint);
  const inkL =
    hatch(inset(26), 'weave') +
    ink(outer, 1.2) +
    ink(inset(9), 0.7) +
    ink(inset(14), 0.7) +
    ink(inset(26), 0.7) +
    ink(fringe, 0.6) +
    hatch(poly(xfL, yf, xfR, yf, xfR + 4, yf + 5, xfL - 4, yf + 5), 'h45d');
  return obj('rug', col, inkL, '', outer);
}

/** Pendant lamp hanging over the desk. */
export function pendant(): string {
  const cx = 236, top = 118, rim = 160;
  const shade = `M${cx - 44} ${rim}Q${cx - 40} ${top + 8} ${cx} ${top}Q${cx + 40} ${top + 8} ${cx + 44} ${rim}Z`;
  const col = fill(shade, SPOT.burgundy) + fill(E(cx, rim + 4, 10, 6), SPOT.ochre);
  const inkL =
    ink(L(cx, -700, cx, top - 10), 0.9) +
    ink(R(cx - 5, top - 12, 10, 8), 1) +
    hatch(`M${cx + 6} ${top + 1}Q${cx + 38} ${top + 10} ${cx + 44} ${rim}L${cx + 18} ${rim}Z`, 'h45d') +
    ink(shade, 1.4) +
    ink(E(cx, rim, 44, 4), 1) +
    hatch(E(cx, rim + 1.5, 40, 2.5), 'x45d') +
    ink(E(cx, rim + 4, 10, 6), 0.9) +
    ink(`M${cx - 30} ${rim - 14}Q${cx} ${rim - 22} ${cx + 30} ${rim - 14}`, 0.6);
  return obj('pendant', col, inkL, 'data-sway');
}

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

export type Sky = 'day' | 'evening' | 'night';
export function skyNow(d = new Date()): Sky {
  const h = d.getHours() + d.getMinutes() / 60;
  if (h >= 7 && h < 17.5) return 'day';
  if (h >= 17.5 && h < 20.5) return 'evening';
  if (h >= 5.5 && h < 7) return 'evening';
  return 'night';
}

/** Palm-tree silhouette (Los Angeles out the window). */
function palm(x: number, base: number, h: number, lean: number): string {
  const tx = x + lean, ty = base - h;
  let fronds = '';
  for (const [dx, dy] of [[-26, 10], [-20, -6], [-6, -16], [12, -14], [24, -2], [26, 12], [-14, 18], [10, 18]]) {
    fronds += `M${n(tx)} ${n(ty)}q${n(dx * 0.5)} ${n(dy * 0.4 - 6)} ${dx} ${dy}`;
  }
  return ink(`M${x} ${base}Q${n(x + lean * 0.2)} ${n(base - h * 0.5)} ${n(tx)} ${n(ty)}`, 1.6) + ink(fronds, 0.9);
}

/** A small brass dial (window controls). Its pointer group turns; a bigger invisible circle is the tap target. */
function knob(ctl: string, cx: number, cy: number): string {
  return `<g data-ctl="${ctl}"><circle cx="${cx}" cy="${cy}" r="6.4" fill="${SPOT.ochre}" stroke="${color.ink}" stroke-width="1"/><circle cx="${cx}" cy="${cy}" r="3.4" fill="none" stroke="${color.ink}" stroke-width=".5"/><g class="knob-pointer" style="transform-origin:${cx}px ${cy}px"><path d="M${cx} ${cy}v-6" stroke="${color.ink}" stroke-width="1.3" stroke-linecap="round"/></g><circle class="hit" cx="${cx}" cy="${cy}" r="16" fill="#000" fill-opacity="0"/></g>`;
}

export function windowAndSky(sky: Sky, showCurtain: boolean): string {
  const x = 70, y = 190, w = 260, h = 320, f = 14; // ends above the desk lamp
  const gx = x + f, gy = y + f, gw = w - 2 * f, gh = h - 2 * f;
  const glass = R(gx, gy, gw, gh);
  // ---- sky (its own group so ambient animation can swap it later)
  let skyCol = '', skyInk = '';
  if (sky === 'night') {
    skyInk += hatch(glass, 'x45d') + `<circle cx="${gx + 172}" cy="${gy + 52}" r="17" fill="${PAPER}"/>` + ink(`M${gx + 172} ${gy + 35}a17 17 0 1 0 0.1 0`, 0.9);
    skyInk += `<circle cx="${gx + 179}" cy="${gy + 50}" r="15" fill="url(#x45)"/>`;
    for (const [sx, sy] of [[40, 40], [92, 80], [140, 128], [28, 150], [196, 110], [70, 196]]) skyInk += `<g class="star"><path d="M${gx + sx} ${gy + sy - 3}v6M${gx + sx - 3} ${gy + sy}h6" stroke="${PAPER}" stroke-width=".9"/></g>`;
  } else {
    if (sky === 'evening') skyCol += fill(R(gx, gy + gh * 0.45, gw, gh * 0.55), SPOT.ochre) + fill(R(gx, gy + gh * 0.3, gw, gh * 0.15), SPOT.ochreTint);
    else skyCol += fill(glass, '#F8F2E4');
    // clouds: engraved outlines with a little hatching underneath
    const cloud = (cx: number, cy: number, s: number) =>
      `<g class="cloud">${fill(`M${cx - 30 * s} ${cy}q2 -14 16 -12q6 -14 22 -8q14 -8 22 6q14 0 12 14Z`, PAPER)}${ink(`M${cx - 30 * s} ${cy}q2 -14 16 -12q6 -14 22 -8q14 -8 22 6q14 0 12 14Z`, 0.8)}${hatch(`M${cx - 26 * s} ${cy}h58v-5h-58Z`, 'hh')}</g>`;
    skyInk += cloud(gx + 60, gy + 74, 1) + cloud(gx + 160, gy + 132, 0.8);
    if (sky === 'day') skyInk += `<g class="bird">${ink(`M${gx + 120} ${gy + 44}q5 -5 9 0q4 -5 9 0`, 0.8)}</g>`;
  }
  // distant rooftops + palms in the lower panes
  const roofs = poly(gx, gy + gh, gx, gy + gh - 38, gx + 40, gy + gh - 52, gx + 70, gy + gh - 40, gx + 70, gy + gh - 60, gx + 112, gy + gh - 60, gx + 112, gy + gh - 34, gx + 160, gy + gh - 46, gx + 196, gy + gh - 30, gx + gw, gy + gh - 42, gx + gw, gy + gh);
  skyCol += fill(roofs, sky === 'night' ? SPOT.burgundy : SPOT.burgundyTint);
  skyInk += hatch(roofs, sky === 'night' ? 'x45d' : 'h45') + ink(roofs, 0.8) + palm(gx + 52, gy + gh - 40, 120, 8) + palm(gx + 176, gy + gh - 36, 96, -6);
  const skyG = `<g class="sky" data-sky="${sky}"><clipPath id="win-clip"><path d="${glass}"/></clipPath><g clip-path="url(#win-clip)"><g class="c">${skyCol}</g><g class="i">${skyInk}</g></g></g>`;

  // ---- frame, mullions, sill
  const frame = `M${x} ${y}h${w}v${h}h${-w}ZM${gx} ${gy}v${gh}h${gw}v${-gh}Z`;
  const mull = R(gx + gw / 2 - 4, gy, 8, gh) + R(gx, gy + 132, gw, 8);
  const sill = R(x - 14, y + h, w + 28, 14);
  const frameInk =
    hatch(frame, 'h45', 'fill-rule="evenodd"') +
    ink(frame, 1.4, 'fill-rule="evenodd"') +
    fill(mull, PAPER) +
    hatch(mull, 'h45') +
    ink(mull, 1) +
    ink(R(gx + 3, gy + 3, gw - 6, gh - 6), 0.5) +
    fill(sill, PAPER) +
    hatch(sill, 'h45') +
    ink(sill, 1.3) +
    hatch(R(x - 6, y + h + 14, w + 12, 9), 'x45d') +
    knob('weather-knob', x + 40, y + h - f / 2) +
    knob('scenery-knob', x + w - 40, y + h - f / 2);
  const windowObj = obj('window', '', skyG + frameInk);

  // ---- curtain on a rod
  let curtain = '';
  if (showCurtain) {
    const cx0 = 318, cx1 = 378, top = 182, bot = 548;
    const m1 = top + (bot - top) * 0.33, m2 = top + (bot - top) * 0.7;
    const shape = `M${cx0} ${top}C${cx0 - 6} ${m1} ${cx0 + 10} ${m2} ${cx0 - 4} ${bot}L${cx1} ${bot + 4}C${cx1 + 6} ${m2} ${cx1 - 6} ${m1} ${cx1} ${top}Z`;
    let folds = '';
    for (const fx of [332, 346, 360]) folds += `M${fx} ${top + 4}C${fx - 4} ${m1} ${fx + 6} ${m2} ${fx - 2} ${bot}`;
    curtain = obj(
      'curtain',
      fill(shape, SPOT.burgundy),
      hatch(`M${cx0} ${top}C${cx0 - 6} ${m1} ${cx0 + 10} ${m2} ${cx0 - 4} ${bot}L${cx0 + 12} ${bot}C${cx0 + 18} ${m2} ${cx0 + 4} ${m1} ${cx0 + 14} ${top}Z`, 'stipd') +
        hatch(`M352 ${top}C348 ${m1} 358 ${m2} 350 ${bot + 2}L366 ${bot + 3}C370 ${m2} 360 ${m1} 366 ${top}Z`, 'stip') +
        ink(shape, 1.2) +
        ink(folds, 0.7) +
        ink(L(40, top - 6, 392, top - 6), 2) +
        `<circle cx="40" cy="${top - 6}" r="4.5" fill="${PAPER}" stroke="${color.ink}" stroke-width="1"/><circle cx="392" cy="${top - 6}" r="4.5" fill="${PAPER}" stroke="${color.ink}" stroke-width="1"/>` +
        ink(`M${cx0 + 6} ${top - 6}v6M${cx0 + 26} ${top - 6}v6M${cx0 + 46} ${top - 6}v6`, 0.8),
    );
  }
  return windowObj + curtain;
}

export { solid };
