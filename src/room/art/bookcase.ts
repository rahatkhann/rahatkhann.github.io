/**
 * The bookcase: the same four shelves as the shelf view, top to bottom (site.json order),
 * each holding small versions of the real items (formats, spine colours, titles) plus a few fillers.
 */
import { E, INK, L, PAPER, R, SPOT, fill, hatch, ink, mix, muted, n, obj, poly, solid, type Pattern } from './kit';
import { spineTitle } from '../../tape/titleFit';
import type { AlbumPhoto, Item, ShelfConfig } from '../../types';
import { layout } from '../layout';

export const BC = {
  x: layout.bookcase.x, // outer left
  w: layout.bookcase.w,
  top: 160, // cornice top
  inX: layout.bookcase.x + 20, // interior
  inW: layout.bookcase.w - 40,
  inTop: 186,
  inBottom: 806,
  board: 14,
  maxItemH: 128,
};

/** Interior box of compartment i (0 = top). */
export function compartment(i: number, count = 4) {
  const total = BC.inBottom - BC.inTop - BC.board * (count - 1);
  const h = total / count;
  const top = BC.inTop + i * (h + BC.board);
  return { x: BC.inX, y: top, w: BC.inW, h, floor: top + h };
}

const isLight = (it: Item) => it.spineColor === 'cream' || it.spineColor === 'ochre';

/** One item standing on the shelf floor at x. Returns its width. */
function mini(it: Item, x: number, floor: number): { svg: string; w: number; col: string } {
  const H = BC.maxItemH * it.geom.heightF;
  const D = Math.max(8, H / it.geom.spineRatio);
  const y = floor - H;
  const body = R(x, y, D, H);
  const cx = x + D / 2;
  const fg = isLight(it) ? INK : it.object === 'vhs' ? PAPER : SPOT.ochre;
  let col = fill(body, muted(it.spineHex));
  let inkL = '';
  // vertical title, fitted like the real spines (fs in spine widths)
  const title = (avail: number, maxFs: number, cy: number, colr = fg) => {
    const t = spineTitle(it.spineTitle || it.title, avail, maxFs);
    return `<text class="t-serif" font-size="${n(t.fs * D)}" fill="${colr}" text-anchor="middle" dominant-baseline="central" transform="translate(${n(cx)} ${n(cy)}) rotate(90)">${t.text}</text>`;
  };
  switch (it.object) {
    case 'vhs': {
      col += fill(R(x + D * 0.12, y + D * 0.15, D * 0.76, H * 0.17), SPOT.ochreLight) + fill(E(cx, y + H * 0.13, D * 0.22, D * 0.22), muted(it.accentHex));
      inkL += ink(R(x + D * 0.12, y + D * 0.15, D * 0.76, H * 0.17), 0.5) + title(H / D * 0.5, 0.78, y + H * 0.52) + ink(R(x + D * 0.2, floor - H * 0.09, D * 0.6, H * 0.055), 0.6, `stroke="${fg}"`);
      break;
    }
    case 'hardcover': {
      const band = (yy: number) => `M${n(x + 0.5)} ${n(yy)}h${n(D - 1)}M${n(x + 0.5)} ${n(yy + 2.2)}h${n(D - 1)}`;
      inkL += ink(band(y + H * 0.07) + band(floor - H * 0.13), 0.7, `stroke="${fg}"`) + title(H / D * 0.55, 0.62, y + H * 0.45) + ink(R(cx - D * 0.24, floor - H * 0.085, D * 0.48, H * 0.05), 0.55, `stroke="${fg}"`);
      break;
    }
    case 'journal': {
      col += fill(R(x + D * 0.16, y + H * 0.08, D * 0.68, H * 0.52), PAPER);
      inkL += ink(R(x + D * 0.16, y + H * 0.08, D * 0.68, H * 0.52), 0.6) + title(H / D * 0.44, 0.5, y + H * 0.34, INK) + solid(R(x, y + H * 0.79, D, H * 0.035));
      break;
    }
    case 'folio': {
      inkL += title(H / D * 0.62, 0.62, y + H * 0.42, INK);
      break;
    }
    case 'postcard': {
      col += fill(R(x, y, D, H * 0.2), muted(SPOT.burgundyTint)) + fill(R(x + D * 0.16, y + H * 0.3, D * 0.68, H * 0.5), PAPER);
      inkL += ink(L(x, y + H * 0.2, x + D, y + H * 0.2), 0.9) + ink(R(x + D * 0.16, y + H * 0.3, D * 0.68, H * 0.5), 0.6) + title(H / D * 0.42, 0.4, y + H * 0.55, INK);
      break;
    }
  }
  // roundness: a hatched strip on the shaded side, then the outline
  const shade = it.object === 'vhs' || it.object === 'postcard' ? 'h45' : 'h45d';
  inkL = hatch(R(x + D * 0.76, y, D * 0.24, H), shade, 'opacity=".75"') + inkL + ink(body, 1.1);
  const g = (inner: string) => `<g data-book="${it.id}" style="transform-origin:${n(cx)}px ${n(floor)}px">${inner}</g>`;
  // a per-book hit area (click a book → its shelf with it selected)
  inkL += `<rect class="hit hit-book" x="${n(x)}" y="${n(y)}" width="${n(D)}" height="${n(H)}" fill="#000" fill-opacity="0"/>`;
  return { svg: g(inkL), col: g(col), w: D };
}

