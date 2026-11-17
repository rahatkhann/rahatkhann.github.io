/** Intra-detail navigation ("Next tape"): fade the current page, mount the next one with a calm reveal. */
import gsap from 'gsap';
import { motion } from '../theme/tokens';
import { bus } from '../bus';
import { reducedMotion } from '../motion';
import { currentView, mountDetail } from '../detail';
import type { Item, ShelfAPI } from '../types';
import { prepareReveal } from './reveal';
import { hideTape, showTape } from './card';

export async function swapDetail(item: Item, shelf: ShelfAPI): Promise<void> {
  const old = currentView();
  if (old)
    await new Promise<void>((res) =>
      gsap.to(old.el.children, { opacity: 0, duration: motion.fadeMs / 1000, ease: 'none', onComplete: () => res() }),
    );
  showTape();
  await shelf.selectById(item.id, { instant: true });
  hideTape(shelf);
  if (document.fonts?.ready) await document.fonts.ready;
  const view = mountDetail(item);
  view.el.style.visibility = 'visible';
  if (!reducedMotion()) prepareReveal(view, 'calm').build();
  else gsap.fromTo(view.el, { opacity: 0 }, { opacity: 1, duration: motion.fadeMs / 1000, clearProps: 'opacity' });
  view.title.focus({ preventScroll: true });
  bus.emit('detail:opened', { id: item.id });
}
