/**
 * The kitten: an original small fluffy cat, drawn like the rest of the room (ink outlines, hatched
 * shading, flat riso spot colours offset from the ink). Not based on any existing character.
 *
 * It is drawn in its own coordinates: facing right, standing on y = 0, about 58 units long. The
 * kitten feature (features/kitten.ts) moves, flips and scales the whole thing, shows one pose at a
 * time, and animates the parts below with transforms only:
 *
 *   pose      parts (data-k)                                pivots (KIT_PIVOT)
 *   stand     tail, tail2, leg-bf, leg-ff, leg-bn, leg-fn,  tail base, tail mid, hips, shoulders,
 *             head, eyes                                     neck, eye
 *   sit       tail2 (tip), paw (near front leg), head, eyes
 *   loaf      tail2, eyes
 *   sleep     breath (body + head)
 *   stretch   (static: the stretch-and-yawn pose)
 *
 * Every part carries its own colour group (.c: offset + multiplied by the room's defs) and ink, so a
 * part always moves as one piece.
 */
import { E, INK, PAPER, SPOT, mix, n } from './kit';
import { tape } from '../../theme/tokens';

export type KittenColor = 'orange' | 'black' | 'grey' | 'calico' | 'cream' | 'smoky';

interface Palette {
  base: string;
  light: string; // muzzle, chest, paws
  far: string; // the far legs (a shade darker)
  stripe: string | null;
  stripeOp: number;
  patches?: [string, string]; // calico
  eye: string;
  outline: string; // the ink outline colour (paper-ish on a black cat would vanish: it stays ink, with paper fur strokes)
  fur: string; // the fine fur strokes
  /** Points (ears, tail tip, paws) a shade darker than the body (smoky). */
  points?: string;
  /** Soft hatched shading on the body's underside. */
  soft?: boolean;
}
const SMOKE = '#8E8A86';

const PALETTES: Record<KittenColor, Palette> = {
  orange: { base: mix(tape.ochre, PAPER, 0.16), light: SPOT.ochreLight, far: mix(tape.ochre, INK, 0.2), stripe: mix(INK, tape.ochre, 0.25), stripeOp: 0.75, eye: '#7C8A3A', outline: INK, fur: INK },
  black: { base: mix(INK, PAPER, 0.1), light: mix(INK, PAPER, 0.32), far: INK, stripe: null, stripeOp: 0, eye: SPOT.ochre, outline: INK, fur: PAPER },
  grey: { base: mix(INK, PAPER, 0.52), light: mix(INK, PAPER, 0.8), far: mix(INK, PAPER, 0.38), stripe: INK, stripeOp: 0.5, eye: SPOT.ochre, outline: INK, fur: INK },
  calico: { base: mix(PAPER, '#FFFFFF', 0.35), light: PAPER, far: mix(PAPER, INK, 0.12), stripe: null, stripeOp: 0, patches: [SPOT.ochre, mix(INK, PAPER, 0.18)], eye: '#7C8A3A', outline: INK, fur: INK },
  smoky: { base: mix(SMOKE, PAPER, 0.1), light: mix(SMOKE, PAPER, 0.48), far: mix(SMOKE, INK, 0.2), points: mix(SMOKE, INK, 0.32), stripe: null, stripeOp: 0, eye: SPOT.ochre, outline: INK, fur: INK, soft: true },
  cream: { base: mix(tape.ochre, PAPER, 0.62), light: PAPER, far: mix(tape.ochre, PAPER, 0.4), stripe: SPOT.ochre, stripeOp: 0.85, eye: '#7C8A3A', outline: INK, fur: INK },
};
export const KITTEN_COLORS = Object.keys(PALETTES) as KittenColor[];

/** Pivots of the animated parts (kitten coordinates). */
export const KIT_PIVOT = {
  tail: [-21, -24],
  tail2: [-34, -41],
  'leg-bf': [-16, -16],
  'leg-ff': [10, -17],
  'leg-bn': [-10, -16],
  'leg-fn': [15, -17],
  head: [13, -27],
  eye: [25.5, -35.5],
  // sit
  sitTail2: [16, -2],
  sitPaw: [9, -25],
  sitHead: [5, -33],
  sitEyes: [7.5, -44],
  // loaf
  loafTail2: [10, -1],
  loafEyes: [16.5, -23],
  // sleep
  breath: [0, 0],
} as const;

