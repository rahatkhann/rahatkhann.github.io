/** Open: flip the cover, scale it to fill the viewport, then tear the cover art open on the detail page. */
import gsap from 'gsap';
import { motion } from '../theme/tokens';
import { bus } from '../bus';
import { reducedMotion, sec } from '../motion';
import { mountDetail, type DetailView } from '../detail';
import type { Item, ShelfAPI } from '../types';
import { fillAt, hideTape, lockBackground, makeFill, makeFlipCard, pin, selectedRect, unpin } from './card';
import { prepareReveal, type RevealMode } from './reveal';

function finish(view: DetailView, item: Item, shelf: ShelfAPI) {
  unpin();
  lockBackground(shelf, true);
  view.title.focus({ preventScroll: true });
  bus.emit('detail:opened', { id: item.id });
}

const done = (tl: gsap.core.Timeline) => new Promise<void>((res) => tl.eventCallback('onComplete', res));

/** Show the detail right away (deep link, swap, reduced motion): calm reveal or plain crossfade. */
export async function openInstant(item: Item, shelf: ShelfAPI): Promise<void> {
  if (document.fonts?.ready) await document.fonts.ready;
  hideTape(shelf);
  const view = mountDetail(item);
  view.el.style.visibility = 'visible';
  const tl = gsap.timeline();
  if (reducedMotion()) {
    tl.fromTo(view.el, { opacity: 0 }, { opacity: 1, duration: motion.fadeMs / 1000, ease: 'none' });
  } else {
    const reveal = prepareReveal(view, 'calm');
    tl.fromTo(view.el, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'none' });
    tl.add(reveal.build(), 0.1);
  }
  finish(view, item, shelf);
  await done(tl);
  gsap.set(view.el, { clearProps: 'opacity' });
}

export async function openTransition(item: Item, shelf: ShelfAPI): Promise<void> {
  if (reducedMotion()) return openInstant(item, shelf);
  if (document.fonts?.ready) await document.fonts.ready;

  const r = selectedRect(shelf);
  const view = mountDetail(item); // hidden, but laid out so the lines can be measured
  const reveal = prepareReveal(view, 'tear');
  const { card, flipper } = makeFlipCard(item, r);
  const fill = makeFill();
  const from = fillAt(r);
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  document.body.append(card);
  hideTape(shelf);
  bus.emit('cursor:state', { state: 'default' });
  pin(r.cx, r.cy);
  lockBackground(shelf, true);

  return new Promise<void>((resolve) => {
    const tl = gsap.timeline({ onComplete: resolve });
    tl.to(flipper, { rotationY: 180, duration: sec(motion.flipMs), ease: 'power2.inOut' });
    tl.call(() => {
      gsap.set(fill, from);
      document.body.append(fill);
      card.remove();
    });
    tl.to(fill, {
      x: 0,
      y: 0,
      scaleX: 1.03,
      scaleY: 1.03,
      rotation: 0,
      duration: sec(motion.fillMs),
      ease: 'power3.inOut',
      immediateRender: false,
      onUpdate() {
        const p = this.progress();
        pin(r.cx + (vw / 2 - r.cx) * p, r.cy + (vh / 2 - r.cy) * p);
      },
    });
    tl.call(() => {
      view.el.style.visibility = 'visible';
      fill.remove();
      finish(view, item, shelf);
    });
    tl.add(reveal.build());
  });
}

export type { RevealMode };