/** A small stack of books lying flat. */
function stack(x: number, floor: number, books: [number, number, string][]): { col: string; ink: string } {
  let col = '', inkL = '', y = floor;
  for (const [w, h, c] of books) {
    const bx = x + (books[0][0] - w) / 2;
    y -= h;
    col += fill(R(bx, y, w, h), muted(c));
    inkL += hatch(R(bx, y + h * 0.6, w, h * 0.4), 'hh') + ink(R(bx, y, w, h), 1) + ink(`M${n(bx + 4)} ${n(y + 1)}v${n(h - 2)}M${n(bx + w - 4)} ${n(y + 1)}v${n(h - 2)}`, 0.5);
  }
  return { col, ink: inkL };
}

/* ---------------- fillers ---------------- */
/** A piece of a shelf arrangement. `own` = it is its own interactive object (frame, photo frames, …). */
type Piece = { col: string; ink: string; w: number; own?: string; /** a paper knockout under an own object (its colour layer multiplies) */ under?: string };

function framedPrint(x: number, floor: number): Piece {
  const f = R(x, floor - 70, 54, 64);
  const m = R(x + 7, floor - 63, 40, 50);
  const col = fill(f, SPOT.ochreTint) + fill(m, PAPER) + fill(`M${x + 12} ${floor - 22}l10 -16 8 9 6 -6 9 13Z`, SPOT.burgundyTint);
  const inkL =
    hatch(f, 'h45') +
    ink(f, 1.1) +
    fill(m, PAPER) +
    ink(m, 0.8) +
    ink(`M${x + 12} ${floor - 22}l10 -16 8 9 6 -6 9 13Z`, 0.7) +
    hatch(`M${x + 22} ${floor - 38}l8 9 6 -6 9 13H${x + 22}Z`, 'h45d') +
    `<circle cx="${x + 36}" cy="${floor - 50}" r="4" fill="none" stroke="${INK}" stroke-width=".7"/>` +
    ink(L(x + 27, floor - 6, x + 40, floor), 1);
  return { col, ink: inkL, w: 54, own: 'frame' };
}
function succulent(x: number, floor: number): Piece {
  const pot = poly(x, floor - 22, x + 26, floor - 22, x + 22, floor, x + 4, floor);
  let leaves = '';
  for (const [a, l] of [[-60, 14], [-30, 18], [0, 20], [30, 18], [60, 14], [-15, 12], [15, 12]]) {
    const r = (a * Math.PI) / 180, bx = x + 13, by = floor - 22;
    const tx = bx + Math.sin(r) * l, ty = by - Math.cos(r) * l;
    leaves += `M${n(bx)} ${n(by)}Q${n(bx + Math.sin(r - 0.5) * l * 0.6)} ${n(by - Math.cos(r - 0.5) * l * 0.6)} ${n(tx)} ${n(ty)}Q${n(bx + Math.sin(r + 0.5) * l * 0.6)} ${n(by - Math.cos(r + 0.5) * l * 0.6)} ${n(bx)} ${n(by)}`;
  }
  return { col: fill(pot, SPOT.ochre), ink: hatch(pot, 'h45') + ink(pot, 1) + hatch(leaves, 'stip') + ink(leaves, 0.8), w: 26 };
}
/* ---------------- family photo frames ---------------- */
/** The duotone prints for the frames (room.json → album, generated at build time), set by `bookcase()`. */
let PRINTS: { id: string; print: string; alt: string }[] = [];
/** Where the kitten may sit on a shelf (an empty nook beside a frame): id → centre x + shelf floor y. */
export const NOOKS: Record<string, { x: number; floor: number }> = {};

