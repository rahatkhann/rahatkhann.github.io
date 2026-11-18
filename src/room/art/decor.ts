/**
 * New room pieces: a Raspberry Pi on the desk, a Bangladesh flag and a USC pennant on the wall.
 * Same kit as the rest of the room (ink outlines + hatching, flat riso spot colours, slight offset).
 * Each is drawn around its own small origin; layout.ts places it in the scene.
 */
import { E, INK, L, PAPER, R, SPOT, fill, hatch, ink, mix, n, obj, poly, solid } from './kit';

/** Toned so they sit in the two-colour print (not screen-bright). */
const PCB = mix('#2F7A4A', PAPER, 0.18);
const BD_GREEN = mix('#006A4E', PAPER, 0.16);
const BD_RED = mix('#F42A41', PAPER, 0.2);
const CARDINAL = mix('#990000', PAPER, 0.12);
const GOLD = mix('#FFCC00', SPOT.ochre, 0.55);

/** A thin rod with two knobs, hung by a cord from a nail above its middle. */
function rod(x0: number, x1: number, y: number): string {
  const cx = (x0 + x1) / 2;
  return (
    ink(L(x0 + 10, y, cx, y - 14, x1 - 10, y), 0.6) +
    `<circle cx="${n(cx)}" cy="${n(y - 14)}" r="1.8" fill="${INK}"/>` +
    `<rect x="${x0}" y="${y - 1.6}" width="${x1 - x0}" height="3.2" fill="${SPOT.ochreTint}" stroke="${INK}" stroke-width="0.9"/>` +
    `<circle cx="${x0}" cy="${y}" r="3" fill="${SPOT.ochre}" stroke="${INK}" stroke-width="0.9"/>` +
    `<circle cx="${x1}" cy="${y}" r="3" fill="${SPOT.ochre}" stroke="${INK}" stroke-width="0.9"/>`
  );
}

/**
 * Raspberry Pi: a small green board propped on a stand, 2×20 GPIO header along the top, the SoC,
 * RAM, USB/Ethernet blocks on the right, four mounting holes, and the green activity LED (`.led`).
 * `.rpi-tag` is the little "rpi online" tag shown when it's clicked.
 */
export function rpi(): string {
  const x = 104, y = 592, w = 52, h = 32;
  const board = R(x, y, w, h);
  let gpio = '';
  for (let i = 0; i < 12; i++) gpio += `M${n(x + 6 + i * 3.4)} ${y + 3.2}h1.4M${n(x + 6 + i * 3.4)} ${y + 6}h1.4`;
  const col =
    fill(board, PCB) +
    fill(R(x + w - 9, y + 5, 11, 9) + R(x + w - 9, y + 17, 11, 10), PAPER) + // USB + Ethernet
    fill(R(x + 17, y + 13, 12, 12), mix(INK, PAPER, 0.25)) + // SoC
    fill(R(x + 32, y + 15, 7, 8), mix(INK, PAPER, 0.35)); // RAM
  const inkL =
    hatch(board, 'h45', 'opacity=".35"') +
    ink(board, 1.1) +
    fill(R(x + 4, y + 1.6, 42, 6), INK) + // the header block
    ink(gpio, 0.9, `stroke="${SPOT.ochreLight}"`) +
    ink(R(x + 17, y + 13, 12, 12), 0.8) +
    ink(`M${x + 19} ${y + 15}h8v8h-8z`, 0.4, `stroke="${PAPER}" stroke-opacity=".5"`) +
    ink(R(x + 32, y + 15, 7, 8), 0.7) +
    hatch(R(x + w - 9, y + 5, 11, 9) + R(x + w - 9, y + 17, 11, 10), 'hh') +
    ink(R(x + w - 9, y + 5, 11, 9) + R(x + w - 9, y + 17, 11, 10), 0.8) +
    [E(x + 3.5, y + 3.5, 1.4, 1.4), E(x + w - 3.5, y + 3.5, 1.4, 1.4), E(x + 3.5, y + h - 3.5, 1.4, 1.4), E(x + w - 13, y + h - 3.5, 1.4, 1.4)]
      .map((d) => `<path d="${d}" fill="${PAPER}" stroke="${INK}" stroke-width=".6"/>`)
      .join('') +
    // tiny SMD parts + traces
    solid(R(x + 9, y + 12, 3, 2) + R(x + 9, y + 17, 3, 2) + R(x + 42, y + 27, 2, 3)) +
    ink(`M${x + 12} ${y + 13}h4M${x + 12} ${y + 18}h4M${x + 29} ${y + 19}h3`, 0.4, `stroke="${PAPER}" stroke-opacity=".6"`) +
    // the activity LED (green) + its power neighbour
    `<circle class="led" cx="${x + 6}" cy="${y + h - 6}" r="1.9" fill="#7CCB6B"/>` +
    `<circle cx="${x + 11}" cy="${y + h - 6}" r="1.6" fill="${SPOT.vermilion}" opacity=".85"/>` +
    // the stand + its shadow on the desk
    ink(L(x + 8, y + h, x + 4, 638) + L(x + w - 8, y + h, x + w - 4, 638), 0.9) +
    hatch(R(x - 2, 636, w + 4, 4), 'x45d') +
    // "rpi online" (shown on click)
    `<g class="rpi-tag" opacity="0"><rect x="${x + 2}" y="${y - 17}" width="48" height="11" fill="${PAPER}" stroke="${INK}" stroke-width=".6"/>` +
    `<text x="${x + 26}" y="${y - 9.2}" font-size="6.6" text-anchor="middle" style="font-family:var(--font-sans);font-weight:600;letter-spacing:.06em;fill:${INK}">rpi online</text></g>` +
    `<rect class="hit" x="${x - 6}" y="${y - 8}" width="${w + 12}" height="${h + 20}" fill="#000" fill-opacity="0"/>`;
  return obj('rpi', col, inkL);
}

