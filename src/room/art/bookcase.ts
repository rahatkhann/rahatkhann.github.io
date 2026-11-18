/**
 * The bookcase: the same four shelves as the shelf view, top to bottom (site.json order),
 * each holding small versions of the real items (formats, spine colours, titles) plus a few fillers.
 */
import { E, INK, L, PAPER, R, SPOT, fill, hatch, ink, muted, n, obj, poly, solid } from './kit';
import { spineTitle } from '../../tape/titleFit';
import type { Item, ShelfConfig } from '../../types';

export const BC = {
  x: 430, // outer left
  w: 740,
  top: 160, // cornice top
  inX: 450, // interior
  inW: 700,
  inTop: 186,
  inBottom: 806,
  board: 14,
  maxItemH: 116,
};

/** Interior box of compartment i (0 = top). */
export function compartment(i: number, count = 4) {
  const total = BC.inBottom - BC.inTop - BC.board * (count - 1);
  const h = total / count;
  const top = BC.inTop + i * (h + BC.board);
  return { x: BC.inX, y: top, w: BC.inW, h, floor: top + h };
}

const isLight = (it: Item) => it.spineColor === 'cream' || it.spineColor === 'ochre';

/** One item standing on the shelf floor at x. Returns its width. */
function mini(it: Item, x: number, floor: number): { svg: string; w: number; col: string } {
  const H = BC.maxItemH * it.geom.heightF;
  const D = Math.max(8, H / it.geom.spineRatio);
  const y = floor - H;
  const body = R(x, y, D, H);
  const cx = x + D / 2;
  const fg = isLight(it) ? INK : it.object === 'vhs' ? PAPER : SPOT.ochre;
  let col = fill(body, muted(it.spineHex));
  let inkL = '';
  // vertical title, fitted like the real spines (fs in spine widths)
  const title = (avail: number, maxFs: number, cy: number, colr = fg) => {
    const t = spineTitle(it.title, avail, maxFs);
    return `<text class="t-serif" font-size="${n(t.fs * D)}" fill="${colr}" text-anchor="middle" dominant-baseline="central" transform="translate(${n(cx)} ${n(cy)}) rotate(90)">${t.text}</text>`;
  };
  switch (it.object) {
    case 'vhs': {
      col += fill(R(x + D * 0.12, y + D * 0.15, D * 0.76, H * 0.17), SPOT.ochreLight) + fill(E(cx, y + H * 0.13, D * 0.22, D * 0.22), muted(it.accentHex));
      inkL += ink(R(x + D * 0.12, y + D * 0.15, D * 0.76, H * 0.17), 0.5) + title(H / D * 0.5, 0.78, y + H * 0.52) + ink(R(x + D * 0.2, floor - H * 0.09, D * 0.6, H * 0.055), 0.6, `stroke="${fg}"`);
      break;
    }
    case 'hardcover': {
      const band = (yy: number) => `M${n(x + 0.5)} ${n(yy)}h${n(D - 1)}M${n(x + 0.5)} ${n(yy + 2.2)}h${n(D - 1)}`;
      inkL += ink(band(y + H * 0.07) + band(floor - H * 0.13), 0.7, `stroke="${fg}"`) + title(H / D * 0.55, 0.62, y + H * 0.45) + ink(R(cx - D * 0.24, floor - H * 0.085, D * 0.48, H * 0.05), 0.55, `stroke="${fg}"`);
      break;
    }
    case 'journal': {
      col += fill(R(x + D * 0.16, y + H * 0.08, D * 0.68, H * 0.52), PAPER);
      inkL += ink(R(x + D * 0.16, y + H * 0.08, D * 0.68, H * 0.52), 0.6) + title(H / D * 0.44, 0.5, y + H * 0.34, INK) + solid(R(x, y + H * 0.79, D, H * 0.035));
      break;
    }
    case 'folio': {
      inkL += title(H / D * 0.62, 0.62, y + H * 0.42, INK);
      break;
    }
    case 'postcard': {
      col += fill(R(x, y, D, H * 0.2), muted(SPOT.burgundyTint)) + fill(R(x + D * 0.16, y + H * 0.3, D * 0.68, H * 0.5), PAPER);
      inkL += ink(L(x, y + H * 0.2, x + D, y + H * 0.2), 0.9) + ink(R(x + D * 0.16, y + H * 0.3, D * 0.68, H * 0.5), 0.6) + title(H / D * 0.42, 0.4, y + H * 0.55, INK);
      break;
    }
  }
  // roundness: a hatched strip on the shaded side, then the outline
  const shade = it.object === 'vhs' || it.object === 'postcard' ? 'h45' : 'h45d';
  inkL = hatch(R(x + D * 0.76, y, D * 0.24, H), shade, 'opacity=".75"') + inkL + ink(body, 1.1);
  return { svg: inkL, col, w: D };
}

