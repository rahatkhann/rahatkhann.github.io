// Placeholder illustrations: engraved-style line art, generated as SVG. Two layers only:
//   ink    -> black on white (crisp lines, hatching, stipple)
//   accent -> black = full accent, greys = screened tint (solid shapes, glows)
// Canvas 1000 x 1100. Deterministic per seed. No text, no fills other than accent shapes.
import type { Motif } from '../../src/types.ts';

export const ART_W = 1000;
export const ART_H = 1100;

export interface Art {
  ink: string;
  accent: string;
}

type Pt = [number, number];
type Shade = (x: number, y: number) => number;

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function seedOf(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const f = (n: number) => Math.round(n * 10) / 10;
const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const rad = (d: number) => (d * Math.PI) / 180;

/* ---------------- drawing context ---------------- */

class Ctx {
  ink: string[] = [];
  acc: string[] = [];
  defs: string[] = [];
  n = 0;
  rnd: () => number;
  constructor(seed: number) {
    this.rnd = mulberry32(seed);
  }
  r(a: number, b: number) {
    return a + (b - a) * this.rnd();
  }
  clip(d: string): string {
    const id = `c${this.n++}`;
    this.defs.push(`<clipPath id="${id}"><path d="${d}" clip-rule="evenodd"/></clipPath>`);
    return id;
  }

  /* strokes */
  path(d: string, w = 5, extra = '') {
    this.ink.push(`<path d="${d}" fill="none" stroke="#000" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`);
  }
  poly(pts: Pt[], w = 5, close = true, extra = '') {
    this.path(pathOf(pts, close), w, extra);
  }
  line(x1: number, y1: number, x2: number, y2: number, w = 5) {
    this.path(`M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`, w);
  }
  circle(cx: number, cy: number, r: number, w = 5, extra = '') {
    this.ink.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="none" stroke="#000" stroke-width="${w}" ${extra}/>`);
  }
  /** white fill on the ink layer: hides lines drawn earlier */
  knock(d: string) {
    this.ink.push(`<path d="${d}" fill="#fff"/>`);
  }
  solid(d: string) {
    this.ink.push(`<path d="${d}" fill="#000"/>`);
  }

  /* accent */
  accentPath(d: string, tone = 1) {
    this.acc.push(`<path d="${d}" fill="${grey(tone)}"/>`);
  }
  accentCircle(cx: number, cy: number, r: number, tone = 1) {
    this.acc.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="${grey(tone)}"/>`);
  }
  /** accent shape with a linear tone gradient (solid -> screened dots) */
  accentGrad(d: string, x0: number, y0: number, x1: number, y1: number, t0: number, t1: number) {
    const id = `g${this.n++}`;
    this.defs.push(
      `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f(x0)}" y1="${f(y0)}" x2="${f(x1)}" y2="${f(y1)}"><stop offset="0" stop-color="${grey(t0)}"/><stop offset="1" stop-color="${grey(t1)}"/></linearGradient>`,
    );
    this.acc.push(`<path d="${d}" fill="url(#${id})"/>`);
  }
  accentRect(x: number, y: number, w: number, h: number, tone = 1, rot = 0) {
    this.acc.push(
      `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${grey(tone)}"${rot ? ` transform="rotate(${rot} ${f(x + w / 2)} ${f(y + h / 2)})"` : ''}/>`,
    );
  }

  /* engraving tools */

  /** Parallel hatching clipped to a shape. */
  hatch(d: string, bbox: [number, number, number, number], angle: number, gap: number, w = 3.2, jitter = 0.08) {
    const id = this.clip(d);
    const [x0, y0, x1, y1] = bbox;
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const R = Math.hypot(x1 - x0, y1 - y0) / 2;
    const a = rad(angle);
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    let out = '';
    for (let o = -R; o <= R; o += gap * (1 + (this.rnd() - 0.5) * 2 * jitter)) {
      const bx = cx - dy * o;
      const by = cy + dx * o;
      out += `M${f(bx - dx * R)} ${f(by - dy * R)}L${f(bx + dx * R)} ${f(by + dy * R)}`;
    }
    this.ink.push(`<g clip-path="url(#${id})"><path d="${out}" stroke="#000" stroke-width="${w}" fill="none"/></g>`);
  }
  crossHatch(d: string, bbox: [number, number, number, number], angle: number, gap: number, w = 3) {
    this.hatch(d, bbox, angle, gap, w);
    this.hatch(d, bbox, angle + 70, gap * 1.05, w);
  }

  /** Hatching whose line weight follows a shade function: tonal modelling like an engraving. */
  shadeHatch(d: string, bbox: [number, number, number, number], angle: number, gap: number, shade: Shade, maxW = 6, step = 9) {
    const id = this.clip(d);
    const [x0, y0, x1, y1] = bbox;
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const R = Math.hypot(x1 - x0, y1 - y0) / 2;
    const a = rad(angle);
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const nx = -dy;
    const ny = dx;
    let out = '';
    for (let o = -R; o <= R; o += gap) {
      const top: Pt[] = [];
      const bot: Pt[] = [];
      const flush = () => {
        if (top.length > 1) out += `M${top.map((p) => `${f(p[0])} ${f(p[1])}`).join('L')}L${bot.reverse().map((p) => `${f(p[0])} ${f(p[1])}`).join('L')}Z`;
        top.length = 0;
        bot.length = 0;
      };
      for (let t = -R; t <= R; t += step) {
        const x = cx + nx * o + dx * t;
        const y = cy + ny * o + dy * t;
        if (x < x0 - 12 || x > x1 + 12 || y < y0 - 12 || y > y1 + 12) {
          flush();
          continue;
        }
        const w = shade(x, y) * maxW;
        if (w < 0.5) {
          flush();
          continue;
        }
        top.push([x + nx * w * 0.5, y + ny * w * 0.5]);
        bot.push([x - nx * w * 0.5, y - ny * w * 0.5]);
      }
      flush();
    }
    this.ink.push(`<g clip-path="url(#${id})"><path d="${out}" fill="#000"/></g>`);
  }

  /** Stipple dots, density follows a function (0..1). */
  stipple(d: string | null, bbox: [number, number, number, number], count: number, dens: Shade = () => 1, rMin = 2.2, rMax = 4.2) {
    const [x0, y0, x1, y1] = bbox;
    let out = '';
    let tries = 0;
    let made = 0;
    while (made < count && tries < count * 30) {
      tries++;
      const x = this.r(x0, x1);
      const y = this.r(y0, y1);
      if (this.rnd() > dens(x, y)) continue;
      made++;
      out += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(this.r(rMin, rMax))}"/>`;
    }
    if (d) {
      const id = this.clip(d);
      this.ink.push(`<g clip-path="url(#${id})" fill="#000">${out}</g>`);
    } else this.ink.push(`<g fill="#000">${out}</g>`);
  }

  svg(layer: 'ink' | 'accent'): string {
    const body = (layer === 'ink' ? this.ink : this.acc).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${ART_W}" height="${ART_H}" viewBox="0 0 ${ART_W} ${ART_H}"><defs>${this.defs.join('')}</defs><rect width="${ART_W}" height="${ART_H}" fill="#fff"/>${body}</svg>`;
  }
}

