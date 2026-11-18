/**
 * Hover previews for the homepage tables (Experience, More projects, Vlogs). One floating "printed
 * photo" shared by every list on the page:
 *   - fine pointer: follows the cursor 24px to the right and a little above it, with a smooth lag
 *     (lerp) and a ±3° tilt from horizontal speed; stays inside the viewport (flips left at the edge)
 *   - appears with a quick scale + clip reveal (150ms), disappears in 120ms; moving between rows
 *     crossfades the picture instead of popping the card again
 *   - keyboard focus (focus-visible): pinned at the row's right edge, just above it
 *   - reduced motion: no follow, no tilt; it sits static beside the hovered row
 *   - touch: nothing here (the rows carry their own square thumbnails, see home.css)
 * Sources come from the row: data-pv-src / -kind (image | video) / -w / -h. Images are preloaded when
 * the pointer enters a table (hover intent); nothing loads before that.
 */
import { reducedMotion } from '../motion';
import './preview.css';

interface Src {
  src: string;
  kind: 'image' | 'video';
  w: number;
  h: number;
}

const MAX_W = 280;
const BASE_W = 240;
const MAX_H = 200;
const PAD = 6; // paper margin inside the border
const OFFSET = { x: 24, y: -18 }; // from the cursor
const EDGE = 10; // viewport margin

const fine = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
const srcOf = (row: HTMLElement): Src | null => {
  const src = row.dataset.pvSrc;
  if (!src) return null;
  return { src, kind: row.dataset.pvKind === 'video' ? 'video' : 'image', w: Number(row.dataset.pvW) || 4, h: Number(row.dataset.pvH) || 3 };
};

