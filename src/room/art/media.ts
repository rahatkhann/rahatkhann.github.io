/**
 * Right wall, part 2: the jersey (home kit, front + back), the pirate flag, and the media console
 * (turntable + record cubby, VCR, CRT TV). Same marks as the rest of the room (kit.ts).
 */
import { E, INK, L, PAPER, R, RR, SPOT, colorOf, fill, hatch, ink, lines, mix, n, obj, poly, solid } from './kit';
import { FLOOR_Y } from './base';
import type { RoomConfig } from '../../types';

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
    `<g class="jersey-shirt" style="transform-origin:1290px 500px"><g class="jersey-front">${inner('front')}</g><g class="jersey-back" display="none">${inner('back')}</g></g>`;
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
 * An original pirate flag: a black cloth with tattered, frayed fly and foot edges, tied by short
 * ropes to two nails. On it, an engraved skull in a burgundy bandana over crossed tools (a soldering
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
    // nails + short ropes to the top corners
    `<circle cx="1404" cy="368" r="2.2" fill="${INK}"/><circle cx="1542" cy="368" r="2.2" fill="${INK}"/>` +
    ink(`M1404 368Q1406 380 ${x0 + 1} ${top + 1}M1542 368Q1540 380 ${x1 - 1} ${top + 1}`, 1.1) +
    ink(`M1403 369q-2 5 -1 9M1543 369q2 5 1 9`, 0.6) +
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
    `<path class="hit" d="${R(x0 - 4, top - 4, x1 - x0 + 8, bot - top + 14)}" fill="#000" fill-opacity="0"/>`;
  return obj('flag', col, inkL);
}

/* ---------------- media console ---------------- */
const CTOP = 712; // console top board (the turntable, VCR and TV stand on it)

/** A long low console: an open cubby of LPs on the left, two doors on the right. */
export function console_(): string {
  const x0 = 1198, x1 = 1566;
  const top = R(x0, CTOP, x1 - x0, 10);
  const body = R(x0 + 8, CTOP + 10, x1 - x0 - 16, FLOOR_Y - CTOP - 4);
  const cubby = R(x0 + 18, CTOP + 20, 152, 94);
  const doors = R(1386, CTOP + 18, 78, 98) + R(1468, CTOP + 18, 78, 98);
  // LPs standing in the cubby
  let lpCol = '', lpInk = '';
  const tones = [SPOT.burgundy, PAPER, SPOT.ochre, INK, PAPER, SPOT.burgundyTint, SPOT.ochreTint, PAPER, SPOT.burgundy, INK];
  for (let i = 0, x = x0 + 26; x < x0 + 158; i++) {
    const w = 4 + jit(i, 11) * 3, h = 80 + jit(i, 12) * 10;
    lpCol += fill(R(x, CTOP + 114 - h, w, h), tones[i % tones.length]);
    lpInk += ink(R(x, CTOP + 114 - h, w, h), 0.6);
    x += w + 0.4;
  }
  const lean = `<g transform="rotate(-12 ${x0 + 166} ${CTOP + 114})">${'%'}</g>`;
  const lastLp = R(x0 + 152, CTOP + 30, 5, 84);
  const col =
    fill(top + body, SPOT.ochreTint) +
    lpCol +
    lean.replace('%', fill(lastLp, SPOT.ochre));
  const inkL =
    hatch(cubby, 'x45d') +
    lpInk +
    lean.replace('%', ink(lastLp, 0.6)) +
    hatch(R(x0 + 8, CTOP + 10, x1 - x0 - 16, 10), 'x45d', 'opacity=".6"') +
    hatch(doors, 'h45') +
    ink(body, 1.4) +
    ink(cubby, 1) +
    ink(doors, 1) +
    ink(R(1392, CTOP + 24, 66, 86) + R(1474, CTOP + 24, 66, 86), 0.5) +
    `<circle cx="1458" cy="${CTOP + 68}" r="2.4" fill="${INK}"/><circle cx="1474" cy="${CTOP + 68}" r="2.4" fill="${INK}"/>` +
    hatch(top, 'hh') +
    ink(top, 1.4) +
    hatch(R(x0 + 2, FLOOR_Y + 6, x1 - x0 - 4, 6), 'x45d');
  return obj('console', col, inkL, '', top + body);
}

