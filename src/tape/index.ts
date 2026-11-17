/**
 * Tape faces. Keep these exact signatures.
 * Shelf agent assembles the 3D box from these faces; Detail agent reuses renderCoverFace at large size.
 * Faces are plain DOM (art image from the pipeline + live text). They fill their parent box
 * (position:absolute; inset:0), size everything with container units (cqw), and set NO transform
 * on their root element. Layout numbers mirror titleFit.ts (also used by the OG renderer).
 */
import type { Item } from '../types';
import { coverTitle, spineTitle, unit } from './titleFit';
import './tape.css';

export interface CoverOpts {
  /** 'shelf' = selected tape on the shelf, 'detail' = large upright cover on the detail page */
  size: 'shelf' | 'detail';
  /** load the image eagerly (selected tape / detail) instead of lazy */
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

/** Original format badge: double-ruled box with BUILD / VLOG / WORK / ME. */
export function renderBadge(item: Item): HTMLElement {
  const b = el('span', 'tape-badge');
  b.append(el('span', 'tape-badge__word', item.badge), el('span', 'tape-badge__rk', 'RK'));
  return b;
}

/** Narrow spine: art crop at top, vertical caps title, "KHAN", badge. */
export function renderSpineFace(item: Item): HTMLElement {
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

  const t = spineTitle(item.title);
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

/** Front cover: cover line, big caps title, two-tone art, badge bottom-right. */
export function renderCoverFace(item: Item, opts: CoverOpts): HTMLElement {
  const root = el('div', `tape-cover tape-cover--${opts.size}`);
  root.style.setProperty('--accent', item.accentHex);

  const t = coverTitle(item.title);
  const title = el('span', 'tape-cover__title');
  title.style.setProperty('--fs', String(t.fs));
  for (const line of t.lines) title.append(el('span', 'tape-cover__tl', line));

  const art = el('span', 'tape-cover__art');
  const img = document.createElement('img');
  img.src = item.cover.src;
  img.srcset = item.cover.srcset;
  img.sizes = opts.size === 'detail' ? '(max-width: 720px) 80vw, 360px' : '(max-width: 720px) 36vw, 230px';
  img.alt = item.alt ?? '';
  img.width = item.cover.width;
  img.height = item.cover.height;
  img.decoding = 'async';
  img.loading = opts.eager ? 'eager' : 'lazy';
  img.draggable = false;
  art.append(img);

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

/** Plain cream-white back of the cover (shown when it flips during the open transition). */
export function renderCoverBack(): HTMLElement {
  return el('div', 'tape-back');
}