/**
 * Bangladesh flag on a small rod: green field, red disc set towards the hoist (centre at 9/20 of
 * the length, radius 1/5 of it), 10:6. Engraved: the field hatched, the disc stippled.
 */
export function bdFlag(): string {
  const x = 10, y = 20, L0 = 100, H0 = 60;
  const field = R(x, y, L0, H0);
  const cx = x + L0 * 0.45, cy = y + H0 / 2, r = L0 / 5;
  const disc = E(cx, cy, r, r);
  // a soft fold or two (white-line engraving)
  const folds = ink(`M${x + 28} ${y + 4}q-3 26 1 52M${x + 74} ${y + 3}q4 28 -1 54`, 0.6, `stroke="${PAPER}" stroke-opacity=".35"`);
  const col = fill(field, BD_GREEN) + fill(disc, BD_RED);
  const inkL =
    rod(x - 6, x + L0 + 6, y - 4) +
    // three rings tying the cloth to the rod
    [x + 6, x + L0 / 2, x + L0 - 6].map((rx) => ink(`M${rx - 2} ${y + 1}a2.2 3.4 0 1 1 4 0`, 0.7)).join('') +
    hatch(field, 'h45', 'opacity=".55"') +
    hatch(disc, 'stip') +
    hatch(E(cx + 4, cy + 4, r - 4, r - 4), 'h135', 'opacity=".35"') +
    folds +
    ink(disc, 0.9) +
    ink(field, 1.1) +
    `<path class="hit" d="${R(x - 8, y - 22, L0 + 16, H0 + 24)}" fill="#000" fill-opacity="0"/>`;
  return obj('bdflag', col, inkL);
}

/** A felt USC pennant in cardinal and gold, pinned at the hoist, plain serif letters. */
export function pennant(): string {
  const strip = R(8, 10, 14, 48);
  const tri = poly(22, 10, 138, 34, 22, 58);
  const tilt = (s: string) => `<g transform="rotate(-6 14 12)">${s}</g>`;
  const col = tilt(fill(strip, GOLD) + fill(tri, CARDINAL));
  const inkL =
    // tack + two short ties
    `<circle cx="10" cy="5" r="2.4" fill="${SPOT.ochre}" stroke="${INK}" stroke-width=".8"/>` +
    tilt(
      ink(`M10 6L10 12M10 6L14 12`, 0.6) +
        hatch(tri, 'stip', 'opacity=".55"') + // felt
        hatch(poly(22, 46, 138, 34, 22, 58), 'h45d', 'opacity=".35"') + // the lower half in shade
        hatch(strip, 'hh', 'opacity=".5"') +
        ink(strip, 1) +
        ink(tri, 1.1) +
        // a stitched line along the edges
        ink(poly(26, 14, 126, 34, 26, 54), 0.5, 'stroke-dasharray="2 2" opacity=".55"') +
        `<text x="64" y="41" font-size="21" text-anchor="middle" class="t-serif" style="fill:${GOLD};letter-spacing:.06em">USC</text>` +
        `<path class="hit" d="${R(4, 4, 138, 58)}" fill="#000" fill-opacity="0"/>`,
    );
  return obj('pennant', col, inkL);
}