/** Media box size for an aspect: ~240 wide, never wider than 280 or taller than 200. */
function boxFor(s: Src): { w: number; h: number } {
  const a = s.h / s.w;
  let w = BASE_W;
  let h = w * a;
  if (h > MAX_H) {
    h = MAX_H;
    w = h / a;
  }
  if (h < 130 && a > 0) {
    // very wide media: let it grow a little toward the max width
    w = Math.min(MAX_W, 130 / a);
    h = w * a;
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

  /* ---------- state ---------- */
  let shown = false;
  let mode: 'follow' | 'pinned' = 'follow';
  let row: HTMLElement | null = null; // the row it belongs to
  let cur: Src | null = null;
  let box = { w: BASE_W, h: 160 };
  const target = { x: 0, y: 0 };
  const pos = { x: 0, y: 0 };
  let rot = 0;
  let raf = 0;
  let last = 0;
  let layer: HTMLElement | null = null;
  const cache = new Map<string, HTMLElement>();
  let hideTimer = 0;

  const cardW = () => box.w + PAD * 2 + 2;
  const cardH = () => box.h + PAD * 2 + 2;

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
        if (!v.videoWidth || cur?.src !== s.src) return;
        s.w = v.videoWidth;
        s.h = v.videoHeight;
        setBox(boxFor(s));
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

  function setBox(b: { w: number; h: number }) {
    box = b;
    media.style.width = `${b.w}px`;
    media.style.height = `${b.h}px`;
  }

  function swap(s: Src, instant: boolean) {
    if (cur?.src === s.src && layer) return;
    cur = { ...s };
    setBox(boxFor(cur));
    const next = layerFor(cur);
    const prev = layer;
    layer = next;
    media.append(next); // on top
    next.getAnimations().forEach((a) => a.cancel());
    if (next instanceof HTMLVideoElement) void next.play().catch(() => {});
    if (prev && prev !== next) {
      if (instant) prev.remove();
      else {
        next.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' });
        prev.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'ease-out' }).finished.then(
          () => prev !== layer && prev.remove(),
          () => {},
        );
      }
      if (prev instanceof HTMLVideoElement) prev.pause();
    }
  }

  /* ---------- placement ---------- */
  /** Follow mode: from the cursor; flips to the left of it near the right edge. */
  function fromCursor(cx: number, cy: number) {
    const vw = innerWidth, vh = innerHeight;
    let x = cx + OFFSET.x;
    if (x + cardW() > vw - EDGE) x = cx - OFFSET.x - cardW();
    let y = cy + OFFSET.y - cardH() * 0.6;
    x = Math.max(EDGE, Math.min(vw - cardW() - EDGE, x));
    y = Math.max(EDGE, Math.min(vh - cardH() - EDGE, y));
    target.x = x;
    target.y = y;
  }
  /** Pinned (keyboard focus, reduced motion): at the row's right edge, just above it (below if no room). */
  function fromRow(r: HTMLElement) {
    const q = r.getBoundingClientRect();
    const vw = innerWidth, vh = innerHeight;
    let y = q.top - cardH() - 6;
    if (y < EDGE) y = q.bottom + 6;
    target.x = Math.max(EDGE, Math.min(vw - cardW() - EDGE, q.right - cardW()));
    target.y = Math.max(EDGE, Math.min(vh - cardH() - EDGE, y));
  }

  const apply = () => {
    el.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
  };

  /* ---------- the lag loop (runs only while it has somewhere to go) ---------- */
  function tick(t: number) {
    const dt = Math.min(64, last ? t - last : 16);
    last = t;
    const k = 1 - Math.exp(-dt / 70); // ~0.2 per frame at 60fps
    const px = pos.x;
    pos.x += (target.x - pos.x) * k;
    pos.y += (target.y - pos.y) * k;
    const vx = (pos.x - px) / (dt / 16); // px per 60fps frame
    const rTarget = mode === 'follow' && !reducedMotion() ? Math.max(-3, Math.min(3, vx * 0.35)) : 0;
    rot += (rTarget - rot) * Math.min(1, k * 1.4);
    apply();
    const settled = Math.abs(target.x - pos.x) < 0.3 && Math.abs(target.y - pos.y) < 0.3 && Math.abs(rot - rTarget) < 0.05;
    if (settled && !shown) {
      raf = 0;
      last = 0;
      return;
    }
    if (settled && Math.abs(rot) < 0.05) {
      raf = 0;
      last = 0;
      return;
    }
    raf = requestAnimationFrame(tick);
  }
  const kick = () => {
    if (!raf) raf = requestAnimationFrame(tick);
  };
  const jump = () => {
    pos.x = target.x;
    pos.y = target.y;
    rot = 0;
    apply();
  };

  /* ---------- show / hide ---------- */
  function show(r: HTMLElement, how: { cx?: number; cy?: number; pinned?: boolean }) {
    const s = srcOf(r);
    if (!s) return hide();
    window.clearTimeout(hideTimer);
    const wasShown = shown;
    row = r;
    mode = how.pinned || reducedMotion() ? 'pinned' : 'follow';
    swap(s, !wasShown);
    if (mode === 'pinned') fromRow(r);
    else fromCursor(how.cx!, how.cy!);
    if (!wasShown) {
      shown = true;
      jump();
      el.classList.add('is-on');
      card.getAnimations().forEach((a) => a.cancel());
      if (reducedMotion()) card.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'linear' });
      else
        card.animate(
          [
            { opacity: 0, transform: 'scale(0.9)', clipPath: 'inset(0 0 100% 0)' },
            { opacity: 1, transform: 'scale(1)', clipPath: 'inset(0 0 0% 0)' },
          ],
          { duration: 150, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
        );
    } else if (mode === 'pinned') jump();
    else kick();
  }

  function hide() {
    if (!shown) return;
    shown = false;
    row = null;
    card.getAnimations().forEach((a) => a.cancel());
    const anim = card.animate(
      reducedMotion() ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.96)' }],
      { duration: 120, easing: 'ease-in', fill: 'forwards' },
    );
    anim.finished.then(
      () => {
        if (shown) return;
        el.classList.remove('is-on');
        anim.cancel();
        layer?.remove();
        if (layer instanceof HTMLVideoElement) layer.pause();
        layer = null;
        cur = null;
      },
      () => {},
    );
  }

  /* ---------- wiring ---------- */
  const preload = (t: HTMLElement) => {
    t.querySelectorAll<HTMLElement>('.hm-row').forEach((r) => {
      const s = srcOf(r);
      if (s?.kind === 'image') layerFor(s);
    });
  };

  for (const t of tables) {
    t.addEventListener('pointerenter', () => fine() && preload(t), { once: true });
    t.addEventListener('pointermove', (e) => {
      if (!fine() || e.pointerType !== 'mouse') return;
      const r = (e.target as Element).closest<HTMLElement>('.hm-row');
      if (!r) return hide();
      if (r !== row || mode === 'pinned' || !shown) show(r, { cx: e.clientX, cy: e.clientY });
      else if (mode === 'follow') {
        fromCursor(e.clientX, e.clientY);
        kick();
      }
    });
    t.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse') return;
      // a short grace period so moving across the gap between two lists doesn't re-pop the card
      hideTimer = window.setTimeout(hide, 40);
    });
    t.addEventListener('focusin', (e) => {
      const r = (e.target as Element).closest<HTMLElement>('.hm-row');
      if (r && r.matches(':focus-visible')) show(r, { pinned: true });
    });
    t.addEventListener('focusout', (e) => {
      const to = e.relatedTarget as Element | null;
      if (!to?.closest?.('[data-previews] .hm-row')) hide();
    });
    // leaving for the detail page: get out of the way at once
    t.addEventListener('click', hide);
  }
  // pinned previews follow their row when the page scrolls; a following one just hides
  addEventListener(
    'scroll',
    () => {
      if (!shown || !row) return;
      if (mode === 'pinned') {
        fromRow(row);
        jump();
      } else if (!row.matches(':hover')) hide();
    },
    { passive: true },
  );
  addEventListener('blur', hide);
}
