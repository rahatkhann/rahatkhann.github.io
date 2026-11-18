/**
 * Room feature: navigation. Owner: welcome + navigation workstream.
 * The shelves on the bookcase (whole row = hit area; a book = that shelf with the book selected) and
 * the room ⇄ shelf zoom that the router drives through RoomAPI.
 * TODO (welcome + navigation workstream): the real zoom (≈700ms expo.out, the bookcase row lands on
 * the shelf view's row, then crossfade), book wiggle on hover, Room guide, print-in intro.
 */
import gsap from 'gsap';
import { bus } from '../../bus';
import { motion } from '../../theme/tokens';
import { reducedMotion, sec } from '../../motion';
import type { ItemType } from '../../types';
import type { RoomCtx, ZoomImpl } from '../ctx';

export function init(ctx: RoomCtx): ZoomImpl {
  for (const s of ctx.content.site.shelves) {
    ctx.register({
      id: `shelf-${s.type}`,
      aria: `${s.label} shelf: open it`,
      act: ({ target }) => {
        const book = target?.closest<SVGElement>('[data-book]')?.dataset.book;
        bus.emit('nav:go', { to: 'shelf', type: s.type as ItemType, select: book });
      },
    });
  }
  // placeholder transitions (crossfades) until the real zoom lands
  const crossfade = (from: HTMLElement, to: HTMLElement) =>
    new Promise<void>((res) => {
      const d = reducedMotion() ? sec(motion.fadeMs) : 0.45;
      gsap.set(to, { opacity: 0 });
      gsap.to(from, { opacity: 0, duration: d, ease: 'power1.out' });
      gsap.to(to, { opacity: 1, duration: d, ease: 'power1.out', onComplete: res });
    });
  return {
    zoomIn: (_type, shelfEl) => crossfade(ctx.root, shelfEl),
    zoomOut: (_type, shelfEl) => {
      ctx.root.classList.remove('is-offstage');
      return crossfade(shelfEl, ctx.root);
    },
  };
}