/* ---------------- drawing helpers ---------------- */

/** A fluffy (scalloped) ellipse: little bumps all round, like fur. */
function fluff(cx: number, cy: number, rx: number, ry: number, bumps = 16, amp = 1.5, rot = 0): string {
  const r = (rot * Math.PI) / 180;
  const pt = (t: number, k: number) => {
    const x = Math.cos(t) * rx * k, y = Math.sin(t) * ry * k;
    return [cx + x * Math.cos(r) - y * Math.sin(r), cy + x * Math.sin(r) + y * Math.cos(r)];
  };
  let d = '';
  for (let i = 0; i < bumps; i++) {
    const t0 = (i / bumps) * Math.PI * 2, t1 = ((i + 1) / bumps) * Math.PI * 2;
    const [x0, y0] = pt(t0, 1);
    const [qx, qy] = pt((t0 + t1) / 2, 1 + amp / Math.min(rx, ry));
    const [x1, y1] = pt(t1, 1);
    d += `${i ? '' : `M${n(x0)} ${n(y0)}`}Q${n(qx)} ${n(qy)} ${n(x1)} ${n(y1)}`;
  }
  return d + 'Z';
}

const tri = (a: number[], b: number[], c: number[]) => `M${a[0]} ${a[1]}L${b[0]} ${b[1]}L${c[0]} ${c[1]}Z`;

