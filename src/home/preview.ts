/**
 * Hover previews for the homepage tables (More projects, Experience, Vlogs): a small "printed photo"
 * that pops up BESIDE the list (like musnom.com), not under the cursor.
 *   - wide screens: in the lane to the right of the table (home.css reserves it), 300–360px wide,
 *     vertically centred on the hovered row and clamped to the viewport
 *   - narrower screens: beside the row's title, on whichever side has more room
 *   - moving between rows slides it to the new row (transform only) and crossfades the picture;
 *     it appears with a quick fade + scale + clip reveal and disappears in 120ms
 *   - keyboard focus (focus-visible) shows it the same way; reduced motion: no slide, just a fade
 *   - touch: nothing here (rows carry their own square thumbnails, see home.css)
 * Sources: the row's data-pv-src / -kind (image | video) / -w / -h. Images preload when the pointer
 * enters a table (hover intent); nothing loads before that.
 */
import { reducedMotion } from '../motion';
import { motion } from '../theme/tokens';
import './preview.css';

interface Src {
  src: string;
  kind: 'image' | 'video';
  w: number;
  h: number;
}

const W_MIN = 300;
const W_MAX = 360;
const W_NARROW_MIN = 200; // beside the title on small windows
const H_MAX = 340; // tall images (the placeholder covers) still get ~310px wide
const GAP = 28; // table → lane
const EDGE = 16; // viewport margin
const FRAME = 6 * 2 + 2; // paper margin + border, both sides

const fine = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
const srcOf = (row: HTMLElement): Src | null => {
  const src = row.dataset.pvSrc;
  if (!src) return null;
  return { src, kind: row.dataset.pvKind === 'video' ? 'video' : 'image', w: Number(row.dataset.pvW) || 4, h: Number(row.dataset.pvH) || 3 };
};

/** Media size for an aspect at a target width (never taller than H_MAX). */
function boxFor(s: Src, w: number): { w: number; h: number } {
  const a = s.h / s.w || 0.66;
  let h = w * a;
  if (h > H_MAX) {
    h = H_MAX;
    w = h / a;
  }
  return { w: Math.round(w), h: Math.round(h) };
}

