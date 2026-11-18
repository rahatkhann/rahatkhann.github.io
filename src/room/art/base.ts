/** Wall, floor, rug, pendant lamp, window (+ sky), curtain. */
import { E, L, PAPER, R, SPOT, fill, hatch, ink, n, obj, poly, solid } from './kit';
import { sceneryLayers, skyLayers, weatherLayers } from './sky';
import { color } from '../../theme/tokens';
import { SCENE_W } from '../layout';

export const FLOOR_Y = 840;
const VP = { x: SCENE_W / 2, y: 420 }; // one-point perspective for the floor
const atY = (x: number, y: number) => VP.x + (x - VP.x) * ((y - VP.y) / (FLOOR_Y - VP.y));

/** Wall + baseboard + floor (drawn wide so any viewport aspect stays filled). */
export function wallAndFloor(): string {
  const X0 = -900, X1 = SCENE_W + 900;
  // the wall: paper with a faint vertical texture; slightly darker towards the corners
  const wall =
    fill(R(X0, -700, X1 - X0, FLOOR_Y + 700), PAPER) +
    hatch(R(X0, -700, X1 - X0, FLOOR_Y + 700), 'wall') +
    hatch(R(X0, -700, 900, FLOOR_Y + 700), 'h45', 'opacity=".18"') +
    hatch(R(SCENE_W, -700, 900, FLOOR_Y + 700), 'h45', 'opacity=".18"');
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

/**
 * A woven rug in front of the bookcase, drawn to size in the floor's one-point perspective:
 * `cx` centre, `half` = half its back edge, `yb`/`yf` = back and front edges (scene y).
 */
export function rug(cx = 800, half = 188, yb = 896, yf = 992): string {
  const xbL = cx - half, xbR = cx + half;
  // the side edges run to the vanishing point, like the floorboards
  const toFront = (x: number) => VP.x + (x - VP.x) * ((yf - VP.y) / (yb - VP.y));
  const xfL = toFront(xbL) - 6, xfR = toFront(xbR) + 6;
  const outer = poly(xbL, yb, xbR, yb, xfR, yf, xfL, yf);
  const inset = (k: number) => poly(xbL + k * 1.2, yb + k * 0.7, xbR - k * 1.2, yb + k * 0.7, xfR - k * 1.6, yf - k, xfL + k * 1.6, yf - k);
  let fringe = '';
  const tufts = Math.round((xbR - xbL) / 9.4);
  for (let i = 0; i <= tufts; i++) {
    const t = i / tufts;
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

/**
 * A slim crown moulding where the wall meets the ceiling. It is drawn at y = 0 and the room moves it
 * (transform) to just under the header, so the pendant's cord starts below the header text at any
 * viewport size (room/index.ts).
 */
export function ceiling(): string {
  const X0 = -900, X1 = SCENE_W + 900;
  return (
    `<g class="ceiling" aria-hidden="true">` +
    fill(R(X0, -14, X1 - X0, 14), PAPER) +
    hatch(R(X0, -10, X1 - X0, 6), 'h45') +
    ink(L(X0, -14, X1, -14), 0.6) +
    ink(L(X0, -10, X1, -10), 0.9) +
    ink(L(X0, -4, X1, -4), 0.6) +
    ink(L(X0, 0, X1, 0), 1.1) +
    hatch(R(X0, 0, X1 - X0, 5), 'h45d', 'opacity=".5"') +
    `</g>`
  );
}

/** Pendant lamp hanging over the desk. The `.pend` group swings (window feature), `.pend-bulb` goes dark when the light is off. */
export function pendant(): string {
  const cx = 236, top = 118, rim = 160;
  const shade = `M${cx - 44} ${rim}Q${cx - 40} ${top + 8} ${cx} ${top}Q${cx + 40} ${top + 8} ${cx + 44} ${rim}Z`;
  const col = `<g class="pend">${fill(shade, SPOT.burgundy)}${fill(E(cx, rim + 4, 10, 6), SPOT.ochre, 'class="pend-bulb"')}</g>`;
  const inkL =
    `<g class="pend">` +
    `<path d="${L(cx, -700, cx, top - 10)}" class="k pend-cord" stroke-width="0.9"/>` +
    ink(R(cx - 5, top - 12, 10, 8), 1) +
    hatch(`M${cx + 6} ${top + 1}Q${cx + 38} ${top + 10} ${cx + 44} ${rim}L${cx + 18} ${rim}Z`, 'h45d') +
    ink(shade, 1.4) +
    ink(E(cx, rim, 44, 4), 1) +
    hatch(E(cx, rim + 1.5, 40, 2.5), 'x45d') +
    ink(E(cx, rim + 4, 10, 6), 0.9) +
    ink(`M${cx - 30} ${rim - 14}Q${cx} ${rim - 22} ${cx + 30} ${rim - 14}`, 0.6) +
    `<circle class="hit" cx="${cx}" cy="${rim}" r="30" fill="#000" fill-opacity="0"/>` +
    `</g>`;
  // the ceiling rose the cord hangs from (moved with the ceiling; it does not swing)
  const rose = `<g class="pend-rose">${fill(`M${cx - 12} -700h24l-4 8h-16Z`, SPOT.ochreTint)}${ink(`M${cx - 12} -700h24l-4 8h-16Z`, 0.9)}</g>`;
  return obj('pendant', col, rose + inkL);
}

export type Sky = 'day' | 'evening' | 'night';
export function skyNow(d = new Date()): Sky {
  const h = d.getHours() + d.getMinutes() / 60;
  if (h >= 7 && h < 17.5) return 'day';
  if (h >= 17.5 && h < 20.5) return 'evening';
  if (h >= 5.5 && h < 7) return 'evening';
  return 'night';
}

/** A small brass dial (window controls). Its pointer group turns; a bigger invisible circle is the tap target (>= 44px on phones). */
function knob(ctl: string, cx: number, cy: number): string {
  return `<g data-ctl="${ctl}"><circle class="kn-face" cx="${cx}" cy="${cy}" r="6.4" fill="${SPOT.ochre}" stroke="${color.ink}" stroke-width="1"/><circle cx="${cx}" cy="${cy}" r="3.4" fill="none" stroke="${color.ink}" stroke-width=".5"/><g class="knob-pointer" style="transform-origin:${cx}px ${cy}px"><path d="M${cx} ${cy}v-6" stroke="${color.ink}" stroke-width="1.3" stroke-linecap="round"/></g><circle class="hit" cx="${cx}" cy="${cy}" r="27" fill="#000" fill-opacity="0"/></g>`;
}

/** Curtain geometry (closed state): two panels on the rod; `data-panel` groups are scaled towards their outer edge. */
export const CURTAIN = { top: 182, bot: 548, lx: 46, lw: 162, rx: 380, rw: 190, open: 0.32 };

function panel(side: 'l' | 'r'): { col: string; ink: string; ko: string } {
  const { top, bot } = CURTAIN;
  const xo = side === 'l' ? CURTAIN.lx : CURTAIN.rx;
  const w = side === 'l' ? CURTAIN.lw : CURTAIN.rw;
  const dir = side === 'l' ? 1 : -1;
  const xi = xo + dir * w;
  const m1 = top + (bot - top) * 0.33, m2 = top + (bot - top) * 0.7;
  // one wavy vertical line at x (the same wave for every fold, so pleats run parallel)
  const wave = (x: number, down: boolean) => (down ? `C${n(x - 4)} ${n(m1)} ${n(x + 6)} ${n(m2)} ${n(x - 2)} ${bot}` : `C${n(x + 6)} ${n(m2)} ${n(x - 4)} ${n(m1)} ${n(x)} ${top}`);
  const shape = `M${n(xo)} ${top}L${n(xi)} ${top}${wave(xi, true)}Q${n((xo + xi) / 2)} ${bot + 8} ${n(xo)} ${bot + 2}Z`;
  const count = Math.round(w / 22);
  let folds = '', stripes = '', rings = '';
  for (let i = 1; i < count; i++) {
    const fx = xo + (dir * w * i) / count;
    folds += `M${n(fx)} ${top + 4}${wave(fx, true)}`;
    rings += `M${n(fx)} ${top - 6}v6`;
    if (i % 2 === 1) {
      const fx2 = xo + (dir * w * (i + 1)) / count;
      stripes += `M${n(fx)} ${top + 4}${wave(fx, true)}L${n(fx2 - 2)} ${bot}${wave(fx2, false).replace(`${n(fx2)} ${top}`, `${n(fx2)} ${top + 4}`)}Z`;
    }
  }
  const edge = `M${n(xo)} ${top}L${n(xo + dir * 12)} ${top}${wave(xo + dir * 12, true)}L${n(xo)} ${bot + 2}Z`;
  return {
    ko: `<g data-panel="${side}">${fill(shape, PAPER)}</g>`,
    col: `<g data-panel="${side}">${fill(shape, SPOT.burgundy)}</g>`,
    ink:
      `<g data-panel="${side}">` +
      hatch(stripes, 'stip') +
      hatch(edge, 'stipd') +
      ink(shape, 1.2) +
      ink(folds, 0.7) +
      ink(rings, 0.8) +
      `</g>`,
  };
}

export function windowAndSky(sky: Sky, showCurtain: boolean): string {
  const x = 70, y = 190, w = 260, h = 320, f = 14; // ends above the desk lamp
  const gx = x + f, gy = y + f, gw = w - 2 * f, gh = h - 2 * f;
  const glass = R(gx, gy, gw, gh);
  // ---- outside: sky + scenery + weather, all clipped to the glass (see art/sky.ts; the window CSS shows the right layers)
  const s = skyLayers(), sc = sceneryLayers();
  const skyG =
    `<g class="sky" data-sky="${sky}" data-weather="clear" data-scenery="palms"><clipPath id="win-clip"><path d="${glass}"/></clipPath><g clip-path="url(#win-clip)"><g transform="translate(${gx} ${gy})">` +
    `<g class="c">${s.col}${sc.col}</g><g class="i">${s.ink}${sc.ink}${weatherLayers()}</g></g></g></g>`;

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
    hatch(R(x - 6, y + h + 14, w + 12, 9), 'x45d');
  const windowObj = obj('window', '', skyG + frameInk);

  // ---- curtain: two panels on a rod (the knobs sit on top of it so they stay reachable when it is closed)
  let curtain = '';
  if (showCurtain) {
    const { top } = CURTAIN;
    const l = panel('l'), r = panel('r');
    const rod = ink(L(40, top - 6, 392, top - 6), 2) + `<circle cx="40" cy="${top - 6}" r="4.5" fill="${PAPER}" stroke="${color.ink}" stroke-width="1"/><circle cx="392" cy="${top - 6}" r="4.5" fill="${PAPER}" stroke="${color.ink}" stroke-width="1"/>`;
    // the panels knock out what is behind them (so the window does not print through the cloth), then colour, then ink
    curtain = `<g class="obj" data-obj="curtain">${l.ko}${r.ko}<g class="c">${l.col}${r.col}</g><g class="i">${l.ink}${r.ink}${rod}</g></g>`;
  }
  const knobs = knob('weather-knob', x + 40, y + h - f / 2) + knob('scenery-knob', x + w - 40, y + h - f / 2);
  return windowObj + curtain + `<g class="win-knobs">${knobs}</g>`;
}

export { solid };
