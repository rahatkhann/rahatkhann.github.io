/**
 * What is outside the window, in engraved riso lines. Everything here is drawn in GLASS-LOCAL
 * coordinates (0..GW × 0..GH, the base.ts window wraps it in a translate) and is clipped to the glass.
 *
 *   skyLayers()      day / evening / night skies (colour + ink), switched by CSS on data-sky
 *   sceneryLayers()  palms · mountains · city · beach · desert, switched by data-scenery
 *   weatherLayers()  cloudy · rain · storm · snow · fog overlays, switched by data-weather
 *
 * Classes the window CSS (features/window.css) recolours at night:
 *   .fz far layer · .nr near layer · .ng ground tint · .hn hatch that gets denser at night
 */
import { E, L, PAPER, R, SPOT, fill, hatch, ink, n, poly } from './kit';
import { color } from '../../theme/tokens';

export const GW = 232;
export const GH = 292;

const rng = (seed: number) => {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
};
const cls = (c: string, d: string, col: string) => `<path d="${d}" fill="${col}" class="${c}"/>`;
const hn = (d: string, p: 'h45' | 'hh' | 'h45d' | 'hv' | 'stip' | 'x45' = 'h45', extra = '') => `<path d="${d}" fill="url(#${p})" ${extra.includes('class=') ? '' : 'class="hn" '}${extra}/>`;

/** A small engraved cloud at (cx, cy), scaled. */
export function cloud(cx: number, cy: number, s: number, extra = ''): string {
  const d = 'M-30 0q2 -14 16 -12q6 -14 22 -8q14 -8 22 6q14 0 12 14Z';
  return `<g class="cloud"${extra ? ' ' + extra : ''}><g transform="translate(${n(cx)} ${n(cy)}) scale(${s})"><path d="${d}" fill="${PAPER}" class="cl"/><path d="${d}" class="k" stroke-width="${n(0.8 / s)}"/><path d="M-26 0h58v-5h-58Z" fill="url(#hh)"/></g></g>`;
}

/* ---------------- skies ---------------- */
export function skyLayers(): { col: string; ink: string } {
  const glass = R(0, 0, GW, GH);
  const clouds = cloud(60, 74, 1) + cloud(160, 132, 0.8);
  const bird = `<g class="bird">${ink('M120 44q5 -5 9 0q4 -5 9 0', 0.8)}</g>`;
  let stars = '';
  for (const [sx, sy] of [[40, 40], [92, 80], [140, 128], [28, 150], [196, 110], [70, 196], [214, 40], [160, 190]]) stars += `<g class="star"><path d="M${sx} ${sy - 3}v6M${sx - 3} ${sy}h6" stroke="${PAPER}" stroke-width=".9"/></g>`;
  const moon =
    `<g class="moon"><circle cx="172" cy="52" r="17" fill="${PAPER}"/>` +
    ink('M172 35a17 17 0 1 0 0.1 0', 0.9) +
    `<circle cx="179" cy="50" r="15" fill="url(#x45)"/></g>`;
  const col =
    `<g data-st="day">${fill(glass, '#F8F2E4')}</g>` +
    `<g data-st="evening">${fill(R(0, GH * 0.45, GW, GH * 0.55), SPOT.ochre)}${fill(R(0, GH * 0.3, GW, GH * 0.15), SPOT.ochreTint)}</g>`;
  const inkL =
    `<g data-st="day"><g class="sky-clouds">${clouds}</g>${bird}</g>` +
    `<g data-st="evening"><g class="sky-clouds">${clouds}</g></g>` +
    `<g data-st="night"><path d="${glass}" fill="url(#x45d)"/>${moon}<g class="stars">${stars}</g></g>`;
  return { col, ink: inkL };
}

/* ---------------- scenery ---------------- */
function palm(x: number, base: number, h: number, lean: number): string {
  const tx = x + lean, ty = base - h;
  let fronds = '';
  for (const [dx, dy] of [[-26, 10], [-20, -6], [-6, -16], [12, -14], [24, -2], [26, 12], [-14, 18], [10, 18]]) fronds += `M${n(tx)} ${n(ty)}q${n(dx * 0.5)} ${n(dy * 0.4 - 6)} ${dx} ${dy}`;
  return ink(`M${x} ${base}Q${n(x + lean * 0.2)} ${n(base - h * 0.5)} ${n(tx)} ${n(ty)}`, 1.6) + ink(fronds, 0.9);
}