export function initPreviews(scope: HTMLElement): void {
  const tables = [...scope.querySelectorAll<HTMLElement>('[data-previews]')];
  if (!tables.length) return;

  const el = document.createElement('div');
  el.className = 'pv';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<div class="pv__card"><div class="pv__media"></div></div>';
  document.body.append(el);
  const card = el.firstElementChild as HTMLElement;
  const media = card.firstElementChild as HTMLElement;

  let shown = false;
  let row: HTMLElement | null = null;
  let cur: Src | null = null;
  let layer: HTMLElement | null = null;
  const cache = new Map<string, HTMLElement>();
  let hideTimer = 0;

  /* ---------- media layers (crossfade) ---------- */
  function layerFor(s: Src): HTMLElement {
    let n = cache.get(s.src);
    if (n) return n;
    if (s.kind === 'video') {
      const v = document.createElement('video');
      v.muted = true;
      v.loop = true;
      v.playsInline = true;
      v.preload = 'metadata';
      v.src = s.src;
      v.addEventListener('loadedmetadata', () => {
        // the build doesn't know a video's size: correct the aspect once the browser does
        if (!v.videoWidth) return;
        s.w = v.videoWidth;
        s.h = v.videoHeight;
        if (cur?.src === s.src && row) place(row, true);
      });
      n = v;
    } else {
      const img = document.createElement('img');
      img.alt = '';
      img.decoding = 'async';
      img.src = s.src;
      n = img;
    }
    n.className = 'pv__layer';
    cache.set(s.src, n);
    return n;
  }

  function swap(s: Src, instant: boolean) {
    if (cur?.src === s.src && layer) return;
    cur = s;
    const next = layerFor(s);
    const prev = layer;
    layer = next;
    media.append(next); // on top
    next.getAnimations().forEach((a) => a.cancel());
    if (next instanceof HTMLVideoElement) void next.play().catch(() => {});
    if (!prev || prev === next) return;
    if (prev instanceof HTMLVideoElement) prev.pause();
    if (instant) return prev.remove();
    const o = { duration: motion.baseMs, easing: motion.easeOutQuint };
    next.animate([{ opacity: 0 }, { opacity: 1 }], o);
    prev.animate([{ opacity: 1 }, { opacity: 0 }], o).finished.then(
      () => prev !== layer && prev.remove(),
      () => {},
    );
  }

  /* ---------- placement: one batched read, then one write ---------- */
  function place(r: HTMLElement, animate: boolean) {
    const s = cur;
    if (!s) return;
    // reads
    const vw = innerWidth, vh = innerHeight;
    const t = r.closest<HTMLElement>('[data-previews]')!.getBoundingClientRect();
    const q = r.getBoundingClientRect();
    const laneLeft = t.right + GAP;
    const lane = vw - EDGE - laneLeft;
    let x: number;
    let b: { w: number; h: number };
    if (lane >= W_MIN) {
      b = boxFor(s, Math.min(W_MAX, lane - FRAME));
      x = laneLeft;
    } else {
      // no lane: beside the title text, on the roomier side
      const title = (r.querySelector('.hm-row__title') ?? r).getBoundingClientRect();
      const right = vw - EDGE - (title.right + GAP);
      const left = title.left - GAP - EDGE;
      const room = Math.max(right, left);
      b = boxFor(s, Math.max(W_NARROW_MIN, Math.min(W_MAX, room - FRAME)));
      x = right >= left ? title.right + GAP : title.left - GAP - (b.w + FRAME);
    }
    const h = b.h + FRAME;
    const y = Math.max(EDGE, Math.min(vh - h - EDGE, q.top + q.height / 2 - h / 2));
    x = Math.max(EDGE, Math.min(vw - EDGE - (b.w + FRAME), x));
    // writes
    el.classList.toggle('is-sliding', animate && !reducedMotion());
    media.style.width = `${b.w}px`;
    media.style.height = `${b.h}px`;
    el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
  }

  /* ---------- show / hide ---------- */
  function show(r: HTMLElement) {
    const s = srcOf(r);
    if (!s) return hide();
    window.clearTimeout(hideTimer);
    if (shown && r === row) return;
    const first = !shown;
    row = r;
    shown = true;
    swap(s, first);
    place(r, !first);
    if (!first) return;
    el.classList.add('is-on');
    card.getAnimations().forEach((a) => a.cancel());
    card.animate(
      reducedMotion()
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
            { opacity: 0, transform: 'translateX(-10px) scale(0.96)', clipPath: 'inset(0 0 100% 0)' },
            { opacity: 1, transform: 'none', clipPath: 'inset(0 0 0% 0)' },
          ],
      { duration: motion.fastMs, easing: motion.easeOutQuint },
    );
  }

  function hide() {
    window.clearTimeout(hideTimer);
    if (!shown) return;
    shown = false;
    row = null;
    card.getAnimations().forEach((a) => a.cancel());
    const anim = card.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: 'ease-in', fill: 'forwards' });
    anim.finished.then(
      () => {
        if (shown) return;
        el.classList.remove('is-on', 'is-sliding');
        anim.cancel();
        if (layer instanceof HTMLVideoElement) layer.pause();
        layer?.remove();
        layer = null;
        cur = null;
      },
      () => {},
    );
  }

  /* ---------- wiring ---------- */
  const preload = (t: HTMLElement) =>
    t.querySelectorAll<HTMLElement>('.hm-row').forEach((r) => {
      const s = srcOf(r);
      if (s?.kind === 'image') layerFor(s);
    });

  for (const t of tables) {
    t.addEventListener('pointerenter', () => fine() && preload(t), { once: true });
    t.addEventListener('pointerover', (e) => {
      if (!fine() || e.pointerType !== 'mouse') return;
      const r = (e.target as Element).closest<HTMLElement>('.hm-row');
      if (r) show(r);
      else hideTimer = window.setTimeout(hide, 60); // the header row
    });
    t.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse') return;
      hideTimer = window.setTimeout(hide, 60); // grace: moving between two lists doesn't re-pop it
    });
    t.addEventListener('focusin', (e) => {
      const r = (e.target as Element).closest<HTMLElement>('.hm-row');
      if (r?.matches(':focus-visible')) show(r);
    });
    t.addEventListener('focusout', (e) => {
      const to = e.relatedTarget as Element | null;
      if (!to?.closest?.('[data-previews] .hm-row')) hide();
    });
    t.addEventListener('click', hide); // leaving for the detail page: out of the way at once
  }
  // keep it beside its row while the page scrolls or resizes (one placement per frame)
  let queued = 0;
  const follow = () => {
    if (!shown || !row || queued) return;
    queued = requestAnimationFrame(() => {
      queued = 0;
      if (shown && row) place(row, false);
    });
  };
  addEventListener('scroll', follow, { passive: true });
  addEventListener('resize', follow);
  addEventListener('blur', hide);
}
