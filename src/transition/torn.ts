/**
 * Torn-paper reveal. A paper-colored sheet is laid over the cover and a growing, ragged hole reveals
 * the cover through it. A second, lighter sheet just under it, torn slightly behind, forms the pale
 * fibrous fringe.
 *
 * Drawn on a <canvas>: each frame fills the two sheets and cuts the holes as paths. The ragged edge is
 * an ellipse whose points are pushed around by a fixed 2D noise field (coarse for the shape, fine for
 * the fibres), so like a displacement map the tear grows *through* the noise instead of scaling it.
 * (It used to be SVG masks with feTurbulence + feDisplacementMap; those filters re-ran over the whole
 * cover on every frame of the reveal and cost the GPU 60-165ms a frame.)
 */
import gsap from 'gsap';
import { motion } from '../theme/tokens';

export interface Tear {
  tween: gsap.core.Tween;
  destroy(): void;
}

/* ---------- 2D value noise (smooth, fractal), 0..1 ---------- */
function hash(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
const fade = (t: number) => t * t * (3 - 2 * t);
function value(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = fade(x - x0);
  const fy = fade(y - y0);
  const a = hash(x0, y0, seed);
  const b = hash(x0 + 1, y0, seed);
  const c = hash(x0, y0 + 1, seed);
  const d = hash(x0 + 1, y0 + 1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
/** Fractal noise at (x, y) px with base frequencies (fx, fy) per px. */
function fractal(x: number, y: number, fx: number, fy: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += value(x * fx, y * fy, seed + o * 31) * amp;
    norm += amp;
    amp *= 0.5;
    fx *= 2;
    fy *= 2;
  }
  return sum / norm;
}

export function createTear(figure: HTMLElement, opts: { mobile: boolean }): Tear {
  const W0 = figure.offsetWidth;
  const H0 = figure.offsetHeight;
  const pad = opts.mobile ? 36 : 64;
  const W = W0 + pad * 2;
  const H = H0 + pad * 2;
  const cx = W / 2;
  const cy = pad + H0 * 0.42; // grows from slightly above the cover's center
  const coarse = opts.mobile ? 56 : 112; // displacement range (px) of the ragged shape
  const fine = opts.mobile ? 10 : 22; // and of the fibres
  const rMax = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) * 1.12 + coarse;
  const maxX = Math.max(cx, W - cx);
  const maxY = Math.max(cy, H - cy);
  const rx = Math.max(rMax * 0.62, maxX / Math.sqrt(Math.max(0.1, 0.85 - (maxY / rMax) ** 2)));
  const ring = opts.mobile ? 8 : 14; // fringe width

  const canvas = document.createElement('canvas');
  canvas.className = 'tear';
  canvas.setAttribute('aria-hidden', 'true');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  canvas.style.left = `${-pad}px`;
  canvas.style.top = `${-pad}px`;
  figure.append(canvas);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(dpr, dpr);

  const css = getComputedStyle(document.documentElement);
  const paper = css.getPropertyValue('--c-paper-light').trim() || '#FAF6EC';
  const fringe = mixWhite(paper, 0.7);

  /** The hole's edge at scale s (0..1) for one sheet: an ellipse displaced by the noise field. */
  const hole = (s: number, seed: number, k: number) => {
    const ax = s * rx;
    const ay = s * rMax;
    const path = new Path2D();
    if (s <= 0.0001) return path;
    // enough points to carry the fibres (≈ one per 1.5px of edge), within reason
    const perim = Math.PI * (3 * (ax + ay) - Math.sqrt((3 * ax + ay) * (ax + 3 * ay)));
    const n = Math.max(48, Math.min(4000, Math.round(perim / 1.5)));
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      const x = cx + ax * Math.cos(t);
      const y = cy + ay * Math.sin(t);
      // like feDisplacementMap: x from one channel, y from another, centred on 0
      const dx = (fractal(x, y, 0.018, 0.026, 4, seed) - 0.5) * coarse * k + (fractal(x, y, 0.42, 0.42, 2, seed + 5) - 0.5) * fine * k;
      const dy = (fractal(x, y, 0.018, 0.026, 4, seed + 97) - 0.5) * coarse * k + (fractal(x, y, 0.42, 0.42, 2, seed + 101) - 0.5) * fine * k;
      if (i === 0) path.moveTo(x + dx, y + dy);
      else path.lineTo(x + dx, y + dy);
    }
    path.closePath();
    return path;
  };
  /** A sheet: the whole area minus its hole (even-odd). */
  const sheet = (colour: string, h: Path2D) => {
    const p = new Path2D();
    p.rect(-1, -1, W + 2, H + 2);
    p.addPath(h);
    ctx.fillStyle = colour;
    ctx.fill(p, 'evenodd');
  };

  const state = { p: 0 };
  const apply = () => {
    const rA = state.p * rMax;
    const sB = Math.max(0, rA - ring * Math.min(1, state.p * 6)) / rMax;
    ctx.clearRect(0, 0, W, H);
    sheet(fringe, hole(sB, 11, 0.85)); // the pale fringe, torn slightly behind
    sheet(paper, hole(state.p, 3, 1));
  };
  apply();
  const tween = gsap.to(state, {
    p: 1,
    duration: (opts.mobile ? motion.tearMs * 0.8 : motion.tearMs) / 1000,
    ease: 'power2.out',
    onUpdate: apply,
    paused: true,
  });
  return { tween, destroy: () => canvas.remove() };
}

/** `hex` mixed toward white by t (0..1). */
function mixWhite(hex: string, t: number): string {
  const m = hex.replace('#', '');
  const v = m.length === 3 ? m.split('').map((c) => parseInt(c + c, 16)) : [0, 2, 4].map((i) => parseInt(m.slice(i, i + 2), 16));
  const [r, g, b] = v.map((c) => Math.round(c + (255 - c) * t));
  return `rgb(${r}, ${g}, ${b})`;
}