/**
 * A canvas backpack on the floor, leaning against the wall: burgundy body, ochre front pocket with a
 * zipper pull, leather straps + buckles, a carry loop, a plain "RK" patch and a little LED pin.
 * Drawn around its own origin (bottom-centre at 0, 0). Two states: `.pack-closed` (the flap down)
 * and `.pack-open` (hidden until clicked: the flap thrown back, a notebook and a calculator peeking
 * out of `.pack-items`).
 */
export function backpack(): string {
  const LEATHER = mix(SPOT.ochre, INK, 0.42);
  const FLAP = mix(SPOT.burgundy, INK, 0.14);
  const body = `M-37 0L-40 -68Q-40 -94 -14 -98H14Q40 -94 40 -68L37 0Z`;
  const pocket = `M-27 -45H27V-14Q27 -5 18 -5H-18Q-27 -5 -27 -14Z`;
  const flap = `M-34 -86Q-34 -99 -13 -100H13Q34 -99 34 -86L32 -58Q0 -51 -32 -58Z`;
  const flapUp = `M-33 -97Q-30 -122 0 -126Q30 -122 33 -97Z`;
  const strap = (x: number, y0: number, y1: number) => R(x - 3, y0, 6, y1 - y0);
  const buckle = (x: number, y: number) => `<rect x="${x - 4.5}" y="${y - 3.5}" width="9" height="7" rx="1" fill="${SPOT.ochreLight}" stroke="${INK}" stroke-width=".9"/><path d="M${x} ${y - 3.5}v7" class="k" stroke-width=".7"/>`;
  // the shoulder strap curling round the side, behind the bag
  const shoulder = `M-36 -86Q-52 -52 -41 -6`;
  const ledPin = (x: number, y: number) =>
    `<circle cx="${x}" cy="${y}" r="5.6" fill="${PAPER}" stroke="${INK}" stroke-width=".9"/>` +
    `<path d="M${x - 2.4} ${y - 2.2}L${x + 1.6} ${y}L${x - 2.4} ${y + 2.2}Z" fill="${SPOT.vermilion}" stroke="${INK}" stroke-width=".5"/>` +
    ink(`M${x + 1.8} ${y - 2.4}v4.8M${x - 4} ${y}h1.6M${x + 1.8} ${y}h2.2M${x} ${y - 3.4}l1.4 -1.8M${x + 1.6} ${y - 3}l1.4 -1.8`, 0.55);
  const rkPatch = (x: number, y: number) =>
    `<rect x="${x - 9}" y="${y - 6.5}" width="18" height="13" rx="2" fill="${PAPER}" stroke="${INK}" stroke-width=".9"/>` +
    `<rect x="${x - 7.4}" y="${y - 4.9}" width="14.8" height="9.8" rx="1.2" fill="none" stroke="${SPOT.burgundy}" stroke-width=".5" stroke-dasharray="1.2 1"/>` +
    `<text x="${x}" y="${y + 3.2}" font-size="9" text-anchor="middle" class="t-serif" style="fill:${SPOT.burgundy}">RK</text>`;
  const zipper = ink(`M-25 -41H25`, 0.8) + ink(`M-24 -41h48`, 1.8, `stroke-dasharray=".8 1.4" stroke-opacity=".7"`);
  const pull = `<g class="pack-pull">${ink(`M-19 -41v4`, 0.8)}<path d="M-21 -37h4l-.6 8h-2.8Z" fill="${SPOT.ochreLight}" stroke="${INK}" stroke-width=".8"/></g>`;

  // ---- what peeks out when it's open: a notebook (ruled, burgundy spine) and a calculator
  let rules = '';
  for (let i = 0; i < 5; i++) rules += `M-21 ${-117 + i * 5}h17`;
  let keys = '';
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) keys += R(9 + c * 5, -105 + r * 4.6, 3.4, 2.8);
  const items =
    `<g class="pack-items">` +
    `<g transform="rotate(-9 -12 -100)">${fill(R(-24, -124, 22, 30), PAPER)}${fill(R(-24, -124, 4, 30), SPOT.burgundy)}${ink(rules, 0.45)}${ink(R(-24, -124, 22, 30), 1)}</g>` +
    `<g transform="rotate(7 16 -100)">${fill(R(6, -120, 20, 28), mix(INK, PAPER, 0.55))}${fill(R(9, -116, 14, 6), SPOT.ochreLight)}${ink(R(9, -116, 14, 6), 0.6)}<text x="22" y="-111.4" font-size="4.4" text-anchor="end" style="font-family:ui-monospace,monospace;fill:${INK}">3.14</text>${fill(keys, PAPER)}${ink(R(6, -120, 20, 28), 1)}</g>` +
    `</g>`;

  const col =
    fill(body, SPOT.burgundy) +
    fill(pocket, SPOT.ochre) +
    `<g class="pack-closed">${fill(flap, FLAP)}</g>` +
    `<g class="pack-open" display="none">${fill(flapUp, FLAP)}</g>`;
  const inkL =
    hatch(E(0, 1.5, 44, 4.5), 'x45d') + // contact shadow
    `<path d="${shoulder}" class="k" stroke-width="9"/><path d="${shoulder}" fill="none" stroke="${LEATHER}" stroke-width="6.4" stroke-linecap="round"/>` +
    // open: the flap thrown back + the dark opening + what's inside (behind the bag's front)
    `<g class="pack-open" display="none">${hatch(flapUp, 'h45')}${ink(flapUp, 1.2)}${fill(strap(-14, -124, -100) + strap(14, -124, -100), LEATHER)}${ink(strap(-14, -124, -100) + strap(14, -124, -100), 0.8)}${solid(E(0, -96, 33, 5))}${items}</g>` +
    // the bag itself (its silhouette is knocked out in paper by obj())
    hatch(body, 'stip', 'opacity=".55"') +
    hatch(`M24 -96Q40 -94 40 -68L37 0H26Z`, 'h45d', 'opacity=".7"') + // shade on the right
    ink(body, 1.4) +
    ink(`M-36 -6Q0 -1 36 -6`, 0.6, 'stroke-dasharray="2 1.6"') + // stitched base seam
    hatch(pocket, 'h45', 'opacity=".4"') +
    ink(pocket, 1.2) +
    ink(`M-24 -36Q0 -33 24 -36`, 0.5, 'stroke-dasharray="1.6 1.4"') +
    zipper +
    pull +
    rkPatch(12, -22) +
    // buckle tabs on the pocket (the straps fasten here)
    fill(strap(-14, -52, -40) + strap(14, -52, -40), LEATHER) +
    ink(strap(-14, -52, -40) + strap(14, -52, -40), 0.8) +
    buckle(-14, -46) +
    buckle(14, -46) +
    // closed: the flap, its straps and the LED pin
    `<g class="pack-closed">${hatch(flap, 'h45', 'opacity=".5"')}${ink(flap, 1.3)}${ink(`M-30 -85Q-30 -95 -12 -96H12Q30 -95 30 -85L28 -61`, 0.5, 'stroke-dasharray="1.6 1.4"')}${fill(strap(-14, -101, -52) + strap(14, -101, -52), LEATHER)}${hatch(strap(-14, -101, -52) + strap(14, -101, -52), 'hh', 'opacity=".5"')}${ink(strap(-14, -101, -52) + strap(14, -101, -52), 0.8)}${ledPin(-25, -76)}</g>` +
    // the carry loop on top
    `<path d="M-7 -99Q0 -111 7 -99" class="k" stroke-width="5"/><path d="M-7 -99Q0 -111 7 -99" fill="none" stroke="${LEATHER}" stroke-width="3" stroke-linecap="round"/>` +
    `<path class="hit" d="${R(-44, -114, 88, 116)}" fill="#000" fill-opacity="0"/>`;
  return obj('backpack', col, inkL, '', body);
}
