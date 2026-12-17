/** Shared helpers for the open/close card: measuring the tape face, flipper + fill elements, locking the shelf. */
import gsap from 'gsap';
import { tapeGeom } from '../theme/tokens';
import { bus } from '../bus';
import { renderCoverBack, renderCoverFace } from '../tape';
import type { Item, ShelfAPI } from '../types';

export interface CardRect {
  cx: number;
  cy: number;
  w: number;
  h: number;
  rot: number;
}

/** Untransformed size, center and rotation of the selected tape's front cover. */
export function selectedRect(shelf: ShelfAPI): CardRect {
  const rot = shelf.selectedTilt();
  const face = shelf.getSelectedFace();
  if (face) {
    const b = face.getBoundingClientRect();
    if (b.width > 4 && b.height > 4) {
      const t = (rot * Math.PI) / 180;
      const c = Math.cos(t);
      const s = Math.abs(Math.sin(t));
      const d = c * c - s * s;
      return {
        cx: b.left + b.width / 2,
        cy: b.top + b.height / 2,
        w: (c * b.width - s * b.height) / d,
        h: (c * b.height - s * b.width) / d,
        rot,
      };
    }
  }
  const h = Math.min(window.innerHeight * 0.56, window.innerWidth * 0.7);
  return { cx: window.innerWidth / 2, cy: window.innerHeight * 0.5, w: h / tapeGeom.coverAspect, h, rot };
}

const fixedBox = (cls: string): HTMLElement => {
  const el = document.createElement('div');
  el.className = cls;
  Object.assign(el.style, { position: 'fixed', left: '0', top: '0', zIndex: 'var(--z-transition)', pointerEvents: 'none', transformOrigin: '50% 50%' });
  return el;
};

const faceBox = (child: HTMLElement, extra = ''): HTMLElement => {
  const el = document.createElement('div');
  el.style.cssText = `position:absolute;inset:0;container-type:size;backface-visibility:hidden;-webkit-backface-visibility:hidden;${extra}`;
  el.append(child);
  return el;
};

/** Card with a 3D flipper: front = shelf cover, back = plain cream. Positioned over the tape face. */
export function makeFlipCard(item: Item, r: CardRect) {
  const card = fixedBox('t-card');
  card.style.width = `${r.w}px`;
  card.style.height = `${r.h}px`;
  const persp = document.createElement('div');
  persp.style.cssText = 'position:absolute;inset:0;perspective:var(--perspective);';
  const flipper = document.createElement('div');
  flipper.style.cssText = 'position:absolute;inset:0;transform-style:preserve-3d;';
  flipper.append(
    faceBox(renderCoverFace(item, { size: 'shelf', eager: true })),
    faceBox(renderCoverBack(), 'transform:rotateY(180deg);'),
  );
  persp.append(flipper);
  card.append(persp);
  gsap.set(card, { x: r.cx - r.w / 2, y: r.cy - r.h / 2, rotation: r.rot });
  return { card, flipper };
}

/** Full-viewport plain paperLight sheet. */
export function makeFill(): HTMLElement {
  const el = fixedBox('t-fill');
  el.style.width = `${window.innerWidth}px`;
  el.style.height = `${window.innerHeight}px`;
  el.style.background = 'var(--c-paper-light)';
  el.style.willChange = 'transform';
  return el;
}

/** Transform values that make the full-viewport fill look like the card rect. */
export function fillAt(r: CardRect) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  return { x: r.cx - vw / 2, y: r.cy - vh / 2, scaleX: r.w / vw, scaleY: r.h / vh, rotation: r.rot };
}

export const pin = (x: number, y: number) => bus.emit('cursor:pin', { x, y });
export const unpin = () => bus.emit('cursor:pin', null);

/* hidden tape bookkeeping */
let hiddenTape: HTMLElement | null = null;
export function hideTape(shelf: ShelfAPI) {
  hiddenTape = shelf.getSelectedTape();
  if (hiddenTape) hiddenTape.style.visibility = 'hidden';
}
export function showTape() {
  if (hiddenTape) hiddenTape.style.visibility = '';
  hiddenTape = null;
}

/** Detail open: the page behind it (intro, bookcase, footer) inert and not scrollable. */
export function lockBackground(shelf: ShelfAPI, on: boolean) {
  shelf.setInteractive(!on);
  document.documentElement.classList.toggle('is-locked', on);
  for (const id of ['home', 'main', 'frame-footer']) {
    const el = document.getElementById(id);
    if (el) el.inert = on;
  }
}

export function focusSelectedTape(shelf: ShelfAPI) {
  const y = window.scrollY;
  shelf.focusSelected();
  if (!document.activeElement || document.activeElement === document.body) document.getElementById('shelf')?.focus({ preventScroll: true });
  if (window.scrollY !== y) window.scrollTo(0, y); // focus never moves the page
}