function pine(x: number, y: number, h: number): { col: string; ink: string } {
  const w = h * 0.42;
  let c = '', i = '', hh = '';
  for (let t = 0; t < 3; t++) {
    const apex = y - h + t * h * 0.28, base = apex + h * 0.42, hw = w * (0.55 + 0.22 * t);
    const tri = poly(x, apex, x - hw, base, x + hw, base);
    c += fill(tri, SPOT.burgundy);
    hh += hatch(poly(x, apex, x + hw * 0.1, base, x + hw, base), 'h45d');
    i += ink(tri, 0.9);
  }
  return { col: c, ink: hh + i + ink(L(x, y - h * 0.08, x, y + 3), 1) };
}

function scPalms(): { col: string; ink: string } {
  const roofs = poly(0, GH, 0, GH - 38, 40, GH - 52, 70, GH - 40, 70, GH - 60, 112, GH - 60, 112, GH - 34, 160, GH - 46, 196, GH - 30, GW, GH - 42, GW, GH);
  return {
    col: cls('nr', roofs, SPOT.burgundyTint),
    ink: hn(roofs, 'h45', 'class="hx"') + ink(roofs, 0.8) + palm(52, GH - 40, 120, 8) + palm(176, GH - 36, 96, -6),
  };
}

function scMountains(): { col: string; ink: string } {
  const far = poly(0, 236, 36, 176, 52, 190, 96, 122, 124, 170, 142, 150, 188, 206, 206, 180, GW, 214, GW, GH, 0, GH);
  const ridge = L(0, 236, 36, 176, 52, 190, 96, 122, 124, 170, 142, 150, 188, 206, 206, 180, GW, 214);
  const cap = (px: number, py: number, k: number) => poly(px, py, px - 10 * k, py + 22 * k, px - 4 * k, py + 18 * k, px + k, py + 25 * k, px + 6 * k, py + 18 * k, px + 11 * k, py + 22 * k);
  const caps = cap(96, 122, 1) + cap(36, 176, 0.65) + cap(142, 150, 0.7) + cap(206, 180, 0.55);
  const hills = `M0 262Q60 238 120 256T${GW} 244L${GW} ${GH}L0 ${GH}Z`;
  const p = [pine(30, 276, 58), pine(62, 284, 44), pine(176, 278, 60), pine(204, 272, 46), pine(150, 288, 34)];
  return {
    col: cls('fz', far, SPOT.ochreLight) + cls('nr', hills, SPOT.burgundyTint) + p.map((q) => q.col).join(''),
    ink:
      hn(poly(0, 236, 36, 176, 52, 190, 96, 122, 124, 170, 142, 150, 188, 206, 206, 180, GW, 214, GW, 250, 0, 250), 'hv', 'opacity=".7"') +
      ink(ridge, 1) +
      `<path d="${caps}" fill="${PAPER}"/>` +
      ink(caps, 0.8) +
      hn(hills, 'h45') +
      ink(`M0 262Q60 238 120 256T${GW} 244`, 1.1) +
      p.map((q) => q.ink).join(''),
  };
}