const grey = (tone: number) => {
  const v = Math.round((1 - clamp(tone)) * 255);
  return `rgb(${v},${v},${v})`;
};
export function pathOf(pts: Pt[], close = true): string {
  return `M${pts.map((p) => `${f(p[0])} ${f(p[1])}`).join('L')}${close ? 'Z' : ''}`;
}
const circD = (cx: number, cy: number, r: number) => `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;
const box = (pts: Pt[]): [number, number, number, number] => [
  Math.min(...pts.map((p) => p[0])),
  Math.min(...pts.map((p) => p[1])),
  Math.max(...pts.map((p) => p[0])),
  Math.max(...pts.map((p) => p[1])),
];
const rectPts = (x: number, y: number, w: number, h: number): Pt[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];
const rot = (p: Pt, c: Pt, deg: number): Pt => {
  const a = rad(deg);
  const dx = p[0] - c[0];
  const dy = p[1] - c[1];
  return [c[0] + dx * Math.cos(a) - dy * Math.sin(a), c[1] + dx * Math.sin(a) + dy * Math.cos(a)];
};
/** lambert-ish shading for a round form lit from (lx, ly) */
const sphereShade = (cx: number, cy: number, r: number, lx = -0.6, ly = -0.6, floor = 0.1): Shade => {
  const ll = Math.hypot(lx, ly, 0.7);
  return (x, y) => {
    const nx = (x - cx) / r;
    const ny = (y - cy) / r;
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const l = (nx * lx + ny * ly + nz * 0.7) / ll;
    return clamp(1 - l - floor + 0.1);
  };
};
const grad = (x0: number, y0: number, x1: number, y1: number, a = 0, b = 1): Shade => {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const L = dx * dx + dy * dy;
  return (x, y) => a + (b - a) * clamp(((x - x0) * dx + (y - y0) * dy) / L);
};

/** Wavy horizontal line from x0..x1 at y. */
function wave(x0: number, x1: number, y: number, amp: number, len: number, phase: number, step = 14): string {
  let d = '';
  for (let x = x0; x <= x1; x += step) {
    const yy = y + Math.sin((x / len) * Math.PI * 2 + phase) * amp;
    d += `${x === x0 ? 'M' : 'L'}${f(x)} ${f(yy)}`;
  }
  return d;
}

/* ---------------- motifs ---------------- */

function horizon(c: Ctx) {
  const hy = 640;
  const sx = 520;
  const sy = 470;
  const sr = 175;
  c.accentGrad(circD(sx, sy, sr), sx, sy - sr * 0.2, sx, sy + sr, 1, 0.5);
  // reflection: broken dashes widening downward
  for (let y = hy + 16, i = 0; y < 1010; i++) {
    const wdt = 40 + (y - hy) * 0.55;
    const ww = wdt * (0.55 + 0.45 * Math.sin(i * 1.7 + 1));
    c.accentRect(sx - ww / 2 + c.r(-10, 10), y, ww, 7 + (y - hy) * 0.012);
    y += 14 + (y - hy) * 0.1;
  }
  // faint ink ring around the sun, and clouds
  c.circle(sx, sy, sr + 26, 3.6, 'stroke-dasharray="3 14"');
  for (let i = 0; i < 4; i++) {
    const y = 150 + i * 30;
    const len = c.r(150, 330);
    const x = c.r(110, 880 - len);
    c.line(x, y, x + len, y, 4);
  }
  c.line(80, hy, 920, hy, 6);
  // sea
  for (let y = hy + 12, i = 0; y < 1030; i++) {
    const t = (y - hy) / 390;
    const gap = 9 + t * 30;
    c.path(wave(80, 920, y, 1.5 + t * 9, 60 + t * 90, i * 0.9), 3 + t * 3.6);
    y += gap;
  }
  // headland
  const land: Pt[] = [[80, hy], [130, 585], [200, 560], [260, 585], [310, 570], [370, 600], [440, hy]];
  c.knock(pathOf([...land, [440, hy + 6], [80, hy + 6]]));
  c.poly(land, 5, false);
  const lb = box(land);
  c.shadeHatch(pathOf(land), lb, 62, 11, grad(90, 640, 360, 560, 0.35, 1), 6.5);
  c.hatch(pathOf(land), lb, -28, 16, 2.6);
  // sailboat
  const bx = 735;
  const by = 790;
  c.poly([[bx - 70, by], [bx + 80, by], [bx + 50, by + 24], [bx - 40, by + 24]], 5);
  c.line(bx, by, bx, by - 160, 5);
  c.poly([[bx + 8, by - 150], [bx + 8, by - 12], [bx + 78, by - 12]], 4.5);
  c.poly([[bx - 8, by - 120], [bx - 8, by - 12], [bx - 56, by - 12]], 4.5);
  c.shadeHatch(pathOf([[bx + 8, by - 150], [bx + 8, by - 12], [bx + 78, by - 12]]), [bx, by - 150, bx + 80, by - 10], 76, 8, grad(bx + 8, 0, bx + 78, 0, 0.9, 0.2), 4);
  c.knock(pathOf([[bx - 90, by + 28], [bx + 100, by + 28], [bx + 100, by + 60], [bx - 90, by + 60]]));
  c.stipple(null, [100, 300, 900, 420], 90, (x, y) => (Math.hypot(x - sx, y - sy) > sr + 40 && y < 600 && y > 280 ? clamp(1 - Math.hypot(x - sx, y - sy) / 420) * 0.5 : 0), 2, 3.4);
}

function antenna(c: Ctx) {
  const sx = 640;
  const sy = 760;
  c.accentGrad(circD(sx, sy, 215), sx, sy - 215, sx, sy + 215, 1, 0.45);
  // sky glow stipple around the sun
  c.stipple(null, [60, 80, 940, 800], 520, (x, y) => (Math.hypot(x - sx, y - sy) < 225 || Math.abs(x - 410) < 190 ? 0 : clamp(1 - (Math.hypot(x - sx, y - sy) - 225) / 300) ** 2 * 0.9), 2, 3.8);
  // tower
  const tx = 410;
  const baseY = 960;
  const topY = 270;
  const hw = (y: number) => 26 + ((y - topY) / (baseY - topY)) * 120;
  const levels: number[] = [];
  for (let y = topY; y <= baseY; y += 46) levels.push(y);
  levels.push(baseY);
  c.line(tx - hw(topY), topY, tx - hw(baseY), baseY, 7);
  c.line(tx + hw(topY), topY, tx + hw(baseY), baseY, 7);
  levels.forEach((y, i) => {
    c.line(tx - hw(y), y, tx + hw(y), y, 4);
    const y2 = levels[i + 1];
    if (y2 !== undefined) {
      const flip = i % 2 === 0;
      c.line(flip ? tx - hw(y) : tx + hw(y), y, flip ? tx + hw(y2) : tx - hw(y2), y2, 3.6);
      c.line(flip ? tx + hw(y) : tx - hw(y), y, flip ? tx - hw(y2) : tx + hw(y2), y2, 3.6);
    }
  });
  // mast + yagi elements
  c.line(tx, topY, tx, topY - 110, 7);
  [[-34, 70], [-12, 92], [12, 70], [34, 50]].forEach(([dx, hl], i) => {
    const y = topY - 20 - i * 24;
    c.line(tx - hl, y, tx + hl, y, 5);
    void dx;
  });
  c.circle(tx, topY - 118, 9, 5);
  // signal arcs
  for (let i = 0; i < 5; i++) {
    const r = 80 + i * 55;
    const a0 = rad(-62);
    const a1 = rad(-4);
    const cx = tx;
    const cy = topY - 118;
    c.path(`M${f(cx + Math.cos(a0) * r)} ${f(cy + Math.sin(a0) * r)}A${r} ${r} 0 0 1 ${f(cx + Math.cos(a1) * r)} ${f(cy + Math.sin(a1) * r)}`, 5.2 - i * 0.4);
  }
  // hills foreground
  const hill: Pt[] = [[60, 1010]];
  for (let x = 60; x <= 940; x += 20) hill.push([x, 905 + Math.sin(x / 130) * 26 + Math.sin(x / 47) * 7 + (x > 600 ? (x - 600) * 0.06 : 0)]);
  hill.push([940, 1010]);
  c.knock(pathOf(hill));
  c.path(pathOf(hill.slice(1, -1), false), 6);
  const hb = box(hill);
  c.shadeHatch(pathOf(hill), hb, 8, 15, (_x, y) => clamp(0.25 + (y - 900) / 130), 6.5);
  c.hatch(pathOf(hill), hb, -42, 22, 2.8);
}

function chip(c: Ctx) {
  const x0 = 270;
  const y0 = 300;
  const s = 420;
  const dxx = 38; // extrude
  const dyy = 38;
  const cx = x0 + s / 2;
  const cy = y0 + s / 2;
  // traces first (under package)
  const pins = 10;
  const pitch = s / (pins + 1);
  const trace = (px: number, py: number, dirx: number, diry: number, len: number, jog: number) => {
    const ex = px + dirx * len;
    const ey = py + diry * len;
    const mx = px + dirx * (len * 0.45);
    const my = py + diry * (len * 0.45);
    const pts: Pt[] = [[px, py], [mx, my]];
    if (dirx !== 0) pts.push([mx + dirx * Math.abs(jog), my + jog], [ex, ey + jog]);
    else pts.push([mx + jog, my + diry * Math.abs(jog)], [ex + jog, ey]);
    c.poly(pts, 4.6, false);
    const last = pts[pts.length - 1];
    c.circle(last[0], last[1], 11, 4.4);
    c.ink.push(`<circle cx="${f(last[0])}" cy="${f(last[1])}" r="3.5" fill="#000"/>`);
  };
  for (let i = 1; i <= pins; i++) {
    const jog = (i % 3 - 1) * 26;
    const len = 70 + ((i * 37) % 5) * 22;
    trace(x0 - 62, y0 + i * pitch, -1, 0, len, jog);
    trace(x0 + s + 62, y0 + i * pitch, 1, 0, len, jog * -1);
    trace(x0 + i * pitch, y0 - 62, 0, -1, len * 0.9, jog);
    trace(x0 + i * pitch, y0 + s + 62, 0, 1, len * 0.9, -jog);
  }
  // extruded sides
  const top = rectPts(x0, y0, s, s);
  const rightFace: Pt[] = [[x0 + s, y0], [x0 + s + dxx, y0 - dyy], [x0 + s + dxx, y0 + s - dyy], [x0 + s, y0 + s]];
  const botFace: Pt[] = [[x0, y0 + s], [x0 + dxx, y0 + s + dyy], [x0 + s + dxx, y0 + s + dyy], [x0 + s, y0 + s]];
  // flip extrusion to lower right: faces below and right
  const rf: Pt[] = [[x0 + s, y0], [x0 + s + dxx, y0 + dyy], [x0 + s + dxx, y0 + s + dyy], [x0 + s, y0 + s]];
  void rightFace;
  void botFace;
  const bf: Pt[] = [[x0, y0 + s], [x0 + dxx, y0 + s + dyy], [x0 + s + dxx, y0 + s + dyy], [x0 + s, y0 + s]];
  c.knock(pathOf([[x0, y0], [x0 + s + dxx, y0 + dyy], [x0 + s + dxx, y0 + s + dyy], [x0 + dxx, y0 + s + dyy]]));
  // pins (flat rects)
  for (let i = 1; i <= pins; i++) {
    const p = i * pitch;
    [[x0 - 48, y0 + p - 9, 48, 18], [x0 + s, y0 + p - 9, 48 + dxx, 18], [x0 + p - 9, y0 - 48, 18, 48], [x0 + p - 9, y0 + s, 18, 48 + dyy]].forEach(([x, y, w, h]) =>
      c.poly(rectPts(x, y, w, h), 4),
    );
  }
  c.knock(pathOf(top));
  c.poly(top, 7);
  c.poly(rf, 6);
  c.poly(bf, 6);
  c.crossHatch(pathOf(rf), box(rf), 78, 10, 3.2);
  c.hatch(pathOf(bf), box(bf), 12, 9, 3.4);
  // top surface: bevel + die
  c.poly(rectPts(x0 + 26, y0 + 26, s - 52, s - 52), 4);
  const dieS = 230;
  const dx0 = cx - dieS / 2;
  const dy0 = cy - dieS / 2;
  c.accentPath(pathOf(rectPts(dx0 - 18, dy0 - 18, dieS + 36, dieS + 36)), 0.55);
  c.accentPath(pathOf(rectPts(dx0, dy0, dieS, dieS)), 1);
  c.poly(rectPts(dx0 - 18, dy0 - 18, dieS + 36, dieS + 36), 4.4);
  for (let i = 0; i < 5; i++) c.poly(rectPts(dx0 + 16 + i * 16, dy0 + 16 + i * 16, dieS - 32 - i * 32, dieS - 32 - i * 32), 3.4);
  c.hatch(pathOf(rectPts(dx0, dy0, dieS, dieS)), [dx0, dy0, dx0 + dieS, dy0 + dieS], 45, 12, 2.4);
  // pin-1 mark + label bars
  c.circle(x0 + 62, y0 + 62, 12, 4.4);
  c.ink.push(`<circle cx="${x0 + 62}" cy="${y0 + 62}" r="4.5" fill="#000"/>`);
  c.accentCircle(x0 + 62, y0 + 62, 20, 1);
  for (let i = 0; i < 3; i++) c.line(x0 + 140, y0 + s - 62 + i * 0, x0 + 140 + [120, 60, 150][i], y0 + s - 62, 0);
  c.line(x0 + 70, y0 + s - 62, x0 + 70 + 120, y0 + s - 62, 5);
  c.line(x0 + 70, y0 + s - 46, x0 + 70 + 70, y0 + s - 46, 5);
  // board edge
  c.poly(rectPts(80, 120, 840, 860), 3.6, true, 'stroke-dasharray="2 14"');
}

function waveform(c: Ctx, seed: number) {
  const r = mulberry32(seed);
  const sx = 120;
  const sy = 170;
  const sw = 760;
  const sh = 560;
  const cx = sx + sw / 2;
  const cy = sy + sh / 2;
  // bezel
  const bez = rectPts(sx - 42, sy - 42, sw + 84, sh + 84);
  c.poly(bez, 7);
  c.poly(rectPts(sx - 6, sy - 6, sw + 12, sh + 12), 4);
  c.hatch(pathOf(bez) + pathOf(rectPts(sx - 6, sy - 6, sw + 12, sh + 12)), box(bez), 90, 9, 3.2);
  // grid
  for (let i = 1; i < 8; i++) c.line(sx + (i * sw) / 8, sy, sx + (i * sw) / 8, sy + sh, i === 4 ? 4 : 2.4);
  for (let j = 1; j < 6; j++) c.line(sx, sy + (j * sh) / 6, sx + sw, sy + (j * sh) / 6, j === 3 ? 4 : 2.4);
  c.knock(''); // no-op for symmetry
  // fine ticks on axes
  for (let i = 0; i <= 40; i++) c.line(sx + (i * sw) / 40, cy - (i % 5 === 0 ? 14 : 7), sx + (i * sw) / 40, cy + (i % 5 === 0 ? 14 : 7), 3);
  // signal: sum of sines, with envelope
  const f1 = 2 + Math.floor(r() * 2);
  const f2 = 5 + Math.floor(r() * 4);
  const p2 = r() * 6;
  const pts: Pt[] = [];
  const val = (t: number) => {
    const env = Math.sin(t * Math.PI) ** 0.5;
    return (Math.sin(t * Math.PI * 2 * f1) * 0.62 + Math.sin(t * Math.PI * 2 * f2 + p2) * 0.2) * env;
  };
  for (let i = 0; i <= 240; i++) {
    const t = i / 240;
    pts.push([sx + t * sw, cy - val(t) * sh * 0.4]);
  }
  // accent: area between signal and centre line, screened
  c.accentPath(pathOf([[sx, cy], ...pts, [sx + sw, cy]]), 0.5);
  c.accentRect(cx + (r() - 0.5) * 300 - 16, sy, 32, sh, 1);
  c.poly(pts, 8.5, false);
  // phosphor echo
  c.poly(pts.map(([x, y]) => [x + 12, y + 16] as Pt), 3.4, false);
  // controls
  for (let k = 0; k < 4; k++) {
    const kx = 190 + k * 215;
    const ky = 920;
    c.circle(kx, ky, 56, 5.6);
    c.circle(kx, ky, 38, 3.6);
    for (let a = -135; a <= 135; a += 30) c.line(kx + Math.cos(rad(a - 90)) * 64, ky + Math.sin(rad(a - 90)) * 64, kx + Math.cos(rad(a - 90)) * 76, ky + Math.sin(rad(a - 90)) * 76, 3.6);
    const pa = rad(-90 + (k * 70 - 105));
    c.line(kx, ky, kx + Math.cos(pa) * 36, ky + Math.sin(pa) * 36, 6);
    c.shadeHatch(circD(kx, ky, 38), [kx - 40, ky - 40, kx + 40, ky + 40], 50, 8, sphereShade(kx, ky, 38), 4.5);
  }
  c.accentCircle(880, 930, 18, 1);
}

function camera(c: Ctx) {
  // two reels
  const reel = (x: number, y: number, r: number) => {
    c.circle(x, y, r, 6.5);
    c.circle(x, y, r - 22, 4);
    c.circle(x, y, 26, 5);
    for (let i = 0; i < 6; i++) {
      const a = rad(i * 60 + 15);
      c.circle(x + Math.cos(a) * (r * 0.52), y + Math.sin(a) * (r * 0.52), r * 0.21, 5);
    }
    c.shadeHatch(circD(x, y, r), [x - r, y - r, x + r, y + r], 30, 13, (px, py) => (Math.hypot(px - x, py - y) > r - 22 ? sphereShade(x, y, r)(px, py) * 0.9 : 0), 5);
  };
  reel(350, 290, 150);
  reel(640, 320, 128);
  // body
  const body: Pt[] = [[185, 470], [830, 470], [830, 940], [185, 940]];
  c.knock(pathOf(body));
  c.path(`M185 470H830V940H185Z`, 8);
  c.poly(rectPts(205, 490, 605, 430), 3.6);
  c.shadeHatch(pathOf(body), box(body), 90, 14, grad(185, 0, 830, 0, 0.0, 0.8), 6.5);
  // grip bar + viewfinder
  c.poly(rectPts(830, 560, 80, 90), 6);
  c.hatch(pathOf(rectPts(830, 560, 80, 90)), [830, 560, 910, 650], 0, 10, 3.4);
  // lens barrel
  const lx = 440;
  const ly = 705;
  c.knock(circD(lx, ly, 210));
  c.circle(lx, ly, 210, 8);
  c.circle(lx, ly, 182, 4.4);
  c.accentCircle(lx, ly, 98, 1);
  // knurling
  for (let a = 0; a < 360; a += 3.6) {
    const r1 = 188;
    const r2 = a % 18 === 0 ? 206 : 197;
    c.line(lx + Math.cos(rad(a)) * r1, ly + Math.sin(rad(a)) * r1, lx + Math.cos(rad(a)) * r2, ly + Math.sin(rad(a)) * r2, 2.6);
  }
  c.circle(lx, ly, 150, 5.6);
  c.circle(lx, ly, 118, 4);
  c.circle(lx, ly, 96, 6);
  c.shadeHatch(
    `${circD(lx, ly, 150)}${circD(lx, ly, 118)}`,
    [lx - 150, ly - 150, lx + 150, ly + 150],
    -35,
    9,
    (x, y) => sphereShade(lx, ly, 150, -0.7, -0.7)(x, y) * 1.1,
    5.4,
  );
  // glass highlight arcs
  c.path(`M${lx - 62} ${ly - 20}A68 68 0 0 1 ${lx - 10} ${ly - 66}`, 6);
  c.path(`M${lx + 30} ${ly + 56}A68 68 0 0 0 ${lx + 62} ${ly + 22}`, 3.6);
  // feet
  c.poly([[250, 940], [250, 1000], [330, 1000], [330, 940]], 6, false);
  c.poly([[690, 940], [690, 1000], [770, 1000], [770, 940]], 6, false);
}

function compass(c: Ctx, seed: number) {
  const cx = 500;
  const cy = 560;
  c.accentGrad(circD(cx, cy, 235), cx, cy - 235, cx, cy + 235, 1, 0.55);
  // starfield
  c.stipple(null, [60, 60, 940, 1050], 260, (x, y) => (Math.hypot(x - cx, y - cy) > 380 ? 0.9 : 0), 2.4, 5);
  // rings
  c.circle(cx, cy, 372, 7);
  c.circle(cx, cy, 340, 3.6);
  c.circle(cx, cy, 262, 3.4);
  for (let a = 0; a < 360; a += 2.5) {
    const major = a % 45 === 0;
    const mid = a % 15 === 0;
    const r1 = 342;
    const r2 = major ? 372 : mid ? 362 : 352;
    c.line(cx + Math.cos(rad(a)) * r1, cy + Math.sin(rad(a)) * r1, cx + Math.cos(rad(a)) * r2, cy + Math.sin(rad(a)) * r2, major ? 5 : 2.6);
  }
  // star points: kite split light/dark
  const kite = (deg: number, len: number, wid: number) => {
    const a = rad(deg - 90);
    const tip: Pt = [cx + Math.cos(a) * len, cy + Math.sin(a) * len];
    const nA = rad(deg - 90 + 90);
    const sideR: Pt = [cx + Math.cos(a) * len * 0.18 + Math.cos(nA) * wid, cy + Math.sin(a) * len * 0.18 + Math.sin(nA) * wid];
    const sideL: Pt = [cx + Math.cos(a) * len * 0.18 - Math.cos(nA) * wid, cy + Math.sin(a) * len * 0.18 - Math.sin(nA) * wid];
    const full: Pt[] = [[cx, cy], sideR, tip, sideL];
    const half: Pt[] = [[cx, cy], sideR, tip];
    c.knock(pathOf(full));
    c.poly(full, 4.8);
    c.line(cx, cy, tip[0], tip[1], 3.4);
    c.hatch(pathOf(half), box(full), deg + 20, 9, 3);
  };
  const sd = seed % 2 ? 0 : 22.5;
  [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5].forEach((d) => kite(d + sd * 0, 215, 30));
  [45, 135, 225, 315].forEach((d) => kite(d, 280, 46));
  [0, 90, 180, 270].forEach((d) => kite(d, 345, 60));
  c.circle(cx, cy, 30, 5.4);
  c.ink.push(`<circle cx="${cx}" cy="${cy}" r="12" fill="#000"/>`);
  // north fleur: small triangle above ring
  c.poly([[cx, cy - 430], [cx - 26, cy - 385], [cx + 26, cy - 385]], 5);
  c.solid(pathOf([[cx, cy - 424], [cx - 18, cy - 392], [cx + 18, cy - 392]]));
}

function bust(c: Ctx) {
  const cx = 500;
  const cy = 480;
  c.accentGrad(circD(cx + 20, cy - 20, 360), cx, cy - 380, cx, cy + 340, 1, 0.5);
  // profile, facing right. Coordinates handmade.
  const head =
    'M368 345C362 250 430 170 520 168C610 166 668 230 676 318' +
    'C680 360 688 392 706 430C722 462 748 506 752 522C752 534 736 540 718 540' +
    'C720 556 724 566 718 572C732 580 730 600 718 606C728 618 722 634 708 640' +
    'C714 664 704 700 676 724C650 744 612 748 580 742' +
    'C566 770 566 800 576 840C520 880 450 876 396 840C410 790 414 740 396 690' +
    'C372 640 346 584 346 520C346 440 366 400 368 345Z';
  c.knock(head);
  // shading: hair mass (back/top) and neck shadow
  const hair = 'M368 345C362 250 430 170 520 168C610 166 668 230 676 318C660 290 640 266 610 256C560 240 500 250 460 290C430 320 420 360 424 420C404 420 386 396 372 372Z';
  c.knock(hair);
  c.shadeHatch(hair, [340, 150, 700, 440], 24, 11, grad(680, 180, 380, 420, 0.45, 1), 7.4);
  c.hatch(hair, [340, 150, 700, 440], -35, 17, 2.6);
  // face contour modelling: hatching under brow, cheek, jaw, neck
  const shadeFace: Shade = (x, y) => {
    const jaw = clamp((x - 470) / -120 + 0.25);
    const neck = y > 640 ? clamp((y - 640) / 120) : 0;
    const under = clamp(1 - Math.hypot(x - 640, y - 330) / 95); // brow socket
    const back = clamp((520 - x) / 150);
    return clamp(Math.max(back * 0.8, neck * 0.9, under * 0.7, jaw * 0.35));
  };
  c.shadeHatch(head, [340, 160, 760, 880], 68, 10.5, shadeFace, 6.4);
  c.path(head, 7);
  // facial features
  c.path('M636 352C654 342 672 344 684 352', 5.2); // brow
  c.path('M652 388C660 384 670 386 676 392', 4.4); // eye
  c.path('M690 436C700 462 716 490 740 516', 3.6); // nose bridge shade
  c.path('M702 590C712 592 720 590 726 586', 4); // mouth line
  c.path('M600 418C614 454 612 500 592 530', 3.2); // cheek
  c.path('M560 360C556 410 556 470 574 520', 3);
  // ear
  const ear = 'M512 420C486 412 478 456 496 484C508 504 526 500 530 482';
  c.path(ear, 5);
  c.path('M504 440C496 440 494 462 506 476', 3.2);
  // shoulders / bust base
  const base =
    'M396 840C320 856 214 884 170 960L170 1010L830 1010L830 960C790 890 680 860 576 840C520 880 450 876 396 840Z';
  c.knock(base);
  c.path(base, 7);
  c.shadeHatch(base, [160, 830, 840, 1020], -18, 12, (x, y) => clamp(0.3 + (x - 160) / 900 + (y - 840) / 360), 6.5);
  // collar line
  c.path('M450 862C470 930 520 980 560 1000', 4.4);
  // plinth
  c.poly(rectPts(130, 1010, 740, 34), 6);
  c.hatch(pathOf(rectPts(130, 1010, 740, 34)), [130, 1010, 870, 1044], 0, 8, 3.2);
}

function gear(c: Ctx, seed: number) {
  const r = mulberry32(seed);
  const gearPts = (cx: number, cy: number, rRoot: number, rTip: number, n: number, rotDeg: number): Pt[] => {
    const pts: Pt[] = [];
    for (let i = 0; i < n; i++) {
      const a0 = rotDeg + (i * 360) / n;
      const step = 360 / n;
      const q = [0.04, 0.2, 0.3, 0.46].map((k) => rad(a0 + k * step * 2));
      pts.push(
        [cx + Math.cos(q[0] - rad(step * 0.08)) * rRoot, cy + Math.sin(q[0] - rad(step * 0.08)) * rRoot],
        [cx + Math.cos(q[1]) * rTip, cy + Math.sin(q[1]) * rTip],
        [cx + Math.cos(q[2]) * rTip, cy + Math.sin(q[2]) * rTip],
        [cx + Math.cos(q[3]) * rRoot, cy + Math.sin(q[3]) * rRoot],
      );
    }
    return pts;
  };
  const drawGear = (cx: number, cy: number, rRoot: number, rTip: number, n: number, rotDeg: number, spokes: number, accent: boolean) => {
    const outline = gearPts(cx, cy, rRoot, rTip, n, rotDeg);
    const d = pathOf(outline);
    if (accent) c.accentPath(d, 1);
    c.knock(d);
    c.path(d, 7);
    const rim = rRoot * 0.8;
    const hub = rRoot * 0.26;
    c.circle(cx, cy, rim, 5);
    c.circle(cx, cy, hub, 6);
    c.circle(cx, cy, hub * 0.45, 5);
    // spokes
    for (let i = 0; i < spokes; i++) {
      const a = rotDeg + (i * 360) / spokes;
      const w = 0.22;
      const p: Pt[] = [
        [cx + Math.cos(rad(a - w * 60)) * hub, cy + Math.sin(rad(a - w * 60)) * hub],
        [cx + Math.cos(rad(a - w * 35)) * rim, cy + Math.sin(rad(a - w * 35)) * rim],
        [cx + Math.cos(rad(a + w * 35)) * rim, cy + Math.sin(rad(a + w * 35)) * rim],
        [cx + Math.cos(rad(a + w * 60)) * hub, cy + Math.sin(rad(a + w * 60)) * hub],
      ];
      c.poly(p, 4.6, false);
    }
    // shading: tooth ring + rim
    const ring = `${d}${circD(cx, cy, rim)}`;
    c.shadeHatch(ring, [cx - rTip, cy - rTip, cx + rTip, cy + rTip], 40, 11, sphereShade(cx, cy, rTip * 1.1, -0.7, -0.7, 0.05), 6.4);
    c.shadeHatch(circD(cx, cy, hub), [cx - hub, cy - hub, cx + hub, cy + hub], -30, 7, sphereShade(cx, cy, hub), 4);
    // keyway
    c.poly(rectPts(cx - 8, cy - hub * 0.45 - 10, 16, 22), 4, true);
  };
  const rot0 = r() * 20;
  const A = { x: 400, y: 600, root: 245, tip: 290, n: 16 };
  const Bg = { root: 150, tip: 195, n: 10 };
  const ang = rad(-38 - r() * 12);
  const dist = A.root + Bg.root + 36;
  const B = { x: A.x + Math.cos(ang) * dist, y: A.y + Math.sin(ang) * dist };
  drawGear(A.x, A.y, A.root, A.tip, A.n, rot0, 5, false);
  drawGear(B.x, B.y, Bg.root, Bg.tip, Bg.n, rot0 + 360 / 20 + 8, 4, true);
  // third small gear bottom right
  const C = { x: A.x + 430, y: A.y + 290 };
  c.accentCircle(C.x, C.y, 70, 0.5);
  drawGear(C.x, C.y, 70, 98, 8, rot0 * 2, 3, false);
  // base line
  c.line(100, 1040, 900, 1040, 6);
  c.hatch(pathOf(rectPts(100, 1044, 800, 14)), [100, 1044, 900, 1058], 0, 7, 3);
}

function envelope(c: Ctx, seed: number) {
  const rotA = -5 + (seed % 3);
  const R = (p: Pt): Pt => rot(p, [500, 620], rotA);
  const bx = 150;
  const by = 500;
  const bw = 700;
  const bh = 440;
  const body = [[bx, by], [bx + bw, by], [bx + bw, by + bh], [bx, by + bh]].map((p) => R(p as Pt));
  // letter sticking out
  const letter = [[bx + 70, by - 230], [bx + bw - 90, by - 230], [bx + bw - 90, by + 60], [bx + 70, by + 60]].map((p) => R(p as Pt));
  c.accentPath(pathOf([R([bx + 70, by - 230]), R([bx + 400, by - 230]), R([bx + 400, by - 170]), R([bx + 70, by - 170])]), 0.0);
  c.poly(letter, 6);
  c.hatch(pathOf(letter), box(letter), 90 + rotA, 9, 3, 0);
  c.knock(pathOf(letter.map(([x, y]) => [x, y] as Pt)));
  c.poly(letter, 6);
  // letter text lines
  for (let i = 0; i < 6; i++) {
    const y = by - 190 + i * 38;
    const w2 = i === 0 ? 170 : 380 - ((i * 53) % 4) * 60;
    const a = R([bx + 110, y]);
    const b = R([bx + 110 + w2, y]);
    c.line(a[0], a[1], b[0], b[1], 6);
  }
  c.accentPath(pathOf([R([bx + 110, by - 214]), R([bx + 300, by - 214]), R([bx + 300, by - 196]), R([bx + 110, by - 196])]), 1);
  // envelope body (covers the letter bottom)
  c.knock(pathOf(body));
  c.poly(body, 8);
  // inner back shading visible above fold (open flap interior)
  const flapTip = R([bx + bw / 2, by - 140]);
  const flapL = R([bx, by]);
  const flapR = R([bx + bw, by]);
  // front flaps
  const mid = R([bx + bw / 2, by + bh * 0.55]);
  c.path(pathOf([R([bx, by + bh]), mid, R([bx + bw, by + bh])], false), 6);
  c.path(pathOf([flapL, mid, flapR], false), 6);
  const lowerTri = [R([bx, by + bh]), mid, R([bx + bw, by + bh])];
  c.shadeHatch(pathOf(lowerTri), box(lowerTri), 90 + rotA, 11, grad(0, by + bh * 0.55, 0, by + bh, 0.25, 1), 6.2);
  const sideL = [R([bx, by]), mid, R([bx, by + bh])];
  const sideR = [R([bx + bw, by]), mid, R([bx + bw, by + bh])];
  c.hatch(pathOf(sideL), box(sideL), 60 + rotA, 14, 3);
  c.hatch(pathOf(sideR), box(sideR), -60 + rotA, 14, 3);
  void flapTip;
  // address lines + stamp (right of body lower)
  const st = [R([bx + bw - 170, by + 40]), R([bx + bw - 60, by + 40]), R([bx + bw - 60, by + 160]), R([bx + bw - 170, by + 160])];
  c.knock(pathOf(st));
  c.poly(st, 5);
  c.path(pathOf(st.map((p) => rot(p, R([bx + bw - 115, by + 100]), 0))), 3);
  c.hatch(pathOf(st), box(st), 45 + rotA, 8, 2.6);
  // postmark: concentric circles + wavy bars
  const pc = R([bx + bw - 260, by + 110]);
  c.circle(pc[0], pc[1], 52, 4);
  c.circle(pc[0], pc[1], 38, 3);
  [0, 1, 2].forEach((i) => {
    const a = R([bx + bw - 400, by + 85 + i * 24]);
    c.path(wave(a[0], a[0] + 110, a[1], 6, 28, 0, 6), 3.6);
  });
  // wax seal
  const sealC = mid;
  c.accentCircle(sealC[0], sealC[1], 96, 1);
  const sc = [];
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const rr = 98 + (i % 2 ? 6 : -4);
    sc.push([sealC[0] + Math.cos(a) * rr, sealC[1] + Math.sin(a) * rr] as Pt);
  }
  c.knock(pathOf(sc));
  c.poly(sc, 5);
  c.circle(sealC[0], sealC[1], 66, 4);
  c.circle(sealC[0], sealC[1], 44, 3.4);
  c.path(`M${f(sealC[0] - 24)} ${f(sealC[1] + 16)}L${f(sealC[0])} ${f(sealC[1] - 22)}L${f(sealC[0] + 24)} ${f(sealC[1] + 16)}`, 5);
  c.shadeHatch(circD(sealC[0], sealC[1], 96), [sealC[0] - 100, sealC[1] - 100, sealC[0] + 100, sealC[1] + 100], 45, 9, sphereShade(sealC[0], sealC[1], 98, -0.6, -0.6, 0.35), 4);
  // shadow under envelope
  c.hatch(pathOf([R([bx + 20, by + bh + 8]), R([bx + bw + 20, by + bh + 8]), R([bx + bw + 40, by + bh + 36]), R([bx + 40, by + bh + 36])]), [bx, by + bh, bx + bw + 40, by + bh + 60], 0, 8, 3.2, 0.2);
}

function document_(c: Ctx, seed: number) {
  const r = mulberry32(seed);
  // stack of sheets
  const sheet = (x: number, y: number, w: number, h: number, rotD: number, full: boolean) => {
    const cen: Pt = [x + w / 2, y + h / 2];
    const R = (p: Pt) => rot(p, cen, rotD);
    const pts = rectPts(x, y, w, h).map(R);
    c.knock(pathOf(pts));
    c.poly(pts, 7);
    if (full) {
      // folded corner
      const fold = 96;
      const a = R([x + w - fold, y]);
      const b = R([x + w, y + fold]);
      const m = R([x + w - fold, y + fold]);
      c.knock(pathOf([R([x + w - fold, y]), R([x + w, y]), R([x + w, y + fold])]));
      c.path(pathOf([a, m, b], false), 6);
      c.shadeHatch(pathOf([a, m, b]), box([a, m, b]), 45 + rotD, 8, () => 0.8, 4);
      // heading block
      const hx = x + 70;
      const hy = y + 90;
      const bar = [R([hx, hy]), R([hx + 280, hy]), R([hx + 280, hy + 52]), R([hx, hy + 52])];
      c.solid(pathOf(bar));
      const bar2 = [R([hx, hy + 78]), R([hx + 170, hy + 78]), R([hx + 170, hy + 88]), R([hx, hy + 88])];
      c.solid(pathOf(bar2));
      c.line(...R([hx, hy + 130]), ...R([x + w - 70, hy + 130]), 4);
      // paragraphs
      let yy = hy + 175;
      for (let p = 0; p < 2; p++) {
        const lines = 4 + Math.floor(r() * 2);
        // section label
        const lab = [R([hx, yy]), R([hx + 120, yy]), R([hx + 120, yy + 14]), R([hx, yy + 14])];
        c.solid(pathOf(lab));
        yy += 36;
        for (let l = 0; l < lines; l++) {
          const len = l === lines - 1 ? (w - 140) * (0.35 + r() * 0.3) : w - 140;
          c.line(...R([hx, yy]), ...R([hx + len, yy]), 5);
          yy += 24;
        }
        yy += 22;
      }
      // signature scribble
      let d = '';
      const sx = x + w - 330;
      const sy = y + h - 160;
      for (let i = 0; i < 8; i++) d += `${i ? 'S' : 'M'}${f(sx + i * 30)} ${f(sy + (i % 2 ? -34 : 20) + r() * 14)} ${f(sx + i * 30 + 18)} ${f(sy + (i % 2 ? 6 : -18))}`;
      const mp = (s: string) => s;
      c.path(mp(d), 5);
    }
    return pts;
  };
  sheet(290, 170, 520, 790, 7, false);
  sheet(240, 150, 520, 790, 3.2, false);
  const top = sheet(205, 135, 540, 840, -1.5, true);
  // highlight and stamp
  c.accentRect(278, 255, 330, 62, 1, -1.5);
  c.accentCircle(655, 850, 84, 1);
  c.circle(655, 850, 98, 4.6);
  c.circle(655, 850, 70, 3.4);
  c.path('M622 852L645 878L692 818', 8);
  // stack shadow
  const sb = [[250, 990], [830, 990], [850, 1020], [270, 1020]] as Pt[];
  c.hatch(pathOf(sb), box(sb), 0, 8, 3.2, 0.2);
  void top;
}

/* ---------------- public ---------------- */

export function renderMotif(motif: Motif, seedStr: string): Art {
  const seed = seedOf(seedStr);
  const c = new Ctx(seed);
  switch (motif) {
    case 'horizon': horizon(c); break;
    case 'antenna': antenna(c); break;
    case 'chip': chip(c); break;
    case 'waveform': waveform(c, seed); break;
    case 'camera': camera(c); break;
    case 'compass': compass(c, seed); break;
    case 'bust': bust(c); break;
    case 'gear': gear(c, seed); break;
    case 'envelope': envelope(c, seed); break;
    case 'document': document_(c, seed); break;
  }
  return { ink: c.svg('ink'), accent: c.svg('accent') };
}
