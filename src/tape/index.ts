/**
 * Object faces: the spine and the front cover of every physical format on the bookcase.
 *   vhs        tape sleeve (the original)
 *   hardcover  quarter-bound book: bookcloth spine + printed paper boards
 *   journal    clothbound field journal: label plate + elastic band
 *   folio      slim manila folio with a string-and-button closure
 *   postcard   postcard box: lid, stamp, postmark
 * Faces fill their parent (position:absolute; inset:0), size everything in container units (cqw/cqh)
 * and set NO transform on their root, so the shelf can build 3D boxes from them and the detail page /
 * transition can reuse the cover at any size. Layout numbers for VHS mirror titleFit.ts (+ OG renderer).
 */
import type { Item } from '../types';
import { coverTitle, spineTitle, unit, type CoverFit } from './titleFit';
import './tape.css';
import './objects.css';

export interface CoverOpts {
  /** 'shelf' = selected item on the shelf, 'detail' = large upright cover on the detail page */
  size: 'shelf' | 'detail';
  /** load the image eagerly (selected item / detail) instead of lazy */
  eager?: boolean;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

/** Deterministic tiny lightness shift per item so a row of same-colour spines never looks stamped. */
function tint(hex: string, id: string): string {
  const k = (unit(id, 'tint') - 0.5) * 0.12; // -6% .. +6%
  const ch = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const out = ch.map((c) => Math.max(0, Math.min(255, Math.round(k >= 0 ? c + (255 - c) * k : c * (1 + k)))));
  return `rgb(${out[0]} ${out[1]} ${out[2]})`;
}

/** Light cloths get blind (ink) stamping, dark cloths get gold foil. */
const isLight = (item: Item) => item.spineColor === 'cream' || item.spineColor === 'ochre';

/** Cover height / width for an item (all formats). */
export const coverAspect = (item: Item): number => item.geom?.coverAspect ?? 1.85;

/** Original VHS format badge: double-ruled box with BUILD / VLOG / WORK / ME. */
export function renderBadge(item: Item): HTMLElement {
  const b = el('span', 'tape-badge');
  b.append(el('span', 'tape-badge__word', item.badge), el('span', 'tape-badge__rk', 'RK'));
  return b;
}

/** Publisher mark for books: a boxed "RK". */
function rkMark(cls = ''): HTMLElement {
  const m = el('span', `rk-mark ${cls}`);
  m.append(el('span', 'rk-mark__in', 'RK'));
  return m;
}

function artImg(item: Item, opts: CoverOpts, sizes: string): HTMLImageElement {
  const img = document.createElement('img');
  img.src = item.cover.src;
  img.srcset = item.cover.srcset;
  img.sizes = sizes;
  img.alt = item.alt ?? '';
  img.width = item.cover.width;
  img.height = item.cover.height;
  img.decoding = 'async';
  img.loading = opts.eager ? 'eager' : 'lazy';
  img.draggable = false;
  return img;
}

function titleLines(item: Item, fit: CoverFit, cls: string): HTMLElement {
  const t = coverTitle(item.spineTitle || item.title, fit);
  const title = el('span', cls);
  title.style.setProperty('--fs', String(t.fs));
  for (const line of t.lines) title.append(el('span', 'obj-tl', line));
  return title;
}

function verticalTitle(item: Item, avail: number, maxFs: number, cls: string): HTMLElement {
  const t = spineTitle(item.spineTitle || item.title, avail, maxFs);
  const title = el('span', cls, t.text);
  title.style.setProperty('--fs', String(t.fs));
  return title;
}

/* =============================================================== spines */

export function renderSpineFace(item: Item): HTMLElement {
  switch (item.object) {
    case 'hardcover':
      return hardcoverSpine(item);
    case 'journal':
      return journalSpine(item);
    case 'folio':
      return folioSpine(item);
    case 'postcard':
      return postcardSpine(item);
    default:
      return vhsSpine(item);
  }
}

function vhsSpine(item: Item): HTMLElement {
  const root = el('div', 'tape-spine');
  root.style.setProperty('--spine-bg', tint(item.spineHex, item.id));
  root.style.setProperty('--spine-fg', item.onSpineHex);

  const art = el('span', 'tape-spine__art');
  const img = document.createElement('img');
  img.src = item.spineArt.src;
  img.alt = '';
  img.width = item.spineArt.width;
  img.height = item.spineArt.height;
  img.decoding = 'async';
  img.draggable = false;
  art.append(img);

  const t = spineTitle(item.spineTitle || item.title);
  const titleBox = el('span', 'tape-spine__titlebox');
  const title = el('span', 'tape-spine__title', t.text);
  title.style.setProperty('--fs', String(t.fs));
  // slight, deterministic nudge so letters don't sit on exactly the same line on every spine
  title.style.setProperty('--nudge', `${((unit(item.id, 'nudge') - 0.5) * 2).toFixed(2)}cqh`);
  titleBox.append(title);

  root.append(art, el('span', 'tape-spine__rule'), titleBox, el('span', 'tape-spine__name', 'KHAN'), renderBadge(item));
  root.append(el('span', 'tape-spine__wear'));
  return root;
}

/** Shared cloth base for books/journals. */
function cloth(cls: string, item: Item): HTMLElement {
  const root = el('div', `obj-cloth ${cls}${isLight(item) ? ' is-light' : ''}`);
  root.style.setProperty('--cloth', tint(item.spineHex, item.id));
  root.style.setProperty('--ink-on', item.onSpineHex);
  return root;
}

function hardcoverSpine(item: Item): HTMLElement {
  const r = item.geom.spineRatio;
  const root = cloth('bk-spine', item);
  const box = el('span', 'bk-spine__titlebox');
  // title runs between the foil bands: 63% of the height, expressed in spine widths
  box.append(verticalTitle(item, 0.6 * r, 0.6, 'bk-spine__title'));
  root.append(
    el('span', 'bk-band bk-band--top'),
    box,
    el('span', 'bk-spine__name', 'KHAN'),
    el('span', 'bk-band bk-band--bottom'),
    rkMark('bk-spine__rk'),
    el('span', 'obj-round'),
    el('span', 'obj-wear'),
  );
  return root;
}

function journalSpine(item: Item): HTMLElement {
  const r = item.geom.spineRatio;
  const root = cloth('jr-spine', item);
  const plate = el('span', 'jr-plate jr-plate--spine');
  plate.append(verticalTitle(item, 0.44 * r, 0.5, 'jr-spine__title'));
  root.append(plate, el('span', 'jr-spine__name', 'KHAN'), el('span', 'jr-elastic'), rkMark('jr-spine__rk'), el('span', 'obj-round obj-round--soft'), el('span', 'obj-wear'));
  return root;
}

function folioSpine(item: Item): HTMLElement {
  const r = item.geom.spineRatio;
  const root = el('div', 'fo-spine');
  root.style.setProperty('--card', tint(item.spineHex, item.id));
  root.append(verticalTitle(item, 0.66 * r, 0.62, 'fo-spine__title'), el('span', 'fo-spine__rk', 'RK'), el('span', 'obj-wear'));
  return root;
}

function postcardSpine(item: Item): HTMLElement {
  const r = item.geom.spineRatio;
  const root = el('div', 'pc-spine');
  root.style.setProperty('--box', tint(item.spineHex, item.id));
  const label = el('span', 'pc-label pc-label--spine');
  label.append(verticalTitle(item, 0.46 * r, 0.42, 'pc-spine__title'));
  root.append(el('span', 'pc-lid'), label, el('span', 'pc-spine__name', 'KHAN'), el('span', 'obj-wear'));
  return root;
}

/* =============================================================== covers */

export function renderCoverFace(item: Item, opts: CoverOpts): HTMLElement {
  switch (item.object) {
    case 'hardcover':
      return hardcoverCover(item, opts);
    case 'journal':
      return journalCover(item, opts);
    case 'folio':
      return folioCover(item, opts);
    case 'postcard':
      return postcardCover(item, opts);
    default:
      return vhsCover(item, opts);
  }
}

const SIZES = (opts: CoverOpts, detail: string, shelf: string) => (opts.size === 'detail' ? detail : shelf);

function vhsCover(item: Item, opts: CoverOpts): HTMLElement {
  const root = el('div', `tape-cover tape-cover--${opts.size}`);
  root.style.setProperty('--accent', item.accentHex);

  const t = coverTitle(item.spineTitle || item.title);
  const title = el('span', 'tape-cover__title');
  title.style.setProperty('--fs', String(t.fs));
  for (const line of t.lines) title.append(el('span', 'tape-cover__tl', line));

  const art = el('span', 'tape-cover__art');
  art.append(artImg(item, opts, SIZES(opts, '(max-width: 720px) 80vw, 360px', '(max-width: 720px) 36vw, 230px')));

  root.append(
    el('span', 'tape-cover__line', item.coverLineText),
    el('span', 'tape-cover__rule'),
    title,
    art,
    el('span', 'tape-cover__year', item.year),
    renderBadge(item),
    el('span', 'tape-cover__wear'),
  );
  return root;
}

/** Quarter-bound hardcover: bookcloth spine wraps onto the front, printed paper board. */
function hardcoverCover(item: Item, opts: CoverOpts): HTMLElement {
  const root = el('div', `bk-cover${isLight(item) ? ' is-light' : ''}`);
  root.style.setProperty('--cloth', tint(item.spineHex, item.id));
  root.style.setProperty('--accent', item.accentHex);
  const paper = el('span', 'bk-cover__paper');
  const art = el('span', 'bk-cover__art');
  art.append(artImg(item, opts, SIZES(opts, '(max-width: 720px) 70vw, 360px', '(max-width: 720px) 40vw, 260px')));
  paper.append(
    el('span', 'bk-cover__line', item.coverLineText),
    el('span', 'bk-cover__rule'),
    titleLines(item, { innerW: 0.72, maxH: 0.36, maxFs: 0.24, leading: 0.9 }, 'bk-cover__title'),
    art,
    el('span', 'bk-cover__year', item.year),
    rkMark('bk-cover__rk'),
  );
  root.append(el('span', 'bk-cover__cloth'), el('span', 'bk-cover__hinge'), paper, el('span', 'tape-cover__wear'));
  return root;
}

/** Clothbound field journal: cloth board, pasted label plate, elastic band. */
function journalCover(item: Item, opts: CoverOpts): HTMLElement {
  const root = cloth('jr-cover', item);
  root.style.setProperty('--accent', item.accentHex);
  const plate = el('span', 'jr-plate jr-plate--cover');
  const art = el('span', 'jr-cover__art');
  art.append(artImg(item, opts, SIZES(opts, '(max-width: 720px) 50vw, 240px', '(max-width: 720px) 30vw, 160px')));
  plate.append(
    el('span', 'jr-cover__line', item.coverLineText),
    el('span', 'jr-cover__rule'),
    titleLines(item, { innerW: 0.6, maxH: 0.26, maxFs: 0.17, leading: 0.9 }, 'jr-cover__title'),
    art,
    el('span', 'jr-cover__year', item.year),
  );
  root.append(plate, el('span', 'jr-elastic'), rkMark('jr-cover__rk'), el('span', 'obj-wear obj-wear--cover'));
  return root;
}

/** Slim manila folio with a printed panel and a string-and-button closure. */
function folioCover(item: Item, opts: CoverOpts): HTMLElement {
  const root = el('div', 'fo-cover');
  root.style.setProperty('--card', tint(item.spineHex, item.id));
  root.style.setProperty('--accent', item.accentHex);
  const panel = el('span', 'fo-cover__panel');
  const art = el('span', 'fo-cover__art');
  art.append(artImg(item, opts, SIZES(opts, '(max-width: 720px) 60vw, 300px', '(max-width: 720px) 34vw, 200px')));
  panel.append(
    el('span', 'fo-cover__line', item.coverLineText),
    el('span', 'fo-cover__rule'),
    titleLines(item, { innerW: 0.7, maxH: 0.3, maxFs: 0.2, leading: 0.9 }, 'fo-cover__title'),
    art,
    el('span', 'fo-cover__year', item.year),
    rkMark('fo-cover__rk'),
  );
  const tie = el('span', 'fo-tie');
  tie.append(el('span', 'fo-tie__button'), el('span', 'fo-tie__string'));
  root.append(panel, tie, el('span', 'obj-wear obj-wear--cover'));
  return root;
}

/** Postcard box: lid on top, the front is a postcard with stamp + postmark. */
function postcardCover(item: Item, opts: CoverOpts): HTMLElement {
  const root = el('div', 'pc-cover');
  root.style.setProperty('--box', tint(item.spineHex, item.id));
  root.style.setProperty('--accent', item.accentHex);
  const card = el('span', 'pc-card');
  const stamp = el('span', 'pc-stamp');
  stamp.append(artImg(item, opts, SIZES(opts, '(max-width: 720px) 30vw, 160px', '(max-width: 720px) 20vw, 100px')));
  const lines = el('span', 'pc-address');
  for (let i = 0; i < 3; i++) lines.append(el('span', 'pc-address__line'));
  card.append(
    el('span', 'pc-card__line', item.coverLineText),
    stamp,
    el('span', 'pc-postmark'),
    titleLines(item, { innerW: 0.62, maxH: 0.42, maxFs: 0.2, leading: 0.9 }, 'pc-card__title'),
    lines,
    rkMark('pc-card__rk'),
  );
  root.append(el('span', 'pc-lid'), card, el('span', 'obj-wear obj-wear--cover'));
  return root;
}

/** Plain cream-white back of the cover (shown when it flips during the open transition). */
export function renderCoverBack(): HTMLElement {
  return el('div', 'tape-back');
}