function scCity(): { col: string; ink: string } {
  const far = [[6, 28, 96], [36, 22, 68], [68, 30, 120], [104, 26, 84], [134, 28, 106], [168, 24, 80], [196, 30, 98]];
  const near = [[0, 36, 62], [34, 26, 90], [62, 32, 50], [126, 24, 96], [150, 32, 66], [184, 26, 116], [208, 26, 72]];
  const nh = (x: number) => Math.max(0, ...near.filter(([nx, nw]) => x >= nx && x <= nx + nw).map(([, , h]) => h));
  // far skyline (ink clipped to the part above the near skyline)
  let farCol = '', farInk = '', nearCol = '', nearInk = '', win = '', lit = '';
  for (const [x, w, h] of far) {
    farCol += fill(R(x, GH - h, w, h), SPOT.ochreLight, 'class="fz"');
    farInk += ink(`M${x} ${GH}V${GH - h}h${w}V${GH}`, 0.7) + hn(R(x + w * 0.55, GH - h, w * 0.45, h), 'hh');
  }
  farInk += ink(L(86, GH - 120, 86, GH - 138) + L(200, GH - 98, 200, GH - 112), 0.7); // antennas
  const r = rng(5);
  let nearSky = `M0 ${GH}`;
  for (const [x, w, h] of near) {
    nearCol += fill(R(x, GH - h, w, h), SPOT.burgundyTint, 'class="nr"');
    nearInk += hatch(R(x + w * 0.6, GH - h, w * 0.4, h), 'h45') + ink(R(x, GH - h, w, h), 0.9);
    nearInk += ink(L(x - 1.5, GH - h, x + w + 1.5, GH - h), 1.2);
    for (let wy = GH - h + 8; wy < GH - 8; wy += 9)
      for (let wx = x + 5; wx < x + w - 5; wx += 8) {
        const d = `M${n(wx)} ${n(wy)}h3v4h-3Z`;
        if (r() < 0.45) lit += d;
        else win += d;
      }
    nearSky += `L${x} ${GH - h}L${x + w} ${GH - h}`;
  }
  nearSky += `L${GW} ${GH}Z`;
  const clip = `<clipPath id="city-clip"><path clip-rule="evenodd" d="${R(0, 0, GW, GH)}${nearSky}"/></clipPath>`;
  void nh;
  return {
    col: farCol + nearCol + `<path d="${lit}" class="lit"/>`,
    ink: `${clip}<g clip-path="url(#city-clip)">${farInk}</g>` + nearInk + ink(win, 0.5) + ink(L(196, GH - 116, 196, GH - 134), 0.8),
  };
}

function scBeach(): { col: string; ink: string } {
  const hz = 176;
  let waves = '';
  for (let row = 0; row < 6; row++) {
    const y = hz + 10 + row * 11, off = (row % 2) * 8;
    let d = `M${-10 + off} ${y}`;
    for (let x = 0; x < GW + 20; x += 20) d += `q5 -4 10 0t10 0`;
    waves += d;
  }
  const sand = poly(0, 252, 70, 242, 150, 248, GW, 236, GW, GH, 0, GH);
  const sea = R(0, hz, GW, GH - hz);
  const boat = poly(150, hz - 2, 176, hz - 2, 170, hz + 4, 156, hz + 4);
  const sail = poly(162, hz - 3, 162, hz - 30, 174, hz - 3) + poly(160, hz - 3, 160, hz - 22, 150, hz - 3);
  const canopy = `M44 246Q66 222 88 246Z`;
  return {
    col: cls('ng', sea, SPOT.ochreTint) + cls('fz', sand, SPOT.ochreLight) + fill(canopy, SPOT.burgundy) + fill(boat, SPOT.burgundy),
    ink:
      hn(R(0, hz, GW, 70), 'hh', 'opacity=".6"') +
      ink(waves, 0.6) +
      ink(L(0, hz, GW, hz), 0.9) +
      `<path d="${sail}" fill="${PAPER}"/>` +
      ink(sail, 0.7) +
      ink(boat, 0.8) +
      hn(sand, 'stip') +
      ink(`M0 252L70 242L150 248L${GW} 236`, 1.1) +
      ink(`M12 252q6 -3 12 0M96 247q6 -3 12 0M170 244q6 -3 12 0`, 0.6) +
      ink(L(66, 232, 62, 272), 1.1) +
      hatch(`M66 230Q86 232 88 246H66Z`, 'h45d') +
      ink(canopy, 1) +
      ink(`M66 230L50 246M66 230L58 247M66 230L66 248M66 230L74 247M66 230L82 246`, 0.6) +
      palm(208, 266, 88, -10),
  };
}