/**
 * Turntable on the console. The record sits in a squashed circle (seen from above at a slant):
 * `.record` spins inside it; `.tonearm` rotates about its pivot (data-pivot) onto the record
 * (≈ +70° = playing).
 */
export function turntable(): string {
  const px0 = 1222, px1 = 1350, ty = 680, fy = 700; // plinth top face (back → front)
  const topFace = poly(px0 + 6, ty, px1 - 6, ty, px1, fy, px0, fy);
  const front = R(px0, fy, px1 - px0, 12);
  const rc = { x: 1278, y: 690, r: 42 };
  const k = 0.24; // squash
  let grooves = '';
  for (const rr of [38, 33, 28, 23]) grooves += `<circle r="${rr}" fill="none" stroke="${PAPER}" stroke-opacity=".28" stroke-width=".7"/>`;
  const record =
    `<g transform="translate(${rc.x} ${rc.y}) scale(1 ${k})"><g class="record">` +
    `<circle r="${rc.r}" fill="${INK}"/>${grooves}<circle r="13" fill="${SPOT.burgundy}"/><circle r="13" fill="none" stroke="${INK}" stroke-width="1"/>` +
    `<path d="M-6 -4h12M-4 3h8" stroke="${PAPER}" stroke-width="1.6"/><circle r="1.6" fill="${PAPER}"/>` +
    `<path d="M20 -30q8 4 12 12" stroke="${PAPER}" stroke-opacity=".5" stroke-width="1.4" fill="none"/>` + // a highlight that shows the spin
    `</g></g>`;
  const pivot = { x: 1332, y: 683 };
  const arm =
    `<g class="tonearm" data-pivot="${pivot.x} ${pivot.y}" style="transform-origin:${pivot.x}px ${pivot.y}px">` +
    ink(`M${pivot.x} ${pivot.y}L${pivot.x + 2} ${pivot.y + 15}`, 1.4) +
    `<path d="${R(pivot.x - 1, pivot.y + 14, 6, 4)}" fill="${PAPER}" stroke="${INK}" stroke-width=".8"/>` +
    `</g>`;
  const col = fill(topFace, SPOT.ochreTint) + fill(front, SPOT.ochreTint);
  const inkL =
    hatch(front, 'h45') +
    ink(topFace, 1.2) +
    ink(front, 1.3) +
    // platter rim under the record
    `<ellipse cx="${rc.x}" cy="${rc.y + 1.6}" rx="${rc.r + 2}" ry="${(rc.r + 2) * k}" fill="${SPOT.ochre}" stroke="${INK}" stroke-width=".9"/>` +
    record +
    `<circle cx="${pivot.x}" cy="${pivot.y}" r="4" fill="${PAPER}" stroke="${INK}" stroke-width="1"/>` +
    `<circle cx="${pivot.x + 6}" cy="${pivot.y - 2}" r="2" fill="${INK}"/>` + // counterweight
    arm +
    // speed knob + 33/45 buttons on the front
    `<circle cx="${px0 + 14}" cy="${fy + 6}" r="3.2" fill="${PAPER}" stroke="${INK}" stroke-width=".9"/>` +
    ink(R(px1 - 34, fy + 4, 9, 4) + R(px1 - 22, fy + 4, 9, 4), 0.7) +
    `<circle class="tt-led" cx="${px0 + 26}" cy="${fy + 6}" r="1.4" fill="${INK}"/>` +
    solid(R(px0 + 4, fy + 12, 10, 2) + R(px1 - 14, fy + 12, 10, 2)) +
    `<path class="hit" d="${R(px0 - 4, ty - 8, px1 - px0 + 8, 40)}" fill="#000" fill-opacity="0"/>`;
  // a sleeve leaning against the wall beside it
  const sleeve = `<g transform="rotate(-7 1356 ${CTOP})">${'%'}</g>`;
  const sl = R(1356, CTOP - 36, 34, 36);
  const sCol = sleeve.replace('%', fill(sl, SPOT.burgundy) + `<circle cx="1373" cy="${CTOP - 18}" r="9" fill="${SPOT.ochreLight}"/>`);
  const sInk = sleeve.replace('%', ink(sl, 1) + `<circle cx="1373" cy="${CTOP - 18}" r="9" fill="none" stroke="${INK}" stroke-width=".7"/>` + hatch(R(1356, CTOP - 36, 34, 6), 'h45d'));
  return obj('sleeve', sCol, sInk) + obj('turntable', col, inkL);
}

