/**
 * The family photo album: a lightbox styled like a page from a paper photo album (cream page, black
 * photo corners, a soft shadow), the ORIGINAL full-colour photo, a handwritten caption underneath.
 *
 * - ←/→ (buttons, arrow keys, or a swipe on touch) move between the photos; Esc, CLOSE or a click
 *   outside the page closes it and focus goes back to the frame that opened it.
 * - role=dialog + aria-modal, focus trapped, alt text from room.json.
 * - Lazy: this module and the full-colour photos only load when the album opens (the shown photo
 *   first, then its neighbours).
 */
import './album.css';
import { reducedMotion } from '../../motion';
import type { AlbumPhoto } from '../../types';

let open: { close: () => void } | null = null;

export function openAlbum(photos: AlbumPhoto[], start: number, back: Element | null): void {
  if (open || !photos.length) return;
  const n = photos.length;
  let idx = ((start % n) + n) % n;

  const el = document.createElement('div');
  el.className = 'album';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'album-title');
  el.innerHTML = `
    <div class="album__page">
      <h2 class="album__title t-micro" id="album-title">Family album</h2>
      <button type="button" class="album__close t-micro">Close <span aria-hidden="true">×</span></button>
      <figure class="album__fig">
        <div class="album__photo">
          <img class="album__img" alt="" decoding="async">
          <span class="album__corner album__corner--tl" aria-hidden="true"></span>
          <span class="album__corner album__corner--tr" aria-hidden="true"></span>
          <span class="album__corner album__corner--bl" aria-hidden="true"></span>
          <span class="album__corner album__corner--br" aria-hidden="true"></span>
        </div>
        <figcaption class="album__cap"></figcaption>
      </figure>
      <div class="album__nav">
        <button type="button" class="album__arrow album__prev" aria-label="Previous photo"><span aria-hidden="true">←</span></button>
        <p class="album__count t-micro" aria-live="polite"></p>
        <button type="button" class="album__arrow album__next" aria-label="Next photo"><span aria-hidden="true">→</span></button>
      </div>
    </div>`;
  const page = el.querySelector<HTMLElement>('.album__page')!;
  const photoBox = el.querySelector<HTMLElement>('.album__photo')!;
  const img = el.querySelector<HTMLImageElement>('.album__img')!;
  const cap = el.querySelector<HTMLElement>('.album__cap')!;
  const count = el.querySelector<HTMLElement>('.album__count')!;
  const prevBtn = el.querySelector<HTMLButtonElement>('.album__prev')!;
  const nextBtn = el.querySelector<HTMLButtonElement>('.album__next')!;
  if (n < 2) el.querySelector<HTMLElement>('.album__nav')!.hidden = true;

  // full-colour originals: loaded on demand, then the neighbours in the background
  const preload = (i: number) => {
    const p = photos[((i % n) + n) % n];
    if (!p.full) return;
    const im = new Image();
    if (p.fullSrcset) im.srcset = p.fullSrcset;
    im.sizes = sizes();
    im.src = p.full;
  };
  const sizes = () => '(max-width: 720px) 88vw, min(64vw, 820px)';

  let dir = 0;
  const show = (i: number) => {
    idx = ((i % n) + n) % n;
    const p = photos[idx];
    const swap = () => {
      if (p.w && p.h) {
        img.width = p.w;
        img.height = p.h;
        photoBox.style.setProperty('--ar', (p.w / p.h).toFixed(4));
      }
      img.sizes = sizes();
      if (p.fullSrcset) img.srcset = p.fullSrcset;
      else img.removeAttribute('srcset');
      img.src = p.full ?? '';
      img.alt = p.alt || p.caption;
      cap.textContent = p.caption;
      count.textContent = `${idx + 1} / ${n}`;
      photoBox.classList.remove('is-loaded');
      const done = () => photoBox.classList.add('is-loaded');
      if (img.complete && img.naturalWidth) done();
      else img.addEventListener('load', done, { once: true });
    };
    if (reducedMotion() || !dir) swap();
    else {
      // a little page-turn: the photo slides out one way and the next one in from the other
      const fig = el.querySelector<HTMLElement>('.album__fig')!;
      fig.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-dir * 24}px)` }], { duration: 140, easing: 'ease-in' }).onfinish = () => {
        swap();
        fig.animate([{ opacity: 0, transform: `translateX(${dir * 24}px)` }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.22,1,.36,1)' });
      };
    }
    preload(idx + 1);
    preload(idx - 1);
  };
  const go = (d: 1 | -1) => {
    dir = d;
    show(idx + d);
  };

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey, true);
    el.classList.add('is-leaving');
    window.setTimeout(() => el.remove(), reducedMotion() ? 0 : 200);
    open = null;
    (back as HTMLElement | SVGElement | null)?.focus?.({ preventScroll: true });
  };
  const focusables = () => [...el.querySelectorAll<HTMLElement>('button:not([disabled])')].filter((b) => b.offsetParent !== null);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === 'ArrowRight' && n > 1) {
      e.preventDefault();
      e.stopPropagation();
      go(1);
    } else if (e.key === 'ArrowLeft' && n > 1) {
      e.preventDefault();
      e.stopPropagation();
      go(-1);
    } else if (e.key === 'Tab') {
      // focus trap
      const f = focusables();
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (!el.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };
  prevBtn.addEventListener('click', () => go(-1));
  nextBtn.addEventListener('click', () => go(1));
  el.querySelector('.album__close')!.addEventListener('click', close);
  // a click outside the page (on the dimmed room) closes
  el.addEventListener('click', (e) => {
    if (!page.contains(e.target as Node)) close();
  });

  // swipe on touch: left = next, right = previous
  let sx = 0, sy = 0, tracking = false;
  page.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    tracking = true;
    sx = e.clientX;
    sy = e.clientY;
  });
  page.addEventListener('pointerup', (e) => {
    if (!tracking) return;
    tracking = false;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (n > 1 && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) go(dx < 0 ? 1 : -1);
  });
  page.addEventListener('pointercancel', () => (tracking = false));

  document.body.append(el);
  document.addEventListener('keydown', onKey, true);
  show(idx);
  requestAnimationFrame(() => el.classList.add('is-open'));
  (n > 1 ? nextBtn : el.querySelector<HTMLElement>('.album__close'))!.focus({ preventScroll: true });
  open = { close };
}

export const albumOpen = () => !!open;
