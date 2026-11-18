/**
 * Drawing kit for the room: an engraving printed as a two-colour riso.
 *  - INK layer: outlines + shading by hatching only (patterns in defs.ts). No gradients, no blur.
 *  - COLOUR layer: flat spot fills (burgundy, ochre; vermilion only for tiny highlights; book
 *    spines in their own colours, muted), offset 1–2 units from the ink = riso misregistration.
 * Units: the scene is 1760 × 1000 (layout.ts); at 1440px wide 1 unit ≈ 0.77px.
 */
import { art, color, tape } from '../../theme/tokens';

export const INK = color.ink;
export const PAPER = color.paper;

/** Mix two #rrggbb colours: t = 0 → a, t = 1 → b. */
export function mix(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

/** Riso spot inks, printed slightly lighter than the screen colour (ink on paper). */
export const SPOT = {
  burgundy: mix(color.accent, PAPER, 0.08),
  ochre: mix(tape.ochre, PAPER, 0.12),
  ochreTint: mix(tape.ochre, PAPER, 0.62), // a 40% screen of ochre: wood, cork, glow
  ochreLight: mix(tape.ochre, PAPER, 0.8),
  burgundyTint: mix(color.accent, PAPER, 0.55),
  vermilion: art.vermilion,
};

/** Spine colours sit back into the print a little. */
export const muted = (hex: string) => mix(hex, PAPER, 0.16);

/** Resolve a tape colour name or #hex. */
export const colorOf = (v: string): string => (v.startsWith('#') ? v : ((tape as Record<string, string>)[v] ?? (v === 'vermilion' ? art.vermilion : color.accent)));

export const n = (v: number) => +v.toFixed(1);

/* ---------- path builders ---------- */
export const R = (x: number, y: number, w: number, h: number) => `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`;
export const L = (...pts: number[]) => {
  let d = `M${n(pts[0])} ${n(pts[1])}`;
  for (let i = 2; i < pts.length; i += 2) d += `L${n(pts[i])} ${n(pts[i + 1])}`;
  return d;
};
export const poly = (...pts: number[]) => L(...pts) + 'Z';
export const E = (cx: number, cy: number, rx: number, ry: number) =>
  `M${n(cx - rx)} ${n(cy)}a${n(rx)} ${n(ry)} 0 1 0 ${n(2 * rx)} 0a${n(rx)} ${n(ry)} 0 1 0 ${n(-2 * rx)} 0Z`;
/** Rounded rect. */
export const RR = (x: number, y: number, w: number, h: number, r: number) =>
  `M${n(x + r)} ${n(y)}h${n(w - 2 * r)}a${r} ${r} 0 0 1 ${r} ${r}v${n(h - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${r}h${n(-(w - 2 * r))}a${r} ${r} 0 0 1 ${-r} ${-r}v${n(-(h - 2 * r))}a${r} ${r} 0 0 1 ${r} ${-r}Z`;

/* ---------- marks ---------- */
/** Ink stroke. Weights: 1.6 near outlines · 1.2 outlines · 0.9 details · 0.6 fine. */
export const ink = (d: string, w = 1.2, extra = '') => `<path d="${d}" class="k" stroke-width="${w}"${extra ? ' ' + extra : ''}/>`;
/** Hatched region (shading by line only). */
export const hatch = (d: string, pattern: Pattern, extra = '') => `<path d="${d}" fill="url(#${pattern})"${extra ? ' ' + extra : ''}/>`;
/** Flat spot colour. */
export const fill = (d: string, c: string, extra = '') => `<path d="${d}" fill="${c}"${extra ? ' ' + extra : ''}/>`;
/** Solid ink (small dark details). */
export const solid = (d: string) => `<path d="${d}" fill="${INK}"/>`;
export const text = (x: number, y: number, s: string, cls: string, extra = '') => `<text x="${n(x)}" y="${n(y)}" class="${cls}"${extra ? ' ' + extra : ''}>${s}</text>`;

export type Pattern = 'h45' | 'h45d' | 'h135' | 'x45' | 'x45d' | 'hh' | 'hhd' | 'hv' | 'stip' | 'stipd' | 'cork' | 'weave' | 'wall';

/** Repeated parallel lines across a box (e.g. wood grain, louvres). */
export function lines(x: number, y: number, w: number, h: number, step: number, dir: 'h' | 'v', wt = 0.6): string {
  let d = '';
  if (dir === 'h') for (let yy = y + step / 2; yy < y + h; yy += step) d += `M${n(x)} ${n(yy)}h${n(w)}`;
  else for (let xx = x + step / 2; xx < x + w; xx += step) d += `M${n(xx)} ${n(y)}v${n(h)}`;
  return ink(d, wt);
}

/**
 * An object: colour layer (offset = misregistration) under the ink layer. `name` identifies it for
 * interactions/animation (data-obj). `under` = its silhouette knocked out in paper first, so the
 * multiplied colour layer never lets the wall/baseboard/floor lines print through solid furniture.
 */
export const obj = (name: string, colour: string, inkLayer: string, extra = '', under = '') =>
  `<g class="obj" data-obj="${name}"${extra ? ' ' + extra : ''}>${under ? `<path class="ko" d="${under}" fill="${PAPER}"/>` : ''}<g class="c">${colour}</g><g class="i">${inkLayer}</g></g>`;