function scDesert(): { col: string; ink: string } {
  const mesa = poly(0, 230, 20, 230, 26, 214, 60, 214, 66, 230, 110, 230, 118, 222, 150, 222, 158, 232, GW, 232, GW, GH, 0, GH);
  const ridge = L(0, 230, 20, 230, 26, 214, 60, 214, 66, 230, 110, 230, 118, 222, 150, 222, 158, 232, GW, 232);
  const dune1 = `M0 258Q50 238 112 256T${GW} 246L${GW} ${GH}L0 ${GH}Z`;
  const dune2 = `M0 278Q70 262 140 276T${GW} 270L${GW} ${GH}L0 ${GH}Z`;
  const cactus = (x: number, y: number, k: number) => {
    const t = (px: number, py: number, w: number, h: number) => R(x + px * k, y + py * k, w * k, h * k);
    const body = t(-5, -52, 10, 52) + t(-18, -34, 13, 6) + t(-18, -44, 6, 16) + t(5, -26, 12, 6) + t(11, -36, 6, 16);
    return {
      col: fill(body, SPOT.burgundyTint, 'class="nr"'),
      ink: hatch(t(0, -52, 5, 52), 'h45d') + ink(body, 0.9) + ink(L(x, y - 48 * k, x, y - 4 * k), 0.5),
    };
  };
  const c1 = cactus(168, 266, 1), c2 = cactus(52, 276, 0.62);
  return {
    col: cls('fz', mesa, SPOT.ochreLight) + cls('ng', dune1, SPOT.ochreTint) + cls('ng', dune2, SPOT.ochreTint) + c1.col + c2.col,
    ink:
      hn(poly(0, 230, 20, 230, 26, 214, 60, 214, 66, 230, 110, 230, 118, 222, 150, 222, 158, 232, GW, 232, GW, 250, 0, 250), 'hv', 'opacity=".7"') +
      hn(poly(60, 214, 66, 230, 60, 238, 54, 238, 54, 214), 'h45d') +
      ink(ridge, 1) +
      hn(dune1, 'stip') +
      ink(`M0 258Q50 238 112 256T${GW} 246`, 1.1) +
      ink(`M0 278Q70 262 140 276T${GW} 270`, 1) +
      ink(`M24 270q8 -3 16 0M120 280q8 -3 16 0M190 284q8 -3 16 0`, 0.6) +
      c1.ink + c2.ink,
  };
}

export type SceneryId = 'palms' | 'mountains' | 'city' | 'beach' | 'desert';
export function sceneryLayers(): { col: string; ink: string } {
  const all: [SceneryId, { col: string; ink: string }][] = [['palms', scPalms()], ['mountains', scMountains()], ['city', scCity()], ['beach', scBeach()], ['desert', scDesert()]];
  return {
    col: all.map(([id, v]) => `<g data-sc="${id}">${v.col}</g>`).join(''),
    ink: all.map(([id, v]) => `<g data-sc="${id}">${v.ink}</g>`).join(''),
  };
}

/* ---------------- weather ---------------- */
/** Slanted rain strokes in a tile of height T, drawn twice (so a T-tall slide loops invisibly). */
function rainTile(seed: number, count: number, len: number, T: number, slant: number): string {
  const r = rng(seed);
  let d = '';
  for (let i = 0; i < count; i++) {
    const x = -20 + r() * (GW + 40), y = r() * T, l = len * (0.7 + r() * 0.6);
    for (let k = 0; k <= Math.ceil(GH / T) + 1; k++) d += `M${n(x)} ${n(y + k * T - T)}l${n(-slant * l / 4.6)} ${n(l)}`;
  }
  return d;
}
function snowTile(seed: number, count: number, rad: number, T: number): string {
  const r = rng(seed);
  let d = '';
  for (let i = 0; i < count; i++) {
    const x = 6 + r() * (GW - 12), y = r() * T, rr = rad * (0.7 + r() * 0.6);
    for (let k = 0; k <= Math.ceil(GH / T) + 1; k++) d += `M${n(x - rr)} ${n(y + k * T - T)}a${n(rr)} ${n(rr)} 0 1 0 ${n(2 * rr)} 0a${n(rr)} ${n(rr)} 0 1 0 ${n(-2 * rr)} 0Z`;
  }
  return d;
}
export const RAIN_T = 96;
export const SNOW_T = 150;

