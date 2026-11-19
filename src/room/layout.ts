/**
 * Room layout: where every object sits in the 1760 × 1000 scene, and at what size.
 *
 * The art modules draw each object once, in its own (original) coordinates. The layout places it:
 * the object's anchor (the bottom-centre of its original drawing, see ANCHOR) moves to a target
 * point, optionally scaled about it. scene.ts wraps the object in that transform and compensates
 * line weights and hatch spacing (pinned patterns), so a scaled object prints with the same pen as
 * the rest. Feature code keeps working in the object's own coordinates (svgOrigin, clip paths, the
 * TV screen...), because those live inside the wrapper.
 *
 * Bookcase and desk are drawn to size instead (their width changes, not their scale).
 *
 * Composition: the bookcase stands in the middle of the scene (= the middle of the page, under the
 * name). Left of it: the window with the two flags hung as a pair above it, the pendant, the desk
 * (the hero: the 1.7× laptop under the window), the plant on a wall shelf right of the window.
 * Right of it: calendar, corkboard, pennant, clock, jersey, the TV + turntable cabinet.
 */

/** Scene size (viewBox). The bookcase is centred on SCENE_W / 2. */
export const SCENE_W = 1760;
export const SCENE_H = 1000;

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
  backpack: [0, 0], // new art (bottom-centre at the origin)
  jersey: [1288, 567],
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
  /** Bookcase outer left + width (interior = 20 in from each side). */
  bookcase: { x: number; w: number };
  /** Desk top left + width. */
  desk: { x: number; w: number };
  /** The small wall shelf the plant stands on (scene units: left, top, width). */
  plantShelf: { x: number; y: number; w: number };
  /** The kitten's food bowl on the floor (scene units: centre x, contact y, width). */
  bowl?: { x: number; y: number; w: number };
  /** The rug, drawn to size in the floor's perspective: centre x, half its back edge, back + front y. */
  rug: { cx: number; half: number; yb: number; yf: number };
  place: Record<string, Place>;
  /** Phones: the scene x the pannable view centres on at first (the hero). */
  focusX: number;
  /** Topmost art (scene y), excluding the wall and the pendant's cord: the header must clear it. */
  artTop: number;
}

const DESK_TOP = 640; // desk front edge (things on the desk stand here)
const BOOKCASE_W = 580;
const PLANT_SHELF = { x: 470, y: 404, w: 92 };

export const layout: Layout = {
  bookcase: { x: SCENE_W / 2 - BOOKCASE_W / 2, w: BOOKCASE_W },
  desk: { x: 14, w: 570 },
  plantShelf: PLANT_SHELF,
  bowl: { x: 1424, y: 893, w: 42 }, // in front of the TV cabinet (the backpack has the wall spot)
  rug: { cx: SCENE_W / 2, half: 208, yb: 860, yf: 952 }, // ~28% wider than before, still above the footer
  focusX: 312,
  artTop: 70,
  place: {
    // left wall: the clock over the window, the pendant left of it with the pirate flag hung under it,
    // the plant right of the window
    window: { x: 312, y: 458, s: 0.72 },
    clock: { x: 312, y: 166 },
    pendant: { x: 88, y: 262, s: 0.9 },
    // the pirate flag: centred on the shade (86.1, not the cord at 88), with equal space (≈96) between
    // the shade's bottom (263) and the flag, and the flag and the desk lamp's head below it (542.5)
    flag: { x: 86.1, y: 450, s: 0.76 },
    plant: { x: PLANT_SHELF.x + PLANT_SHELF.w / 2 - 4, y: PLANT_SHELF.y + 1, s: 0.6 },
    // the desk, left → right (the laptop and chair centred under the window)
    lamp: { x: 91, y: 637, s: 0.9 },
    iron: { x: 125, y: 639, s: 0.85 },
    rpi: { x: 188, y: DESK_TOP, s: 0.9 },
    laptop: { x: 312, y: DESK_TOP, s: 1.7 },
    envelope: { x: 443, y: 631, s: 1.5 },
    mug: { x: 498, y: 639, s: 1.25 },
    scope: { x: 553, y: DESK_TOP, s: 0.9 },
    chair: { x: 312, y: 895 },
    // right wall
    calendar: { x: 1249, y: 371 },
    corkboard: { x: 1434, y: 357 },
    pennant: { x: 1630, y: 285, s: 0.95 },
    jersey: { x: 1249, y: 566, s: 0.88 },
    // centred in the open wall between the jersey (right edge 1314.4) and the TV (left edge 1522.4, the
    // antenna is above it); its cloth centred on the shirt's vertical centre (507.6)
    bdflag: { x: 1418.4, y: 541, s: 1.15 },
    // centred in the floor gap between the bookcase plinth (right edge 1176) and the TV cabinet (left
    // edge 1370), its base on the floor line (FLOOR_Y = 840)
    backpack: { x: 1274, y: 840 },
    // the media cabinet against the right edge
    console: { x: 1552, y: 852 },
    turntable: { x: 1444, y: 714 },
    tv: { x: 1626, y: 713, s: 1.4 },
    // floor
    ball: { x: 1290, y: 935, s: 0.8 },
  },
};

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
/** A scene point → an object's own drawing coordinates (the inverse of toScene). */
export function toLocal(id: string, x: number, y: number): [number, number] {
  const p = layout.place[id];
  const a = ANCHOR[id];
  if (!p || !a) return [x, y];
  const s = p.s ?? 1;
  return [a[0] + (x - p.x) / s, a[1] + (y - p.y) / s];
}
export const scaleOf = (id: string): number => layout.place[id]?.s ?? 1;
