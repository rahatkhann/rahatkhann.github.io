/** The media console: turntable + LP cubby, VCR, CRT TV. Same marks as the rest of the room (kit.ts). */
import { INK, PAPER, R, RR, SPOT, fill, hatch, ink, lines, n, obj, poly, solid } from './kit';
import { FLOOR_Y } from './base';

/** Deterministic jitter. */
const jit = (i: number, k: number) => {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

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
    `<g data-ctl="${ctl}"><circle cx="1517" cy="${y}" r="5" fill="${PAPER}" stroke="${INK}" stroke-width="1"/><g class="knob-pointer" style="transform-origin:1517px ${y}px">${ink(tick, 0.8)}</g><rect class="hit" x="1508" y="${y - 9}" width="18" height="18" fill="#000" fill-opacity="0"/></g>`;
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
    `<clipPath id="tv-clip"><path d="${screen}"/></clipPath><g clip-path="url(#tv-clip)" class="tv-screen" data-screen="1416 564 90 108"><g class="tv-glass"><path d="${screen}" fill="url(#stipd)" style="filter:invert(1)" opacity=".45"/>${ink(scan, 0.7, `stroke="${PAPER}" stroke-opacity=".16"`)}<rect class="tv-bar" x="1416" y="590" width="90" height="12" fill="${PAPER}" fill-opacity=".12"/>${ink(`M1424 574q20 -8 50 -4`, 1.2, `stroke="${PAPER}" stroke-opacity=".35"`)}</g><g class="tv-live" style="display:none"><rect x="1416" y="564" width="90" height="108" fill="${INK}"/><g class="tv-pic"></g><g class="tv-fx">${ink(scan, 0.6, `stroke="${INK}" stroke-opacity=".34"`)}<rect class="tv-roll" x="1416" y="590" width="90" height="14" fill="${PAPER}" fill-opacity=".14"/></g></g><circle class="tv-dot" cx="1461" cy="618" r="2.2" fill="${PAPER}" style="display:none"/></g>` +
    ink(screen, 1.2) +
    knob('tv-power', 584, 'M1517 581v3') +
    knob('tv-channel', 602, 'M1517 599l2 2') +
    lines(1511, 618, 12, 50, 3.4, 'h', 0.7);
  return obj('tv', col, inkL, '', tv + vcr);
}