/** Untitled filler spines (cloth, bands only), slightly varied. */
function fillerSpines(x: number, floor: number, specs: [number, number, string][]): { col: string; ink: string; w: number } {
  let col = '', inkL = '', cx = x;
  for (const [h, d, c] of specs) {
    const y = floor - h;
    col += fill(R(cx, y, d, h), muted(c));
    inkL += hatch(R(cx + d * 0.7, y, d * 0.3, h), 'h45d', 'opacity=".7"') + ink(`M${n(cx + 1)} ${n(y + h * 0.1)}h${n(d - 2)}M${n(cx + 1)} ${n(floor - h * 0.12)}h${n(d - 2)}`, 0.6) + ink(R(cx, y, d, h), 1);
    cx += d + 1;
  }
  return { col, ink: inkL, w: cx - x };
}

/** One untitled book leaning on the row (rotated about its foot). */
function leaning(x: number, floor: number, c: string): { col: string; ink: string } {
  const h = 100, d = 15;
  const t = `transform="rotate(14 ${x} ${floor})"`;
  return {
    col: `<g ${t}>${fill(R(x, floor - h, d, h), muted(c))}</g>`,
    ink: `<g ${t}>${hatch(R(x + d * 0.7, floor - h, d * 0.3, h), 'h45d')}${ink(`M${x + 1} ${floor - h * 0.88}h${d - 2}M${x + 1} ${floor - h * 0.12}h${d - 2}`, 0.6, 'stroke="#C9A24E"')}${ink(R(x, floor - h, d, h), 1)}</g>` + hatch(R(x - 2, floor - 3, 30, 3), 'h45d'),
  };
}

/** A small stack of books lying flat. */
function stack(x: number, floor: number, books: [number, number, string][]): { col: string; ink: string } {
  let col = '', inkL = '', y = floor;
  for (const [w, h, c] of books) {
    const bx = x + (books[0][0] - w) / 2;
    y -= h;
    col += fill(R(bx, y, w, h), muted(c));
    inkL += hatch(R(bx, y + h * 0.6, w, h * 0.4), 'hh') + ink(R(bx, y, w, h), 1) + ink(`M${n(bx + 4)} ${n(y + 1)}v${n(h - 2)}M${n(bx + w - 4)} ${n(y + 1)}v${n(h - 2)}`, 0.5);
  }
  return { col, ink: inkL };
}

