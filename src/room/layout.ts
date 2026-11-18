/**
 * Room layout: where every object sits in the 1600 × 1000 scene, and at what size.
 *
 * The art modules draw each object once, in its own (original) coordinates. A layout places it: the
 * object's anchor (the bottom-centre of its original drawing, see ANCHOR) moves to a target point,
 * optionally scaled about it. scene.ts wraps the object in that transform and compensates line
 * weights and hatch spacing (pinned patterns), so a scaled object prints with the same pen as the
 * rest. Feature code keeps working in the object's own coordinates (svgOrigin, clip paths, the TV
 * screen...), because those live inside the wrapper.
 *
 * Bookcase and desk are drawn to size instead (their width changes, not their scale).
 *
 * `?layout=A|B|C` picks a layout at runtime (to compare options); otherwise DEFAULT.
 */
export type LayoutId = 'A' | 'B' | 'C';

/** Original anchor of each placeable object: bottom-centre of its drawing (scene units). */
export const ANCHOR: Record<string, [number, number]> = {
  window: [216, 554],
  pendant: [236, 170],
  clock: [152, 157],
  calendar: [1267, 371],
  corkboard: [1453, 357],
  flag: [1473, 486],
  bdflag: [60, 80], // new art (drawn around the origin)
  pennant: [70, 60],
  jersey: [1288, 567],
  rug: [800, 999],
  lamp: [104, 637],
  rpi: [130, 640],
  iron: [203, 639],
  mug: [228, 639],
  laptop: [295, 640],
  scope: [400, 640],
  envelope: [357, 633],
  chair: [290, 895],
  console: [1382, 852],
  turntable: [1286, 714],
  tv: [1466, 713],
  plant: [1570, 849],
  ball: [1300, 947],
};

export interface Place {
  /** Where the anchor goes. */
  x: number;
  y: number;
  /** Uniform scale about the anchor (default 1). */
  s?: number;
}

export interface Layout {
  id: LayoutId;
  name: string;
  /** Bookcase outer left + width (interior = 20 in from each side). */
  bookcase: { x: number; w: number };
  /** Desk top left + width. */
  desk: { x: number; w: number };
  place: Record<string, Place>;
  /** Phones: the scene x the pannable view centres on at first (the hero). */
  focusX: number;
  /** Topmost art (scene y), excluding the wall and the pendant's cord: the header must clear it. */
  artTop: number;
}

const FLOOR = 840;
const DESK_TOP = 640; // desk front edge (things on the desk stand here)

/* A: desk + window left, bookcase centre, TV + wall items right. */
const A: Layout = {
  id: 'A',
  name: 'Desk + window left, bookcase centre, TV right',
  bookcase: { x: 640, w: 580 },
  desk: { x: 18, w: 602 },
  focusX: 520,
  artTop: 96,
  place: {
    window: { x: 216, y: 554 },
    clock: { x: 152, y: 166, s: 0.9 },
    pendant: { x: 520, y: 196, s: 0.9 },
    bdflag: { x: 470, y: 278 },
    pennant: { x: 560, y: 350, s: 0.95 },
    flag: { x: 530, y: 466, s: 0.72 },
    lamp: { x: 104, y: 637 },
    rpi: { x: 196, y: DESK_TOP },
    iron: { x: 268, y: 639 },
    mug: { x: 320, y: 639 },
    scope: { x: 376, y: DESK_TOP },
    laptop: { x: 512, y: DESK_TOP, s: 1.7 },
    envelope: { x: 420, y: 633 },
    chair: { x: 470, y: 895 },
    calendar: { x: 1290, y: 371 },
    corkboard: { x: 1468, y: 357 },
    jersey: { x: 1300, y: 566, s: 0.88 },
    console: { x: 1416, y: 852 },
    turntable: { x: 1308, y: 714 },
    tv: { x: 1490, y: 713, s: 1.4 },
    plant: { x: 1604, y: FLOOR + 9, s: 0.78 },
    ball: { x: 1180, y: 950, s: 0.8 },
    rug: { x: 930, y: 999, s: 0.86 },
  },
};