const PHOTO_W = 52, PHOTO_H = 39; // the opening: 4:3, like the photos
type FrameStyle = { border: number; mat: number; tilt: number; frame: string; matCol?: string; hatchFrame: Pattern; line: number };
/** One thin brass frame, one dark wood frame, one cream frame with a burgundy mat. */
const FRAME_STYLES: FrameStyle[] = [
  { border: 4, mat: 0, tilt: -2.5, frame: mix(SPOT.ochre, PAPER, 0.3), hatchFrame: 'h45', line: 0.9 },
  { border: 7, mat: 0, tilt: 2.2, frame: mix('#4A2E1C', PAPER, 0.12), hatchFrame: 'h45d', line: 1.1 },
  { border: 5, mat: 5, tilt: -1.8, frame: mix(SPOT.ochreLight, PAPER, 0.35), matCol: SPOT.burgundy, hatchFrame: 'hv', line: 1 },
];
/**
 * A small standing photo frame on an easel back: the photo (a duotone print) in its opening, the frame
 * a little different each time, tilted a few degrees on its foot. `i` = album index (0..2).
 */
function photoFrame(i: number): Step {
  return (x, floor) => {
    const st = FRAME_STYLES[i % FRAME_STYLES.length];
    const inset = st.border + st.mat;
    const fw = PHOTO_W + inset * 2, fh = PHOTO_H + inset * 2;
    const lift = 6; // stands on its easel, a little above the shelf
    const fx = x, fy = floor - lift - fh, cx = fx + fw / 2, by = floor - lift;
    const id = `photo-${i + 1}`;
    const pr = PRINTS[i];
    const outer = R(fx, fy, fw, fh);
    const matR = R(fx + st.border, fy + st.border, fw - st.border * 2, fh - st.border * 2);
    const photo = R(fx + inset, fy + inset, PHOTO_W, PHOTO_H);
    const t = `transform="rotate(${st.tilt} ${n(cx)} ${n(by)})"`;
    // the easel strut: only the bit that shows, from under the frame's bottom edge down to the shelf
    // (the rest is behind the frame), angled back and off to one side
    const sx = cx + (st.tilt < 0 ? -1 : 1) * fw * 0.18;
    const kick = st.tilt < 0 ? -7 : 7;
    const strut = `M${n(sx - 1.6)} ${n(by - 0.5)}L${n(sx + kick - 1.6)} ${floor}h3.2L${n(sx + 1.6)} ${n(by - 0.5)}Z`;
    const col =
      fill(strut, mix(SPOT.ochreTint, INK, 0.25)) +
      `<g ${t}>` +
      fill(outer, st.frame) +
      (st.matCol ? fill(matR, st.matCol) : '') +
      (pr ? `<image class="photo-print" href="${pr.print}" x="${n(fx + inset)}" y="${n(fy + inset)}" width="${PHOTO_W}" height="${PHOTO_H}" preserveAspectRatio="xMidYMid slice"/>` : fill(photo, SPOT.ochreTint)) +
      `</g>`;
    const inkL =
      ink(strut, 0.7) +
      hatch(R(fx + 2, floor - 2.5, fw - 4, 2.5), 'h45d', 'opacity=".6"') + // contact shadow
      `<g ${t}>` +
      // hatching on the frame (and mat) only: the rings, never the photo
      hatch(outer + (st.mat ? matR : photo), st.hatchFrame, 'fill-rule="evenodd" opacity=".55"') +
      (st.mat ? hatch(matR + photo, 'h45', 'fill-rule="evenodd" opacity=".35"') : '') +
      ink(outer, 1.2) +
      (st.mat ? ink(matR, 0.6) : '') +
      (st.border >= 6 ? ink(R(fx + 2.2, fy + 2.2, fw - 4.4, fh - 4.4), 0.45) : '') + // the wood frame's bevel line
      ink(photo, st.line) +
      // a glint on the glass (inline style: the .k class would otherwise ink it dark)
      `<path d="M${n(fx + inset + 4)} ${n(fy + inset + 11)}l8 -8M${n(fx + inset + 8)} ${n(fy + inset + 12)}l5 -5" fill="none" stroke-linecap="round" stroke-width=".7" style="stroke:${PAPER};stroke-opacity:.55"/>` +
      `</g>`;
    // knockout under the (tilted) frame: the colour layer multiplies, so without it the bookcase's
    // back-panel hatching would print through the photo
    const a = (st.tilt * Math.PI) / 180;
    const rotP = (px: number, py: number) => {
      const dx = px - cx, dy = py - by;
      return `${n(cx + dx * Math.cos(a) - dy * Math.sin(a))} ${n(by + dx * Math.sin(a) + dy * Math.cos(a))}`;
    };
    const under = `M${rotP(fx, fy)}L${rotP(fx + fw, fy)}L${rotP(fx + fw, fy + fh)}L${rotP(fx, fy + fh)}Z`;
    return { col, ink: inkL, w: fw + 4, own: id, under };
  };
}
/** An empty nook (the kitten's seat beside a frame): draws nothing, remembers where it is. */
function nook(id: string, w = 66): Step { // the kitten is ≤ 64 wide at the bookcase depth
  return (x, floor) => {
    if (x || floor) NOOKS[id] = { x: x + w / 2, floor }; // (the (0, 0) call only measures)
    return { col: '', ink: '', w };
  };
}