/** A filled shape: paper knockout, offset colour, ink outline. */
function shape(d: string, colour: string, w = 1.2, extra = ''): string {
  return `<path d="${d}" fill="${PAPER}"/><g class="c"><path d="${d}" fill="${colour}"${extra}/></g><path d="${d}" class="k" stroke-width="${w}"/>`;
}
/** A tube (leg, tail): an ink stroke with a paper core, the colour stroke offset over it. */
function tube(d: string, colour: string, w: number): string {
  return `<path d="${d}" class="k" stroke-width="${n(w + 2.4)}"/><path d="${d}" fill="none" stroke="${PAPER}" stroke-width="${w}" stroke-linecap="round"/><g class="c"><path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linecap="round"/></g>`;
}
const stroke = (d: string, w: number, colour: string, op = 1) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linecap="round"${op < 1 ? ` stroke-opacity="${op}"` : ''}/>`;
const part = (k: string, inner: string, extra = '') => `<g data-k="${k}"${extra}>${inner}</g>`;

/** Ears: an outer triangle and a pink inner one. */
function ears(p: Palette, far: number[][], near: number[][]): string {
  const inner = (t: number[][]) => {
    const [a, b, c] = t;
    const m = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3];
    const s = (q: number[]) => [n(m[0] + (q[0] - m[0]) * 0.55), n(m[1] + (q[1] - m[1]) * 0.55 + 0.8)];
    return tri(s(a), s(b), s(c));
  };
  return shape(tri(far[0], far[1], far[2]), p.points ?? p.far, 1.1) + shape(tri(near[0], near[1], near[2]), p.points ?? p.base, 1.1) + `<g class="c"><path d="${inner(near)}" fill="${SPOT.burgundyTint}"/></g>`;
}
/** An open eye (ink almond + iris + glint); `data-k="eyes"` groups get blinked with scaleY. */
function eye(p: Palette, x: number, y: number): string {
  return `<ellipse cx="${x}" cy="${y}" rx="1.9" ry="2.3" fill="${p.eye}"/><ellipse cx="${x + 0.3}" cy="${y}" rx="0.9" ry="2" fill="${INK}"/><circle cx="${x - 0.5}" cy="${y - 0.9}" r="0.55" fill="${PAPER}"/><ellipse cx="${x}" cy="${y}" rx="1.9" ry="2.3" class="k" stroke-width=".7"/>`;
}
const closedEye = (x: number, y: number) => `<path d="M${x - 2} ${y}q2 1.8 4 0" class="k" stroke-width=".9"/>`;
const nose = (x: number, y: number) => `<path d="M${x - 1.3} ${y - 0.8}h2.6l-1.3 1.6Z" fill="${SPOT.burgundy}" stroke="${INK}" stroke-width=".5"/>`;
const whiskers = (x: number, y: number, dir = 1) =>
  stroke(`M${x} ${y}l${9 * dir} -2M${x} ${y + 1.2}l${9 * dir} 0.6M${x} ${y + 2.4}l${8 * dir} 2.6`, 0.45, INK, 0.7);

/* ---------------- poses ---------------- */

function standPose(p: Palette): string {
  const legC = (x: number, y0: number, far: boolean, k: string) =>
    part(k, tube(`M${x} ${y0}L${x} -1.6`, far ? p.far : p.base, 6.2) + shape(E(x + 1.2, -1.4, 3.6, 1.8), far ? p.far : (p.points ?? p.light), 0.9), ` data-px="${x}" data-py="${y0}"`);
  const body = fluff(-3, -21, 21, 11);
  const stripes = p.stripe
    ? stroke(`M-16 -30q2 5 0 9M-9 -31.5q2.5 5 0 10M-2 -31.8q2.5 5 0 10M5 -31q2 4.5 0 9`, 1.5, p.stripe, p.stripeOp)
    : '';
  const patches = p.patches ? `<g class="c"><path d="${fluff(-10, -25, 7, 5, 9, 0.8)}" fill="${p.patches[0]}"/><path d="${fluff(4, -27, 5, 4, 8, 0.7)}" fill="${p.patches[1]}"/></g>` : '';
  const tail =
    part(
      'tail',
      tube(`M-21 -24Q-31 -28 -34 -41`, p.base, 6.4) +
        (p.stripe ? stroke(`M-27 -27.5l2.5 -3.4M-31.6 -32l3 -2`, 1.3, p.stripe, p.stripeOp) : '') +
        part('tail2', tube(`M-34 -41Q-35.5 -51 -29 -55`, p.points ?? p.base, 6) + (p.stripe ? stroke(`M-36.5 -46.5l3.4 .4`, 1.3, p.stripe, p.stripeOp) : '')),
    );
  const head = part(
    'head',
    ears(p, [[14, -40], [15.5, -50.5], [21, -42]], [[21.5, -42.5], [27.5, -50.5], [29.5, -38.5]]) +
      shape(fluff(21, -34, 10.5, 9.4, 14, 1.1), p.base, 1.2) +
      (p.patches ? `<g class="c"><path d="${fluff(17, -38, 4.5, 3.6, 8, 0.6)}" fill="${p.patches[1]}"/></g>` : '') +
      shape(E(27.4, -30.6, 4.6, 3.4), p.light, 0.8) +
      (p.stripe ? stroke(`M18 -42.4l.6 3.2M21 -43.2l0 3.4M15.4 -40.4l1.4 2.6`, 1.1, p.stripe, p.stripeOp) : '') +
      stroke(`M15 -30q-2 2 -1 4M17 -28.4q-1.4 1.4 -.6 3`, 0.5, p.fur, 0.6) + // cheek fluff
      part('eyes', eye(p, 25.5, -35.5)) +
      nose(31, -33) +
      stroke(`M31 -32v1.6q-1 1.4 -2.4 .6M31 -30.4q1 1.4 2.2 .6`, 0.6, INK, 0.9) +
      whiskers(30, -31),
  );
  return (
    `<g data-pose="stand">` +
    tail +
    legC(-16, -16, true, 'leg-bf') +
    legC(10, -17, true, 'leg-ff') +
    `<g data-k="torso">${shape(body, p.base, 1.25)}${patches}<path d="${E(-2, -14.5, 15, 4.5)}" fill="url(#stip)" opacity=".7"/>${p.soft ? `<path d="${E(2, -15.5, 16, 5.5)}" fill="url(#h45)" opacity=".32"/>` : ''}${stroke(`M-21 -18q3 1.5 2 4M-14 -12.5l1.2 2.4M-6 -11l.8 2.6M2 -11.2l.6 2.4`, 0.55, p.fur, 0.7)}${stripes}</g>` +
    legC(-10, -16, false, 'leg-bn') +
    legC(15, -17, false, 'leg-fn') +
    head +
    `</g>`
  );
}

function sitPose(p: Palette): string {
  const stripes = p.stripe ? stroke(`M-13 -19q3 3 1 8M-7 -23q3 3 1.5 8`, 1.4, p.stripe, p.stripeOp) : '';
  const paw = (x: number, y0: number, far: boolean) => tube(`M${x} ${y0}L${x} -1.6`, far ? p.far : p.points ? p.base : p.light, 5.6) + shape(E(x + 1, -1.4, 3.4, 1.7), far ? p.far : (p.points ?? p.light), 0.9);
  return (
    `<g data-pose="sit" display="none">` +
    `<g data-k="sitTail">${tube(`M-15 -3C-8 1.5 8 1.5 16 -2`, p.base, 5.6)}${part('sitTail2', tube(`M16 -2Q21.5 -3.6 21.6 -9`, p.points ?? p.base, 5.2))}</g>` +
    shape(fluff(-6, -12.5, 13.5, 12, 14, 1.3), p.base, 1.2) +
    stripes +
    (p.soft ? `<path d="${E(-3, -6, 12, 5.5)}" fill="url(#h45)" opacity=".32"/>` : '') +
    paw(2.5, -21, true) +
    shape(fluff(4, -24, 9.6, 15, 14, 1.2), p.base, 1.2) +
    shape(E(6.5, -26, 5.4, 9), p.light, 0) + // the chest bib
    (p.patches ? `<g class="c"><path d="${fluff(-8, -16, 6, 5, 8, 0.7)}" fill="${p.patches[0]}"/></g>` : '') +
    part('sitPaw', paw(9, -25, false)) +
    part(
      'sitHead',
      ears(p, [[-1, -49], [0, -59], [6, -51.5]], [[8, -51.5], [14.5, -59], [16.5, -47]]) +
        shape(fluff(7.5, -43, 10.6, 9.6, 14, 1.1), p.base, 1.2) +
        (p.patches ? `<g class="c"><path d="${fluff(3, -47, 4.4, 3.4, 8, 0.6)}" fill="${p.patches[1]}"/></g>` : '') +
        shape(E(8.6, -39, 5, 3.6), p.light, 0.8) +
        (p.stripe ? stroke(`M5.4 -51.6l.4 3M8.4 -52.2v3.2M11.4 -51.4l-.4 3`, 1.1, p.stripe, p.stripeOp) : '') +
        part('sitEyes', eye(p, 4.4, -44) + eye(p, 11.2, -44)) +
        nose(8.2, -41) +
        stroke(`M8.2 -40.2v1.4q-1 1.2 -2.2 .4M8.2 -38.8q1 1.2 2.2 .4`, 0.6, INK, 0.9) +
        whiskers(12, -39.4) +
        whiskers(4.4, -39.4, -1) +
        // grooming: a tiny tongue (shown by the feature)
        `<path data-k="tongue" d="M7.6 -37.6q.6 2.2 1.4 0Z" fill="${SPOT.vermilion}" display="none"/>`,
    ) +
    `</g>`
  );
}

function loafPose(p: Palette): string {
  const stripes = p.stripe ? stroke(`M-12 -20q2 4 0 8M-5 -21.4q2 4 0 8.4M2 -21q2 4 0 8`, 1.4, p.stripe, p.stripeOp) : '';
  return (
    `<g data-pose="loaf" display="none">` +
    shape(fluff(0, -11, 21, 11, 18, 1.4), p.base, 1.25) +
    (p.patches ? `<g class="c"><path d="${fluff(-8, -14, 7, 5, 9, 0.8)}" fill="${p.patches[0]}"/></g>` : '') +
    stripes +
    `<path d="${E(0, -4.5, 16, 3.6)}" fill="url(#stip)" opacity=".7"/>` +
    (p.soft ? `<path d="${E(3, -6, 17, 5)}" fill="url(#h45)" opacity=".32"/>` : '') +
    `<g data-k="loafTail">${tube(`M-19 -3C-11 1.6 3 1.6 10 -1`, p.base, 5.4)}${part('loafTail2', tube(`M10 -1Q14 -1.6 15 -4.6`, p.points ?? p.base, 5))}</g>` +
    shape(E(14, -1.4, 3.4, 1.6), p.points ?? p.light, 0.8) +
    shape(E(20, -1.6, 3.2, 1.5), p.points ?? p.light, 0.8) +
    ears(p, [[8.5, -27], [9.6, -37], [14.6, -29.4]], [[16, -29.6], [22, -37], [23.6, -25.4]]) +
    shape(fluff(16, -21.6, 10.2, 9.2, 14, 1.1), p.base, 1.2) +
    shape(E(17, -17.6, 4.8, 3.4), p.light, 0.8) +
    (p.stripe ? stroke(`M13.8 -29.6l.4 3M16.6 -30v3.2M19.4 -29.4l-.4 3`, 1.1, p.stripe, p.stripeOp) : '') +
    part('loafEyes', eye(p, 13.2, -23) + eye(p, 19.8, -23)) +
    nose(16.6, -20) +
    stroke(`M16.6 -19.2v1.2q-1 1.1 -2 .3M16.6 -18q1 1.1 2 .3`, 0.6, INK, 0.9) +
    whiskers(20.4, -18.4) +
    whiskers(12.8, -18.4, -1) +
    `</g>`
  );
}

function sleepPose(p: Palette): string {
  const stripes = p.stripe ? stroke(`M-14 -19q3 2.6 2.4 6.4M-7 -23q3 2.6 2.4 7M0 -24.4q2.6 2.6 2 6.6`, 1.4, p.stripe, p.stripeOp) : '';
  return (
    `<g data-pose="sleep" display="none"><g data-k="breath">` +
    shape(fluff(-1, -12.4, 19.5, 12.6, 18, 1.4), p.base, 1.25) +
    (p.patches ? `<g class="c"><path d="${fluff(-7, -17, 7, 5, 9, 0.8)}" fill="${p.patches[0]}"/><path d="${fluff(-14, -9, 4, 3.4, 8, 0.6)}" fill="${p.patches[1]}"/></g>` : '') +
    stripes +
    `<path d="${E(-1, -5, 15, 3.6)}" fill="url(#stip)" opacity=".7"/>` +
    (p.soft ? `<path d="${E(1, -6.5, 16, 5)}" fill="url(#h45)" opacity=".32"/>` : '') +
    ears(p, [[4.6, -17.6], [3.6, -26.4], [10, -20]], [[11.4, -20.2], [16.6, -26], [17.6, -15.6]]) +
    shape(fluff(10.6, -12, 8.8, 7.8, 13, 1), p.base, 1.2) +
    shape(E(13.6, -8.6, 4.2, 3), p.light, 0.7) +
    closedEye(8, -12.4) +
    closedEye(14.4, -12.6) +
    nose(14, -10) +
    tube(`M-18 -5C-13 2 8 2.4 15 -1.6Q19 -4 18.4 -8`, p.base, 5.2) +
    (p.points ? tube(`M15 -1.6Q19 -4 18.4 -8`, p.points, 5.2) : '') +
    (p.stripe ? stroke(`M-6 1.2l.4 -3.4M2 1.4l-.2 -3.4`, 1.2, p.stripe, p.stripeOp) : '') +
    `</g></g>`
  );
}

function stretchPose(p: Palette): string {
  const legs = (x0: number, y0: number, x1: number, far: boolean) => tube(`M${x0} ${y0}L${x1} -1.6`, far ? p.far : p.base, 6) + shape(E(x1 + 1.4, -1.4, 3.6, 1.8), far ? p.far : (p.points ?? p.light), 0.9);
  return (
    `<g data-pose="stretch" display="none">` +
    tube(`M-22 -28Q-31 -36 -29 -50`, p.base, 6.2) +
    (p.points ? tube(`M-30.4 -42Q-30.6 -46.6 -29 -50`, p.points, 6.2) : '') +
    legs(-20, -20, -20, true) +
    legs(10, -14, 26, true) +
    shape(fluff(-3, -20, 20.5, 9.4, 16, 1.4, 16), p.base, 1.25) +
    (p.stripe ? stroke(`M-14 -28q2.6 4 .8 8.4M-7 -25.4q2.6 4 1 8.4M0 -22.6q2.4 3.8 1 8`, 1.4, p.stripe, p.stripeOp) : '') +
    (p.patches ? `<g class="c"><path d="${fluff(-9, -24, 6, 4.4, 8, 0.7, 16)}" fill="${p.patches[0]}"/></g>` : '') +
    legs(-15, -20, -15, false) +
    legs(13, -13, 30, false) +
    ears(p, [[19, -21], [17, -30], [24, -24]], [[25.4, -24], [31, -30], [32.4, -19.6]]) +
    shape(fluff(26.4, -15.6, 9.6, 8.6, 13, 1), p.base, 1.2) +
    shape(E(31.4, -11.6, 4.2, 3.4), p.light, 0.8) +
    closedEye(24, -17) +
    `<ellipse cx="31.8" cy="-9.6" rx="2.3" ry="2.9" fill="${SPOT.burgundy}" stroke="${INK}" stroke-width=".7"/>` + // the yawn
    `<path d="M30.6 -8.4q1.2 1.2 2.4 0" fill="${SPOT.vermilion}"/>` +
    nose(35.4, -13.4) +
    whiskers(34.4, -11.6) +
    `</g>`
  );
}

/** The whole kitten (all poses; the feature shows one). */
export function kittenArt(color: KittenColor): string {
  const p = PALETTES[color] ?? PALETTES.orange;
  // a soft contact shadow under every pose
  const shadow = `<path class="kit-shadow" d="${E(0, 0.6, 22, 3.2)}" fill="url(#x45d)" opacity=".55"/>`;
  return shadow + standPose(p) + sitPose(p) + loafPose(p) + sleepPose(p) + stretchPose(p);
}

/** The kitten's food bowl (scene coordinates: centre x, contact y). `.bowl-food` shrinks as it eats. */
export function foodBowl(x: number, y: number, w: number, name = 'kitty'): string {
  // Caveat is subset to lowercase letters: the bowl's lettering is the name in lowercase
  const word = name.toLowerCase().replace(/[^a-z]/g, '') || 'kitty';
  const h = w * 0.34, rx = w / 2;
  const body = `M${n(x - rx)} ${n(y - h)}L${n(x - rx * 0.78)} ${n(y)}H${n(x + rx * 0.78)}L${n(x + rx)} ${n(y - h)}Z`;
  const rim = E(x, y - h, rx, 3.4);
  let kib = '';
  for (let i = 0; i < 7; i++) kib += E(x - rx * 0.6 + i * rx * 0.2, y - h - 1.6 - (i % 2) * 1.4, 2.6, 1.8);
  return (
    `<g class="bowl" aria-hidden="true" pointer-events="none">` +
    `<path d="${E(x, y + 0.5, rx * 0.95, 3)}" fill="url(#x45d)" opacity=".6"/>` +
    `<path d="${body}" fill="${PAPER}"/><g class="c"><path d="${body}" fill="${SPOT.burgundy}"/></g>` +
    `<path d="${body}" fill="url(#h45)" opacity=".5"/><path d="${body}" class="k" stroke-width="1.1"/>` +
    `<path d="${rim}" fill="${PAPER}"/><path d="${rim}" class="k" stroke-width="1"/>` +
    `<g class="bowl-food" style="transform-box:fill-box;transform-origin:50% 100%"><g class="c"><path d="${kib}" fill="${SPOT.ochre}"/></g><path d="${kib}" class="k" stroke-width=".6"/></g>` +
    `<text x="${n(x)}" y="${n(y - 2.6)}" font-size="5.2" text-anchor="middle" style="font-family:'Caveat',cursive;fill:${PAPER}">${word}</text>` +
    `</g>`
  );
}