/* B: bookcase left, desk + window centre (the desk is the hero), TV right. */
const B: Layout = {
  id: 'B',
  name: 'Bookcase left, desk + window centre, TV right',
  bookcase: { x: 30, w: 572 },
  desk: { x: 640, w: 582 },
  focusX: 944,
  artTop: 150,
  place: {
    window: { x: 944, y: 470, s: 0.8 },
    pendant: { x: 1146, y: 196, s: 0.9 },
    bdflag: { x: 708, y: 270 },
    flag: { x: 714, y: 440, s: 0.82 },
    pennant: { x: 1150, y: 300, s: 0.95 },
    clock: { x: 1146, y: 420, s: 0.85 },
    lamp: { x: 724, y: 637 },
    iron: { x: 780, y: 639 },
    rpi: { x: 836, y: DESK_TOP },
    laptop: { x: 944, y: DESK_TOP, s: 1.7 },
    mug: { x: 1066, y: 639 },
    scope: { x: 1154, y: DESK_TOP },
    envelope: { x: 1020, y: 633 },
    chair: { x: 944, y: 895 },
    calendar: { x: 1300, y: 371 },
    corkboard: { x: 1478, y: 357 },
    jersey: { x: 1306, y: 566, s: 0.88 },
    console: { x: 1424, y: 852 },
    turntable: { x: 1314, y: 714 },
    tv: { x: 1496, y: 713, s: 1.4 },
    plant: { x: 1612, y: FLOOR + 9, s: 0.78 },
    ball: { x: 1180, y: 950, s: 0.8 },
    rug: { x: 944, y: 999, s: 0.8 },
  },
};

/* C: like A, but the window is narrower and higher, with the flags beside it. */
const C: Layout = {
  id: 'C',
  name: 'Desk + small high window left (flags beside it), bookcase centre, TV right',
  bookcase: { x: 640, w: 580 },
  desk: { x: 18, w: 602 },
  focusX: 330,
  artTop: 150,
  place: {
    window: { x: 330, y: 470, s: 0.8 },
    bdflag: { x: 96, y: 262 },
    flag: { x: 100, y: 430, s: 0.78 },
    pennant: { x: 548, y: 300, s: 0.95 },
    pendant: { x: 548, y: 196, s: 0.9 },
    clock: { x: 548, y: 430, s: 0.85 },
    lamp: { x: 100, y: 637 },
    iron: { x: 168, y: 639 },
    rpi: { x: 222, y: DESK_TOP },
    laptop: { x: 330, y: DESK_TOP, s: 1.7 },
    mug: { x: 452, y: 639 },
    scope: { x: 540, y: DESK_TOP },
    envelope: { x: 410, y: 633 },
    chair: { x: 330, y: 895 },
    calendar: { x: 1290, y: 371 },
    corkboard: { x: 1468, y: 357 },
    jersey: { x: 1300, y: 566, s: 0.88 },
    console: { x: 1416, y: 852 },
    turntable: { x: 1308, y: 714 },
    tv: { x: 1490, y: 713, s: 1.4 },
    plant: { x: 1604, y: FLOOR + 9, s: 0.78 },
    ball: { x: 1180, y: 950, s: 0.8 },
    rug: { x: 930, y: 999, s: 0.86 },
  },
};

export const LAYOUTS: Record<LayoutId, Layout> = { A, B, C };
export const DEFAULT_LAYOUT: LayoutId = 'B';

function pick(): Layout {
  try {
    const q = new URLSearchParams(location.search).get('layout')?.toUpperCase();
    if (q && q in LAYOUTS) return LAYOUTS[q as LayoutId];
  } catch {
    /* no location (pre-render) */
  }
  return LAYOUTS[DEFAULT_LAYOUT];
}

/** The active layout (fixed for the page's life). */
export const layout: Layout = pick();

/** The transform for an object, or null when it stays where it was drawn. */
export function placement(id: string): { tf: string; s: number } | null {
  const p = layout.place[id];
  const a = ANCHOR[id];
  if (!p || !a) return null;
  const s = p.s ?? 1;
  if (s === 1 && p.x === a[0] && p.y === a[1]) return null;
  const tf = s === 1 ? `translate(${p.x - a[0]} ${p.y - a[1]})` : `translate(${p.x} ${p.y}) scale(${s}) translate(${-a[0]} ${-a[1]})`;
  return { tf, s };
}

/** A point in an object's own drawing → scene coordinates (for overlays drawn in scene space). */
export function toScene(id: string, x: number, y: number): [number, number] {
  const p = layout.place[id];
  const a = ANCHOR[id];
  if (!p || !a) return [x, y];
  const s = p.s ?? 1;
  return [p.x + (x - a[0]) * s, p.y + (y - a[1]) * s];
}
export const scaleOf = (id: string): number => layout.place[id]?.s ?? 1;