function camcorder(x: number, floor: number): Piece {
  const body = R(x, floor - 34, 54, 34);
  const lens = R(x + 54, floor - 28, 16, 20);
  const col = fill(body, SPOT.burgundy) + fill(lens, PAPER);
  const inkL =
    hatch(R(x, floor - 12, 54, 12), 'h45d') +
    ink(body, 1.1) +
    hatch(lens, 'hh') +
    ink(lens, 1) +
    ink(E(x + 70, floor - 18, 3, 10), 1) +
    ink(`M${x + 8} ${floor - 34}q20 -16 40 0`, 1.2) + // handle
    ink(R(x + 6, floor - 28, 14, 10), 0.8) +
    `<circle cx="${x + 44}" cy="${floor - 26}" r="2" fill="${SPOT.vermilion}"/>`;
  return { col, ink: inkL, w: 74 };
}
/** A small tabletop radio: speaker grille, tuning dial, two knobs, a carry handle. */
function radio(x: number, floor: number): Piece {
  const w = 66, h = 44, y = floor - h;
  const body = R(x, y, w, h);
  const dial = R(x + 34, y + 9, 26, 12);
  const col = fill(body, SPOT.burgundy) + fill(dial, SPOT.ochreLight) + fill(E(x + 18, y + 22, 12, 12), SPOT.ochreTint);
  let grille = '';
  for (let i = -9; i <= 9; i += 3) grille += `M${x + 18 + i} ${n(y + 22 - Math.sqrt(144 - i * i) * 0.9)}V${n(y + 22 + Math.sqrt(144 - i * i) * 0.9)}`;
  let ticks = '';
  for (let i = 0; i < 8; i++) ticks += `M${x + 37 + i * 3} ${y + 18}v-${i % 2 ? 2 : 4}`;
  const inkL =
    ink(`M${x + 12} ${y}q0 -12 21 -12t21 12`, 1.3) + // handle
    hatch(R(x, y + h - 9, w, 9), 'h45d') +
    ink(body, 1.2) +
    ink(E(x + 18, y + 22, 12, 12), 0.9) +
    ink(grille, 0.6) +
    ink(dial, 0.8) +
    ink(ticks, 0.5) +
    ink(`M${x + 47} ${y + 10}v10`, 0.9, `stroke="${SPOT.vermilion}"`) +
    `<circle cx="${x + 40}" cy="${y + 32}" r="4" fill="${PAPER}" stroke="${INK}" stroke-width=".9"/><circle cx="${x + 54}" cy="${y + 32}" r="4" fill="${PAPER}" stroke="${INK}" stroke-width=".9"/>` +
    ink(`M${x + 40} ${y + 29}v3M${x + 54} ${y + 29}l2 2`, 0.7) +
    solid(R(x + 4, floor - 2, 8, 2) + R(x + w - 12, floor - 2, 8, 2));
  return { col, ink: inkL, w, own: 'radio' };
}

