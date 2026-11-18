/**
 * Title fitting for spines and covers, shared by the browser faces and the build-time OG renderer.
 * No DOM measuring: widths come from the Instrument Serif advance table below (em units), so
 * the layout is identical at every size and on the server.
 */

/** Advance widths (em) of Instrument Serif, generated from the font file. */
const ADV: Record<string, number> = {
  '0': 0.46, '1': 0.249, '2': 0.404, '3': 0.371, '4': 0.393, '5': 0.382, '6': 0.404, '7': 0.364, '8': 0.433, '9': 0.402,
  ' ': 0.17, A: 0.457, B: 0.478, C: 0.48, D: 0.53, E: 0.453, F: 0.408, G: 0.521, H: 0.546, I: 0.249, J: 0.3, K: 0.496,
  L: 0.413, M: 0.665, N: 0.54, O: 0.54, P: 0.466, Q: 0.54, R: 0.513, S: 0.407, T: 0.461, U: 0.536, V: 0.457, W: 0.651,
  X: 0.546, Y: 0.477, Z: 0.427, '&': 0.579, '-': 0.43, '.': 0.213, "'": 0.233, '·': 0.105, ',': 0.217, ':': 0.213, '/': 0.258,
};

export const CAP_HEIGHT = 0.72; // em
export const TITLE_TRACK = -0.005; // em, applied to every title

export function textEm(s: string, track = TITLE_TRACK): number {
  let w = 0;
  for (const ch of s) w += (ADV[ch] ?? 0.5) + track;
  return w - track;
}

export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic 0..1 from a string + salt. */
export function unit(s: string, salt = ''): number {
  return (hashStr(s + '|' + salt) % 10000) / 10000;
}

/* ---------------- cover ---------------- */

/** Cover geometry in units of cover width (W). Height = 1.85 W. Mirrors tape.css. */
export const COVER = {
  pad: 0.08,
  lineTop: 0.085, // cover-line cap top
  titleTop: 0.185,
  titleMaxH: 0.48, // max height of the title block (bottom-anchored above the art)
  innerW: 0.84,
  maxFs: 0.27,
  leading: 0.9,
  footH: 0.09, // bottom row: year + badge
  gap: 0.045, // title block -> art
  artH: 0.924, // art panel: 0.84 W wide, aspect 1 : 1.1
  artTop: 0.726, // = 1.85 - pad - footH - 0.03 - artH
} as const;

export interface CoverTitle {
  lines: string[];
  fs: number; // font size in cover widths
}

export interface CoverFit {
  innerW: number; // available width, in cover widths
  maxH: number; // max height of the title block, in cover widths
  maxFs: number;
  leading: number;
}
const VHS_FIT: CoverFit = { innerW: COVER.innerW, maxH: COVER.titleMaxH, maxFs: COVER.maxFs, leading: COVER.leading };

export function coverTitle(title: string, fit: CoverFit = VHS_FIT): CoverTitle {
  const words = title.toUpperCase().trim().split(/\s+/);
  let best: CoverTitle | null = null;
  const consider = (lines: string[]) => {
    const maxEm = Math.max(...lines.map((l) => textEm(l)));
    let fs = Math.min(fit.maxFs, fit.innerW / maxEm);
    fs = Math.min(fs, fit.maxH / (lines.length * fit.leading));
    const score = fs * (1 - 0.04 * (lines.length - 1));
    if (!best || score > best.fs * (1 - 0.04 * (best.lines.length - 1)) + 1e-6) best = { lines, fs };
  };
  consider([words.join(' ')]);
  for (let i = 1; i < words.length; i++) consider([words.slice(0, i).join(' '), words.slice(i).join(' ')]);
  for (let i = 1; i < words.length; i++)
    for (let j = i + 1; j < words.length; j++)
      consider([words.slice(0, i).join(' '), words.slice(i, j).join(' '), words.slice(j).join(' ')]);
  const out = best!;
  return { lines: out.lines, fs: Math.round(out.fs * 1000) / 1000 };
}

/* ---------------- spine ---------------- */

/** Spine geometry in units of spine width (W). Height = 6 W. Mirrors tape.css. */
export const SPINE = {
  artTop: 0.09,
  artH: 1.22, // art area: 0.09 .. 1.31 W (≈ 22% of 6 W)
  availH: 3.15, // vertical room for the title
  maxFs: 0.86,
} as const;

/** Fit a vertical title: `availH` = room along the spine, in spine widths; fs in spine widths. */
export function spineTitle(title: string, availH: number = SPINE.availH, maxFs: number = SPINE.maxFs): { text: string; fs: number } {
  const text = title.toUpperCase().trim();
  const fs = Math.min(maxFs, availH / textEm(text));
  return { text, fs: Math.round(fs * 1000) / 1000 };
}