/** VCR (with a clock showing the real time, .vcr-clock) and the CRT TV on top of it. */
export function tvSet(now = new Date()): string {
  const vcr = R(1392, 686, 148, 26);
  const tv = RR(1404, 552, 126, 134, 9);
  const screen = RR(1416, 564, 90, 108, 14);
  const hh = String(now.getHours()).padStart(2, '0'), mm = String(now.getMinutes()).padStart(2, '0');
  const col = fill(tv, SPOT.ochreTint) + fill(vcr, SPOT.burgundy) + `<rect x="1498" y="693" width="24" height="9" fill="${PAPER}"/>`;
  let scan = '';
  for (let y = 568; y < 672; y += 3.2) scan += `M1416 ${n(y)}h90`;
  const knob = (ctl: string, y: number, tick: string) =>
    `<g data-ctl="${ctl}"><circle cx="1517" cy="${y}" r="5" fill="${PAPER}" stroke="${INK}" stroke-width="1"/><g class="knob-pointer" style="transform-origin:1517px ${y}px">${ink(tick, 0.8)}</g><circle class="hit" cx="1517" cy="${y}" r="9" fill="#000" fill-opacity="0"/></g>`;
  const inkL =
    // VCR
    hatch(vcr, 'x45') +
    ink(vcr, 1.3) +
    fill(R(1404, 696, 70, 4), INK) +
    ink(R(1404, 696, 70, 4), 0.7, `stroke="${PAPER}"`) +
    ink(R(1498, 693, 24, 9), 0.6) +
    `<text x="1510" y="700.2" font-size="6.4" text-anchor="middle" class="t-cap vcr-clock" style="fill:${SPOT.vermilion};letter-spacing:.04em">${hh}:${mm}</text>` +
    `<circle cx="1530" cy="697" r="1.8" fill="${PAPER}"/><circle cx="1484" cy="697" r="1.8" fill="${PAPER}"/>` +
    // TV: antennas, body, screen (the .tv-screen group is where channels are drawn)
    ink(`M1467 552L1436 486M1467 552L1500 480`, 1) +
    `<circle cx="1436" cy="486" r="1.6" fill="${INK}"/><circle cx="1500" cy="480" r="1.6" fill="${INK}"/>` +
    ink(`M1452 552q15 -14 30 0Z`, 1.1) +
    hatch(tv, 'hh', 'opacity=".55"') +
    ink(tv, 1.5) +
    solid(screen) +
    `<clipPath id="tv-clip"><path d="${screen}"/></clipPath><g clip-path="url(#tv-clip)" class="tv-screen" data-screen="1416 564 90 108"><path d="${screen}" fill="url(#stipd)" style="filter:invert(1)" opacity=".45"/>${ink(scan, 0.7, `stroke="${PAPER}" stroke-opacity=".16"`)}<rect class="tv-bar" x="1416" y="590" width="90" height="12" fill="${PAPER}" fill-opacity=".12"/>${ink(`M1424 574q20 -8 50 -4`, 1.2, `stroke="${PAPER}" stroke-opacity=".35"`)}</g>` +
    ink(screen, 1.2) +
    knob('tv-power', 584, 'M1517 581v3') +
    knob('tv-channel', 602, 'M1517 599l2 2') +
    lines(1511, 618, 12, 50, 3.4, 'h', 0.7);
  return obj('tv', col, inkL, '', tv + vcr);
}
