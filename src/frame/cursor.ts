/**
 * Custom cursor: thin ink ring + dot. Over something you can open it never covers it: the ring goes,
 * a small burgundy dot sits exactly on the pointer and a little "OPEN" pill rides below-right of it
 * (flipping left / up near the screen edges).
 * Fine pointer only, not reduced-motion / forced-colors. One rAF loop that sleeps when settled.
 */
import './cursor.css';
import { bus } from '../bus';
import { finePointer, reducedMotion } from '../motion';
import { motion } from '../theme/tokens';
import type { CursorState } from '../types';

export function initCursor(root: HTMLElement): void {
  if (!finePointer() || reducedMotion() || window.matchMedia('(forced-colors: active)').matches) return;

  root.innerHTML =
    '<div class="cursor" data-state="default">' +
    '<div class="cursor__ring"></div><div class="cursor__dot"></div>' +
    '<div class="cursor__pill"><span class="cursor__label t-micro">Open</span></div></div>';
  const cursor = root.firstElementChild as HTMLElement;
  const label = cursor.querySelector('.cursor__label') as HTMLElement;
  const pill = cursor.querySelector('.cursor__pill') as HTMLElement;
  const PILL_GAP = 14;
  let pillW = 0, pillH = 18;
  const measurePill = () => {
    pillW = pill.offsetWidth;
    pillH = pill.offsetHeight || 18;
  };
  /** The pill sits below-right of the pointer; near the right / bottom edge it flips to the other side. */
  const placePill = (px: number, py: number) => {
    if (!pillW) measurePill();
    const left = px + PILL_GAP + pillW > window.innerWidth - 6;
    const up = py + PILL_GAP + pillH > window.innerHeight - 6;
    pill.style.setProperty('--px', `${left ? -PILL_GAP - pillW : PILL_GAP}px`);
    pill.style.setProperty('--py', `${up ? -PILL_GAP - pillH : PILL_GAP}px`);
  };
  document.documentElement.classList.add('has-custom-cursor');

  let tx = -100;
  let ty = -100;
  let x = tx;
  let y = ty;
  let seen = false;
  let pinned: { x: number; y: number } | null = null;
  let busState: CursorState = 'default';
  let autoHover = false;
  let outside = false;
  let raf = 0;

  /** Over labels (links, buttons, tabs) the cursor shrinks to a dot so it never covers the text. */
  const render = () => {
    const state: CursorState | 'dot' = busState === 'open' || busState === 'hidden' ? busState : autoHover ? 'dot' : busState;
    cursor.dataset.state = state;
    cursor.classList.toggle('is-away', outside || !seen);
  };

  let last = 0;
  const tick = (now: number) => {
    raf = 0;
    const gx = pinned ? pinned.x : tx;
    const gy = pinned ? pinned.y : ty;
    // time-based follow: the same feel at 60, 120 or 144Hz (~0.3 of the gap per 60fps frame)
    const dt = Math.min(50, last ? now - last : 16.7);
    last = now;
    // over an object the dot marks the exact pointer position (no follow lag)
    const k = busState === 'open' && !pinned ? 1 : 1 - Math.exp(-dt / motion.cursorFollowMs);
    x += (gx - x) * k;
    y += (gy - y) * k;
    if (Math.abs(gx - x) < 0.05 && Math.abs(gy - y) < 0.05) {
      x = gx;
      y = gy;
      last = 0;
    } else {
      raf = requestAnimationFrame(tick);
    }
    cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };
  const wake = () => {
    if (!raf) raf = requestAnimationFrame(tick);
  };

  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      tx = e.clientX;
      ty = e.clientY;
      if (!seen) {
        seen = true;
        x = tx;
        y = ty;
      }
      const t = e.target as Element | null;
      // on the homepage ours only lives over the bookcase; the intro and footer keep the native cursor
      outside = document.documentElement.dataset.view === 'home' && !t?.closest?.('#main');
      if (busState === 'open') placePill(tx, ty);
      // 3D shelf items and room objects drive their own states (OPEN disc / ring), labels get the dot
      const h = !!t?.closest?.('a, button, [role="button"], summary') && !t?.closest?.('.sh-box, [data-cursor="open"]');
      if (h !== autoHover) autoHover = h;
      render();
      wake();
    },
    { passive: true },
  );
  document.documentElement.addEventListener('mouseleave', () => {
    outside = true;
    render();
  });
  document.documentElement.addEventListener('mouseenter', () => {
    outside = false;
    render();
  });
  window.addEventListener('blur', () => {
    outside = true;
    render();
  });

  bus.on('cursor:state', ({ state, label: text }) => {
    busState = state;
    const nextLabel = text ?? 'Open';
    if (label.textContent !== nextLabel) {
      label.textContent = nextLabel;
      pillW = 0;
    }
    if (state === 'open') {
      if (!pinned) {
        x = tx;
        y = ty;
      }
      placePill(pinned ? pinned.x : tx, pinned ? pinned.y : ty);
      wake();
    }
    render();
  });
  bus.on('cursor:pin', (p) => {
    pinned = p;
    if (p && !seen) {
      seen = true;
      x = p.x;
      y = p.y;
    }
    render();
    wake();
  });
  render();
}