/* ---------------- spines ---------------- */
const CLOTH = ['#1F2E4A', '#6E1A2D', '#EADFC8', '#1E1A18', '#B8862E', '#1F5A3E'];
function rng(seed: number) {
  let t = seed * 2654435761;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
/** `count` untitled cloth spines, varied heights/thicknesses/colours, a few with paper labels. */
function spines(x: number, floor: number, count: number, seed: number): Piece {
  const r = rng(seed);
  let col = '', inkL = '', cx = x;
  for (let i = 0; i < count; i++) {
    const h = 92 + r() * 32, d = 11 + r() * 8, c = CLOTH[Math.floor(r() * CLOTH.length)];
    const y = floor - h;
    col += fill(R(cx, y, d, h), muted(c));
    const band = c === '#EADFC8' || c === '#B8862E' ? INK : '#C9A24E';
    let extra = ink(`M${n(cx + 1)} ${n(y + h * 0.1)}h${n(d - 2)}M${n(cx + 1)} ${n(floor - h * 0.12)}h${n(d - 2)}`, 0.6, `stroke="${band}"`);
    if (r() < 0.35) {
      col += fill(R(cx + d * 0.18, y + h * 0.22, d * 0.64, h * 0.2), PAPER);
      extra += ink(R(cx + d * 0.18, y + h * 0.22, d * 0.64, h * 0.2), 0.5);
    }
    inkL += hatch(R(cx + d * 0.7, y, d * 0.3, h), 'h45d', 'opacity=".7"') + extra + ink(R(cx, y, d, h), 1);
    cx += d + (r() < 0.2 ? 2 : 0.6);
  }
  return { col, ink: inkL, w: cx - x };
}
/** Unlabelled VHS cassettes standing on end (the vlog shelf). */
function tapes(x: number, floor: number, count: number): Piece {
  let col = '', inkL = '', cx = x;
  for (let i = 0; i < count; i++) {
    const h = 124, d = 21, y = floor - h;
    col += fill(R(cx, y, d, h), muted(i % 3 === 1 ? '#EADFC8' : '#1E1A18')) + fill(R(cx + 3, y + 30, d - 6, 50), PAPER);
    inkL += hatch(R(cx + d * 0.76, y, d * 0.24, h), 'h45', 'opacity=".75"') + ink(R(cx + 3, y + 30, d - 6, 50), 0.5) + ink(`M${cx + 6} ${y + 40}v30M${cx + 10} ${y + 44}v22`, 0.4) + ink(R(cx, y, d, h), 1.1);
    cx += d + 3;
  }
  return { col, ink: inkL, w: cx - x };
}
function leaning(x: number, floor: number, c: string): Piece {
  const h = 104, d = 15;
  const t = `transform="rotate(14 ${x} ${floor})"`;
  return {
    col: `<g ${t}>${fill(R(x, floor - h, d, h), muted(c))}</g>`,
    ink: `<g ${t}>${hatch(R(x + d * 0.7, floor - h, d * 0.3, h), 'h45d')}${ink(`M${x + 1} ${floor - h * 0.88}h${d - 2}M${x + 1} ${floor - h * 0.12}h${d - 2}`, 0.6, 'stroke="#C9A24E"')}${ink(R(x, floor - h, d, h), 1)}</g>` + hatch(R(x - 2, floor - 3, 30, 3), 'h45d'),
    w: 28,
  };
}
const asPiece = (p: { col: string; ink: string }, w: number): Piece => ({ ...p, w });
const books3 = (x: number, floor: number, seed: number) =>
  asPiece(stack(x, floor, seed % 2 ? [[70, 12, '#1F5A3E'], [64, 10, '#EADFC8'], [68, 13, '#6E1A2D']] : [[66, 13, '#1F2E4A'], [70, 11, '#B8862E']]), 70);
const lyingTapes = (x: number, floor: number) => asPiece(stack(x, floor, [[64, 11, '#1E1A18'], [62, 11, '#EADFC8'], [64, 11, '#1E1A18']]), 64);

/* ---------------- the bookcase ---------------- */
type Step = (x: number, floor: number) => Piece;
const sp = (count: number, seed: number): Step => (x, f) => spines(x, f, count, seed);
/**
 * Each shelf: the real items in the middle, then pieces going outwards on each side (first = next to
 * the items), then the rest of the row topped up with spines. Each shelf has its own arrangement so
 * the bookcase never looks stamped.
 */
/**
 * The family photo frames are spread over three shelves: the brass one where the multimeter stood
 * (PROJECTS), the wood one where the globe stood (EXPERIENCE) and the cream one on VLOGS. The two lower
 * ones each have an empty nook beside them where Happy may sit (NOOKS). Without photos: plain fillers.
 */
const arrange = (photos: boolean): Record<string, { left: Step[]; right: Step[] }> => ({
  me: { left: [sp(3, 11), framedPrint, sp(4, 13)], right: [succulent, sp(5, 12), (x, f) => leaning(x, f, '#1F2E4A'), (x, f) => books3(x, f, 1)] },
  // (a couple of spines first, so the frames stand clear of the centred label plates, which grow on phones)
  // the frames zigzag down the bookcase: ME (the portrait) left, PROJECTS right, EXPERIENCE left, VLOGS right
  project: photos
    ? { left: [sp(5, 21), (x, f) => books3(x, f, 0)], right: [sp(3, 24), photoFrame(0), (x, f) => leaning(x, f, '#1F5A3E'), sp(3, 23)] }
    : { left: [sp(5, 21), (x, f) => books3(x, f, 0)], right: [sp(6, 22), (x, f) => leaning(x, f, '#1F5A3E'), sp(3, 23)] },
  experience: { left: photos ? [sp(3, 34), photoFrame(1), nook('experience', 60)] : [sp(4, 31), (x, f) => books3(x, f, 1)], right: [sp(6, 32), (x, f) => leaning(x, f, '#6E1A2D'), sp(4, 33)] },
  vlog: photos
    ? { left: [(x, f) => tapes(x, f, 3), radio], right: [sp(2, 44), photoFrame(2), nook('vlog')] }
    : { left: [(x, f) => tapes(x, f, 3), lyingTapes], right: [camcorder, radio, sp(4, 41)] },
});
const GAP = 16;
const EDGE = 16; // keep clear of the inner sides

/** The widest run of spines (from `seed`) that fits in `room`, or null. */
function fitSpines(room: number, seed: number): ((x: number, f: number) => Piece) | null {
  let best = 0;
  for (let k = 1; k < 40; k++) {
    if (spines(0, 0, k, seed).w > room) break;
    best = k;
  }
  return best ? (x, f) => spines(x, f, best, seed) : null;
}

export function bookcase(shelves: ShelfConfig[], items: Item[], isOn: (id: string) => boolean = () => true, album: AlbumPhoto[] = []): string {
  const { x, w, top, inX, inW, inTop, inBottom } = BC;
  // the photo frames: only those with a generated print, and only while room.json has "photos" on
  PRINTS = isOn('photos') ? album.filter((p) => p.print && p.id).map((p) => ({ id: p.id!, print: p.print!, alt: p.alt })) : [];
  for (const k of Object.keys(NOOKS)) delete NOOKS[k];
  const ARRANGE = arrange(PRINTS.length > 0);
  const ownOn = (own: string) => (own.startsWith('photo-') ? PRINTS.some((p) => p.id === own) : isOn(own));
  const wood = SPOT.ochreTint;
  const cornice = R(x - 14, top, w + 28, 12) + R(x - 6, top + 12, w + 12, 14);
  const posts = R(x, top + 26, 20, inBottom - top - 26) + R(x + w - 20, top + 26, 20, inBottom - top - 26);
  const plinth = R(x - 6, inBottom, w + 12, 46);
  const back = R(inX, inTop, inW, inBottom - inTop);

  const col = fill(cornice + posts + plinth, wood) + fill(back, SPOT.ochreTint);
  // the back panel: a single light hatch + plank joints (calm, so the books pop)
  let inkL = hatch(back, 'h45', 'opacity=".45"');
  for (let px = inX + 70; px < inX + inW; px += 70) inkL += ink(L(px, inTop, px, inBottom), 0.5, 'stroke-opacity=".7"');

  const shelfGroups: string[] = [];
  shelves.forEach((s, i) => {
    const c = compartment(i, shelves.length);
    let sCol = '', sInk = '';
    // shadow of the board above + the inner sides
    sInk += hatch(R(c.x, c.y, c.w, 12), 'x45d') + hatch(R(c.x, c.y, 12, c.h), 'h45d') + hatch(R(c.x + c.w - 12, c.y, 12, c.h), 'h45d');
    const list = items.filter((it) => it.type === s.type);
    const minX = c.x + EDGE, maxX = c.x + c.w - EDGE, mid = c.x + c.w / 2;

    // the real items, centred
    const itemsW = list.reduce((sum, it, j) => sum + mini(it, 0, 0).w + (j < list.length - 1 ? (it.object === 'vhs' ? 4 : 1.5) : 0), 0);
    const k = itemsW > maxX - minX ? (maxX - minX) / itemsW : 1; // too many for one row: shrink them
    const itemsX = mid - (itemsW * k) / 2;
    let ix = 0, itemsCol = '', itemsInk = '';
    for (const it of list) {
      const m = mini(it, ix, c.floor);
      itemsCol += m.col;
      itemsInk += m.svg;
      ix += m.w + (it.object === 'vhs' ? 4 : 1.5);
    }
    const tf = k === 1 ? `translate(${n(itemsX)} 0)` : `translate(${n(itemsX)} ${n(c.floor)}) scale(${Math.round(k * 1000) / 1000}) translate(0 ${n(-c.floor)})`;
    sCol += `<g transform="${tf}"><g class="books">${itemsCol}</g></g>`;
    sInk += `<g transform="${tf}"><g class="books" data-x="${n(itemsX)}" data-w="${n(itemsW * k)}">${itemsInk}</g></g>`;

    // decor + spines outwards on both sides, then top up each side with spines
    let own = '';
    const place = (p: Piece) => {
      if (p.own) own += obj(p.own, p.col, p.ink, '', p.under ?? '');
      else {
        sCol += p.col;
        sInk += p.ink;
      }
    };
    const usable = (step: Step) => {
      const p = step(0, 0);
      return !p.own || ownOn(p.own);
    };
    const arr = k === 1 ? ARRANGE[s.type] ?? { left: [], right: [] } : { left: [], right: [] };
    let r = itemsX + itemsW * k + GAP;
    for (const step of [...arr.right.filter(usable), fitSpines(maxX - r, 90 + i)]) {
      if (!step) continue;
      const wdt = step(0, 0).w;
      if (r + wdt > maxX) {
        const top = fitSpines(maxX - r, 70 + i);
        if (top) place(top(r, c.floor));
        break;
      }
      place(step(r, c.floor));
      r += wdt + GAP;
    }
    let l = itemsX - GAP;
    for (const step of [...arr.left.filter(usable), fitSpines(l - minX, 80 + i)]) {
      if (!step) continue;
      const wdt = step(0, 0).w;
      if (l - wdt < minX) {
        const top = fitSpines(l - minX, 60 + i);
        if (top) place(top(l - top(0, 0).w, c.floor));
        break;
      }
      place(step(l - wdt, c.floor));
      l -= wdt + GAP;
    }
    // the board under this compartment (or the plinth), with its brass label plate
    const by = c.floor;
    if (i < shelves.length - 1) {
      sCol += fill(R(inX, by, inW, BC.board), wood);
      sInk += hatch(R(inX, by, inW, BC.board), 'hh', 'opacity=".6"') + ink(R(inX, by, inW, BC.board), 1.3);
    }
    sInk += plate(s.label.toUpperCase(), x + w / 2, by + 7);
    // the whole compartment (and its board) is the hit area
    const hit = `<rect class="hit hit-shelf" x="${c.x}" y="${n(c.y)}" width="${c.w}" height="${n(c.h + BC.board)}" fill="#000" fill-opacity="0"/>`;
    shelfGroups.push(
      `<g class="obj" data-obj="shelf-${s.type}" data-shelf="${s.type}"><g class="c">${sCol}</g><g class="i">${hit}${sInk}</g>${own ? `<g class="shelf-decor">${own}</g>` : '' /* decor objects: their own colour + ink layers */}</g>`,
    );
  });

  // frame: cornice, posts, plinth (drawn last so the posts overlap the shelf ends)
  const frameInk =
    hatch(cornice, 'h45') +
    ink(R(x - 14, top, w + 28, 12), 1.5) +
    ink(R(x - 6, top + 12, w + 12, 14), 1.3) +
    ink(L(x - 6, top + 20, x + w + 6, top + 20), 0.6) +
    hatch(R(x + 14, top + 26, 6, inBottom - top - 26) + R(x + w - 20, top + 26, 6, inBottom - top - 26), 'h45d') +
    ink(posts, 1.5) +
    hatch(plinth, 'h45') +
    ink(plinth, 1.5) +
    ink(L(x - 6, inBottom + 8, x + w + 6, inBottom + 8), 0.7) +
    ink(L(x - 6, inBottom + 38, x + w + 6, inBottom + 38), 0.7) +
    hatch(R(x - 6, inBottom + 46, w + 12, 7), 'x45d'); // contact shadow on the floor
  const frameObj = `<g class="bookcase-frame"><g class="c">${col}</g><g class="i">${inkL}${frameInk}</g></g>`;
  const ko = `<path class="ko" d="${R(x - 14, top, w + 28, inBottom + 46 - top)}" fill="${PAPER}"/>`;
  return `<g class="bookcase">${ko}${frameObj}${shelfGroups.join('')}</g>`;
}

/**
 * A brass label plate centred at (cx, cy) with ink caps (13 units ≈ 11.7px at 1440 wide). The room
 * scales `.plate` up on smaller screens (--plate-k) so the caps never drop under 11px.
 */
function plate(label: string, cx: number, cy: number): string {
  const pw = Math.round(label.length * 10.6 + 34), ph = 20;
  const px = cx - pw / 2, py = cy - ph / 2;
  const brass = mix(SPOT.ochre, PAPER, 0.38);
  return (
    `<g class="plate" style="transform-origin:${cx}px ${cy}px">` +
    hatch(R(px + 2, py + 2.5, pw, ph), 'h45d', 'opacity=".6"') +
    fill(R(px, py, pw, ph), brass) +
    ink(R(px, py, pw, ph), 1) +
    ink(R(px + 2.5, py + 2.5, pw - 5, ph - 5), 0.45) +
    `<circle cx="${n(px + 6)}" cy="${cy}" r="1.4" fill="${INK}"/><circle cx="${n(px + pw - 6)}" cy="${cy}" r="1.4" fill="${INK}"/>` +
    `<text x="${cx}" y="${n(cy + 4.6)}" class="t-cap" font-size="13" font-weight="700" text-anchor="middle">${label}</text>` +
    `</g>`
  );
}