/* ---------------- fillers per shelf ---------------- */
function framedPrint(x: number, floor: number) {
  const f = R(x, floor - 70, 54, 64);
  const m = R(x + 7, floor - 63, 40, 50);
  const col = fill(f, SPOT.ochreTint) + fill(m, PAPER) + fill(`M${x + 12} ${floor - 22}l10 -16 8 9 6 -6 9 13Z`, SPOT.burgundyTint);
  const inkL =
    hatch(f, 'h45') +
    ink(f, 1.1) +
    fill(m, PAPER) +
    ink(m, 0.8) +
    ink(`M${x + 12} ${floor - 22}l10 -16 8 9 6 -6 9 13Z`, 0.7) +
    hatch(`M${x + 22} ${floor - 38}l8 9 6 -6 9 13H${x + 22}Z`, 'h45d') +
    `<circle cx="${x + 36}" cy="${floor - 50}" r="4" fill="none" stroke="${INK}" stroke-width=".7"/>` +
    ink(L(x + 27, floor - 6, x + 40, floor), 1);
  return { col, ink: inkL };
}
function succulent(x: number, floor: number) {
  const pot = poly(x, floor - 22, x + 26, floor - 22, x + 22, floor, x + 4, floor);
  let leaves = '';
  for (const [a, l] of [[-60, 14], [-30, 18], [0, 20], [30, 18], [60, 14], [-15, 12], [15, 12]]) {
    const r = (a * Math.PI) / 180, bx = x + 13, by = floor - 22;
    const tx = bx + Math.sin(r) * l, ty = by - Math.cos(r) * l;
    leaves += `M${n(bx)} ${n(by)}Q${n(bx + Math.sin(r - 0.5) * l * 0.6)} ${n(by - Math.cos(r - 0.5) * l * 0.6)} ${n(tx)} ${n(ty)}Q${n(bx + Math.sin(r + 0.5) * l * 0.6)} ${n(by - Math.cos(r + 0.5) * l * 0.6)} ${n(bx)} ${n(by)}`;
  }
  return { col: fill(pot, SPOT.ochre), ink: hatch(pot, 'h45') + ink(pot, 1) + hatch(leaves, 'stip') + ink(leaves, 0.8) };
}
function multimeter(x: number, floor: number) {
  const body = R(x, floor - 64, 38, 64);
  const col = fill(body, SPOT.ochre) + fill(R(x + 5, floor - 58, 28, 13), PAPER);
  const inkL =
    hatch(R(x + 30, floor - 64, 8, 64), 'h45') +
    ink(body, 1.1) +
    ink(R(x + 5, floor - 58, 28, 13), 0.8) +
    `<text x="${x + 19}" y="${floor - 48}" class="t-serif" font-size="9" text-anchor="middle">8.88</text>` +
    `<circle cx="${x + 19}" cy="${floor - 28}" r="9" fill="${PAPER}" stroke="${INK}" stroke-width="1"/>` +
    ink(`M${x + 19} ${floor - 28}l5 -6`, 1) +
    `<circle cx="${x + 9}" cy="${floor - 9}" r="2.6" fill="${INK}"/><circle cx="${x + 29}" cy="${floor - 9}" r="2.6" fill="${SPOT.burgundy}"/>`;
  return { col, ink: inkL };
}
function globe(x: number, floor: number) {
  const cx = x + 34, cy = floor - 54, r = 30;
  const col = fill(E(cx, cy, r, r), SPOT.ochreTint) + fill(`M${cx - 18} ${cy - 14}q10 -10 20 -2t14 12q-6 10 -18 6t-16 -16Z`, SPOT.burgundyTint) + fill(`M${cx + 2} ${cy + 8}q8 2 10 12t-8 6q-6 -8 -2 -18Z`, SPOT.burgundyTint);
  const inkL =
    hatch(`M${cx} ${cy - r}a${r} ${r} 0 0 1 0 ${2 * r}a${r * 0.4} ${r} 0 0 0 0 ${-2 * r}Z`, 'h45') +
    ink(E(cx, cy, r, r), 1.2) +
    ink(E(cx, cy, r * 0.45, r) + E(cx, cy, r * 0.82, r), 0.5) +
    ink(`M${cx - r} ${cy}h${2 * r}M${cx - r * 0.87} ${cy - 15}h${r * 1.74}M${cx - r * 0.87} ${cy + 15}h${r * 1.74}`, 0.5) +
    ink(`M${cx - 18} ${cy - 14}q10 -10 20 -2t14 12q-6 10 -18 6t-16 -16ZM${cx + 2} ${cy + 8}q8 2 10 12t-8 6q-6 -8 -2 -18Z`, 0.7) +
    ink(`M${cx - r - 5} ${cy + 8}A${r + 5} ${r + 5} 0 0 1 ${cx + r + 3} ${cy - 14}`, 1.3) + // meridian ring
    ink(L(cx, cy + r, cx, floor - 6), 1.4) +
    ink(`M${cx - 14} ${floor}q14 -10 28 0Z`, 1.2) +
    hatch(`M${cx - 14} ${floor}q14 -10 28 0Z`, 'h45d');
  return { col, ink: inkL };
}
function camcorder(x: number, floor: number) {
  const body = R(x, floor - 34, 54, 34);
  const lens = R(x + 54, floor - 28, 16, 20);
  const col = fill(body, SPOT.burgundy) + fill(lens, PAPER);
  const inkL =
    hatch(R(x, floor - 12, 54, 12), 'h45d') +
    ink(body, 1.1) +
    hatch(lens, 'hh') +
    ink(lens, 1) +
    ink(E(x + 70, floor - 18, 3, 10), 1) +
    ink(`M${x + 8} ${floor - 34}q20 -16 40 0`, 1.2) + // handle
    ink(R(x + 6, floor - 28, 14, 10), 0.8) +
    `<circle cx="${x + 44}" cy="${floor - 26}" r="2" fill="${SPOT.vermilion}"/>`;
  return { col, ink: inkL };
}
function lyingTapes(x: number, floor: number) {
  return stack(x, floor, [
    [64, 11, '#1E1A18'],
    [62, 11, '#EADFC8'],
    [64, 11, '#1E1A18'],
  ]);
}

