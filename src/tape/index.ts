/**
 * Tape faces — STUB, owned by the Covers agent. Keep these exact signatures.
 * Shelf agent assembles the 3D box from these faces; Detail agent reuses renderCoverFace at large size.
 * Faces are plain DOM (art image from the pipeline + live text). They must fill their parent box
 * (width/height 100%) and must NOT set transforms on their root element.
 */
import type { Item } from '../types';
import './tape.css';

export interface CoverOpts {
  /** 'shelf' = selected tape on the shelf, 'detail' = large upright cover on the detail page */
  size: 'shelf' | 'detail';
  /** load the image eagerly (selected tape / detail) instead of lazy */
  eager?: boolean;
}

/** Narrow spine: art crop at top, vertical caps title, "KHAN", badge. */
export function renderSpineFace(item: Item): HTMLElement {
  const el = document.createElement('div');
  el.className = 'tape-spine';
  el.style.setProperty('--spine-bg', item.spineHex);
  el.style.setProperty('--spine-fg', item.onSpineHex);
  el.innerHTML = `<span class="tape-spine__title t-display-caps">${item.title}</span><span class="tape-spine__name">KHAN</span>${renderBadge(item).outerHTML}`;
  return el;
}

/** Front cover: cover line, big caps title, two-tone art, badge bottom-right. */
export function renderCoverFace(item: Item, _opts: CoverOpts): HTMLElement {
  const el = document.createElement('div');
  el.className = 'tape-cover';
  el.style.setProperty('--accent', item.accentHex);
  el.innerHTML = `<span class="tape-cover__line">${item.coverLineText}</span><span class="tape-cover__title t-display-caps">${item.title}</span>${renderBadge(item).outerHTML}`;
  return el;
}

/** Plain cream back of the cover (shown when it flips during the open transition). */
export function renderCoverBack(): HTMLElement {
  const el = document.createElement('div');
  el.className = 'tape-back';
  return el;
}

/** Original format badge: double-ruled box with BUILD / VLOG / WORK / ME. */
export function renderBadge(item: Item): HTMLElement {
  const el = document.createElement('span');
  el.className = 'tape-badge';
  el.textContent = item.badge;
  return el;
}
