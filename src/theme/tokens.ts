/**
 * THE single source of design tokens.
 * - `npm run theme` generates src/theme/tokens.css (CSS custom properties) from this file.
 * - The build-time cover pipeline (scripts/content) imports colors from here too.
 * Never hard-code colors, spacing, type sizes or durations elsewhere — reference these.
 */

export const color = {
  paper: '#F4EDDD', // shelf page background
  paperLight: '#FAF6EC', // detail page background + back of the cover card
  ink: '#1A1412', // warm near-black text
  inkMuted: '#5C514B', // secondary text (6.6:1 on paper, AA)
  rule: '#1A1412', // thin 1px borders
  accent: '#6E1A2D', // burgundy: logotype, active tab, cursor disc, kickers, outlined buttons, focus
  accentHover: '#561322',
  onAccent: '#F4EDDD', // text on burgundy (9.7:1)
  shadow: '26, 20, 18', // rgb triplet of ink, for rgba() shadows
} as const;

/** Spine / cover base colors. Items reference these by name in `spineColor`. */
export const tape = {
  cream: '#EADFC8',
  ink: '#1E1A18',
  navy: '#1F2E4A',
  burgundy: '#6E1A2D',
  forest: '#1F5A3E',
  ochre: '#B8862E',
} as const;

/** Art-only accent (never used for text). */
export const art = {
  vermilion: '#D9482E',
} as const;

/** Foil stamping on cloth bindings (decorative, large text only). */
export const foil = {
  gold: '#C9A24E',
  goldLight: '#E2C47F',
  blind: 'rgba(26, 20, 18, 0.55)', // blind/ink stamp on light cloth
} as const;

export type TapeColorName = keyof typeof tape;
export type AccentColorName = TapeColorName | keyof typeof art;

/** Text color to use on top of each tape color (all pass AA). */
export const onTape: Record<TapeColorName, string> = {
  cream: color.ink,
  ink: '#EADFC8',
  navy: '#EADFC8',
  burgundy: '#F4EDDD',
  forest: '#EADFC8',
  ochre: color.ink,
};

/** Spacing scale (px). Use --space-1 … --space-10 only. */
export const space = [4, 8, 12, 16, 24, 32, 48, 64, 96, 128] as const;

/** Type scale. */
export const font = {
  display: `'Instrument Serif', 'Times New Roman', serif`, // condensed caps: spines, covers
  serif: `'Newsreader Variable', 'Newsreader', Georgia, serif`, // titles + body
  sans: `'Instrument Sans Variable', 'Instrument Sans', 'Helvetica Neue', Arial, sans-serif`, // UI labels
} as const;

export const fontSize = {
  micro: '12px', // footer, meta
  label: '12px', // buttons, filters, header corners, kickers
  bodySm: '14px',
  body: '17px',
  lede: '20px',
  h3: '30px', // title under the selected tape
  h2: '40px',
  display: 'clamp(48px, 5.4vw, 80px)', // detail title
} as const;

export const tracking = {
  label: '0.12em',
  logo: '0.02em',
  wide: '0.22em', // tiny line under the logotype
} as const;

export const leading = {
  display: '0.95',
  tight: '1.1',
  body: '1.55',
} as const;

/**
 * Motion. One set of durations + easings for the whole site (CSS vars via gen-theme; GSAP names for
 * timelines). Entrances ease out (quint), camera moves ease in-out (cubic), physics use the spring.
 */
export const motion = {
  fastMs: 160,
  baseMs: 280,
  slowMs: 600,
  zoomMs: 750,
  easeOutQuint: 'cubic-bezier(0.22, 1, 0.36, 1)',
  easeInOutCubic: 'cubic-bezier(0.65, 0, 0.35, 1)',
  gsapOutQuint: 'quint.out',
  gsapInOutCubic: 'cubic.inOut',
  /** Gentle spring (shelf wobble, hanging things): stiffness, damping, mass. */
  spring: { stiffness: 170, damping: 18, mass: 1 },
  easeOutExpo: 'cubic-bezier(0.16, 1, 0.3, 1)',
  easeInOut: 'cubic-bezier(0.65, 0, 0.35, 1)',
  gsapOutExpo: 'expo.out',
  gsapInOut: 'power3.inOut',
  shelfMs: 650, // slide + rotate between tapes
  flipMs: 400, // cover flips to its cream back
  fillMs: 550, // card scales to fill viewport
  tearMs: 700, // torn-paper reveal
  textRiseMs: 700,
  staggerMs: 60,
  fadeMs: 200, // reduced-motion crossfades
  /** Cursor follow time constant (ms): ~0.3 of the gap per 60fps frame. */
  cursorFollowMs: 47,
} as const;

/** Tape geometry (ratios are width:height). */
export const tapeGeom = {
  spineRatio: 6, // spine height = width * 6 (matches reference)
  coverAspect: 1.85, // cover height = width * 1.85
  coverToSpine: 3.25, // cover width = spine width * 3.25
  gap: 0.2, // gap between spines as a fraction of spine width
  selectedTiltDeg: -3.5,
  selectedLiftPx: 14,
  selectedScale: 1.06,
  wobbleMaxDeg: 4,
  springK: 180,
  springC: 16,
  perspectivePx: 1800,
  radiusPx: 3,
} as const;

export const layout = {
  framePad: '32px', // header/footer distance from viewport edges (desktop)
  framePadMobile: '16px',
  tapTarget: '44px',
  detailColumn: '40%',
  maxText: '34rem',
} as const;

export const z = {
  shelf: 1,
  frame: 10,
  detail: 20,
  transition: 30,
  header: 40, // header stays above the transition card (as in the reference)
  cursor: 100,
  skip: 200,
} as const;

export const breakpoints = {
  mobile: 720, // px; below this the mobile layout applies
} as const;