/* ---------------- the bookcase ---------------- */
export function bookcase(shelves: ShelfConfig[], items: Item[]): string {
  const { x, w, top, inX, inW, inTop, inBottom } = BC;
  const wood = SPOT.ochreTint;
  const cornice = R(x - 14, top, w + 28, 12) + R(x - 6, top + 12, w + 12, 14);
  const posts = R(x, top + 26, 20, inBottom - top - 26) + R(x + w - 20, top + 26, 20, inBottom - top - 26);
  const plinth = R(x - 6, inBottom, w + 12, 46);
  const back = R(inX, inTop, inW, inBottom - inTop);

  let col = fill(cornice + posts + plinth, wood) + fill(back, SPOT.ochreTint);
  let inkL = hatch(back, 'x45');
  for (let px = inX + 70; px < inX + inW; px += 70) inkL += ink(L(px, inTop, px, inBottom), 0.6);

  const shelfGroups: string[] = [];
  shelves.forEach((s, i) => {
    const c = compartment(i, shelves.length);
    let sCol = '', sInk = '';
    // shadow of the board above + the inner sides
    sInk += hatch(R(c.x, c.y, c.w, 12), 'x45d') + hatch(R(c.x, c.y, 12, c.h), 'h45d') + hatch(R(c.x + c.w - 12, c.y, 12, c.h), 'h45d');
    // compose the shelf at x = 0, then centre it as one group (no dead gaps)
    const list = items.filter((it) => it.type === s.type);
    let x0 = 0, cCol = '', cInk = '', itemsCol = '', itemsInk = '';
    const add = (f: { col: string; ink: string }, width: number, gap: number) => {
      cCol += f.col;
      cInk += f.ink;
      x0 += width + gap;
    };
    let itemsW = 0, itemsX = 0;
    const putItems = () => {
      const start = (itemsX = x0);
      for (const it of list) {
        const m = mini(it, x0, c.floor);
        itemsCol += m.col;
        itemsInk += m.svg;
        x0 += m.w + (it.object === 'vhs' ? 4 : 1.5);
      }
      itemsW = x0 - start;
      x0 += 28;
    };
    const spineSet = (seed: number) =>
      fillerSpines(x0, c.floor, [
        [106, 15, seed % 2 ? '#1F2E4A' : '#6E1A2D'],
        [98, 12, '#EADFC8'],
        [110, 17, '#1E1A18'],
        [94, 13, seed % 2 ? '#B8862E' : '#1F5A3E'],
        [102, 14, '#6E1A2D'],
      ].slice(0, 3 + (seed % 3)) as [number, number, string][]);
    const putSpines = (seed: number, gap = 24) => {
      const sp = spineSet(seed);
      add({ col: sp.col, ink: sp.ink }, sp.w, 0);
      add(leaning(x0, c.floor, seed % 2 ? '#1F5A3E' : '#1F2E4A'), 26, gap);
    };
    const books3 = (seed: number) => stack(x0, c.floor, seed % 2 ? [[70, 12, '#1F5A3E'], [64, 10, '#EADFC8'], [68, 13, '#6E1A2D']] : [[66, 13, '#1F2E4A'], [70, 11, '#B8862E']]);
    // each shelf gets its own arrangement so the bookcase never looks stamped
    switch (s.type) {
      case 'me':
        putItems();
        add(framedPrint(x0, c.floor), 54, 18);
        add(succulent(x0, c.floor), 26, 34);
        add(books3(1), 70, 0);
        break;
      case 'project':
        putItems();
        putSpines(2, 34);
        add(multimeter(x0, c.floor), 38, 26);
        add(books3(0), 70, 0);
        break;
      case 'experience':
        add(books3(1), 70, 26);
        putItems();
        add(globe(x0, c.floor), 68, 26);
        putSpines(1, 0);
        break;
      default:
        putItems();
        add(lyingTapes(x0, c.floor), 64, 26);
        add(camcorder(x0, c.floor), 74, 30);
        putSpines(3, 0);
    }
    const dx = n(c.x + (c.w - x0) / 2);
    sCol += `<g transform="translate(${dx} 0)"><g class="books">${itemsCol}</g>${cCol}</g>`;
    sInk += `<g transform="translate(${dx} 0)"><g class="books" data-x="${n(dx + itemsX)}" data-w="${n(itemsW)}">${itemsInk}</g>${cInk}</g>`;
    // the board under this compartment (or the plinth), with its brass label plate
    const by = c.floor;
    const label = s.label.toUpperCase();
    const pw = Math.max(58, label.length * 7.4 + 22);
    const plate = R(x + w / 2 - pw / 2, by + 2.5, pw, 10);
    if (i < shelves.length - 1) {
      sCol += fill(R(inX, by, inW, BC.board), wood);
      sInk += hatch(R(inX, by, inW, BC.board), 'hh', 'opacity=".6"') + ink(R(inX, by, inW, BC.board), 1.3);
    }
    sCol += fill(plate, SPOT.ochre);
    sInk +=
      ink(plate, 0.9) +
      `<circle cx="${n(x + w / 2 - pw / 2 + 4)}" cy="${by + 7.5}" r="1" fill="${INK}"/><circle cx="${n(x + w / 2 + pw / 2 - 4)}" cy="${by + 7.5}" r="1" fill="${INK}"/>` +
      `<text x="${x + w / 2}" y="${by + 10.4}" class="t-cap" font-size="6.6" text-anchor="middle">${label}</text>`;
    shelfGroups.push(obj(`shelf-${s.type}`, sCol, sInk, `data-shelf="${s.type}"`));
  });

  // frame: cornice, posts, plinth (drawn last so the posts overlap the shelf ends)
  let frameInk =
    hatch(cornice, 'h45') +
    ink(R(x - 14, top, w + 28, 12), 1.5) +
    ink(R(x - 6, top + 12, w + 12, 14), 1.3) +
    ink(L(x - 6, top + 20, x + w + 6, top + 20), 0.6) +
    hatch(R(x + 14, top + 26, 6, inBottom - top - 26) + R(x + w - 20, top + 26, 6, inBottom - top - 26), 'h45d') +
    ink(posts, 1.5) +
    hatch(plinth, 'h45') +
    ink(plinth, 1.5) +
    ink(L(x - 6, inBottom + 8, x + w + 6, inBottom + 8), 0.7) +
    ink(L(x - 6, inBottom + 38, x + w + 6, inBottom + 38), 0.7);
  frameInk += hatch(R(x - 6, inBottom + 46, w + 12, 7), 'x45d'); // contact shadow on the floor
  const frameObj = obj('bookcase', `<g>${col}</g>`, inkL + frameInk.replace(/^/, ''));
  return `<g class="bookcase">${frameObj}${shelfGroups.join('')}</g>`;
}