export function weatherLayers(): string {
  const bank = (ys: number[], s: number) => ys.map((y, i) => cloud(20 + i * 62, y, s)).join('');
  const drop = (x: number, y: number, s = 1) => `M${x} ${y}q${-2.4 * s} ${4.4 * s} 0 ${5.2 * s}q${2.4 * s} ${-0.8 * s} 0 ${-5.2 * s}Z`;
  const drops = drop(40, 70) + drop(96, 150, 1.2) + drop(170, 96) + drop(200, 210, 1.2) + drop(60, 240) + drop(140, 262, 0.9) + drop(110, 40, 0.9) + drop(24, 176, 0.9) + drop(214, 60, 0.8);
  const runner = (x: number, y: number) => `<g class="runner"><path d="${drop(x, y, 1.3)}" style="fill:${PAPER};fill-opacity:.8" class="k" stroke-width=".6"/><path d="M${x} ${y - 3}v-10" class="k" stroke-width=".4" stroke-opacity=".5"/></g>`;
  const bolt = poly(150, 0, 126, 62, 142, 62, 114, 134, 152, 70, 134, 70, 160, 0);
  const bands = [[36, 14], [96, 20], [152, 22], [204, 26], [250, 34]]
    .map(([y, h], i) => `<g class="fog-band" data-dir="${i % 2 ? 1 : -1}"><path d="${R(-30, y, GW + 60, h)}" fill="${PAPER}" fill-opacity=".74" class="fg"/><path d="${R(-30, y, GW + 60, h)}" fill="url(#hh)"/></g>`)
    .join('');
  return (
    // cloud decks
    `<g data-w="cloudy"><g class="deck deck-a">${bank([46, 116, 196], 1.5)}</g><g class="deck deck-b">${cloud(100, 74, 1.7)}${cloud(190, 150, 1.4)}${cloud(30, 160, 1.3)}</g></g>` +
    `<g data-w="rain storm snow"><path d="${R(0, 0, GW, 120)}" fill="url(#h45)" opacity=".55"/><g class="deck deck-a">${bank([34, 70, 104], 1.7)}${cloud(222, 52, 1.6)}</g></g>` +
    `<g data-w="storm"><path d="${R(0, 0, GW, GH)}" fill="url(#x45)" opacity=".4"/></g>` +
    // rain: two layers of long strokes, moved as groups
    `<g data-w="rain storm"><g class="rain rain-a"><path d="${rainTile(3, 22, 16, RAIN_T, 1.2)}" class="k" stroke-width=".9"/></g><g class="rain rain-b"><path d="${rainTile(9, 18, 11, RAIN_T, 1.2)}" class="k" stroke-width=".6" stroke-opacity=".6"/></g></g>` +
    // snow: dots drifting
    `<g data-w="snow"><g class="snow snow-a"><g class="sway"><path d="${snowTile(4, 16, 2.1, SNOW_T)}" style="fill:${PAPER}" class="k" stroke-width=".6"/></g></g><g class="snow snow-b"><g class="sway"><path d="${snowTile(8, 20, 1.3, SNOW_T)}" style="fill:${PAPER}" class="k" stroke-width=".5"/></g></g></g>` +
    // fog: hatched bands
    `<g data-w="fog"><path d="${R(0, 0, GW, GH)}" fill="${PAPER}" fill-opacity=".32" class="fg"/>${bands}</g>` +
    // drops on the glass
    `<g data-w="rain storm"><path d="${drops}" style="fill:${PAPER};fill-opacity:.8" class="k" stroke-width=".6"/>${runner(78, 30)}${runner(150, 120)}${runner(190, 40)}</g>` +
    // lightning
    `<g data-w="storm" class="lightning"><path class="bolt" d="${bolt}" fill="${PAPER}" stroke="${color.ink}" stroke-width="1.1" stroke-linejoin="round"/><path class="flash" d="${R(-4, -4, GW + 8, GH + 8)}" fill="${PAPER}"/></g>`
  );
}

export { E };
