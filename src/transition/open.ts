/** Shelf covers fly to their reading position. List thumbnails retain the flip and tear. */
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
  bus.emit('cursor:state', { state: 'default' });
  if (reducedMotion()) return openInstant(item, shelf);
  if (document.fonts?.ready) await document.fonts.ready;

  const r = selectedRect(shelf);
  const view = mountDetail(item); // hidden, but laid out so the lines can be measured
  if (shelf.getSelectedTape()?.classList.contains('sh-box')) {
    view.el.classList.add('from-shelf');
    lockBackground(shelf, true);
    const box = view.figure.getBoundingClientRect();
    const text = view.hero.querySelector('.detail__text')!;
    hideTape(shelf);
    view.el.style.visibility = 'visible';
    const tl = gsap.timeline({ defaults: { ease: 'power3.inOut' } });
    // Fade the paper independently so the moving cover never disappears.
    const paper = document.createElement('div');
    paper.style.cssText = 'position:fixed;inset:0;background:var(--c-paper-light);z-index:-1;pointer-events:none';
    view.el.prepend(paper);
    view.el.style.backgroundColor = 'transparent';
    tl.from(paper, { opacity: 0, duration: 0.55 }, 0);
    tl.fromTo(view.figure, {
      x: r.cx - box.left - box.width / 2, y: r.cy - box.top - box.height / 2,
      scale: r.h / box.height, rotation: r.rot, transformPerspective: 1400,
    }, { x: 0, y: 0, scale: 1, rotation: -3, rotationY: -8, duration: 0.84 }, 0);
    tl.to(view.figure, { rotation: 0, rotationY: 0, duration: 0.52, ease: 'power3.out', clearProps: 'transform' }, 0.84);
    tl.from([text, view.el.querySelector('.detail__rest')], { opacity: 0, y: 18, duration: 0.54, ease: 'power2.out', clearProps: 'transform,opacity' }, 0.39);
    await done(tl);
    view.el.style.backgroundColor = '';
    paper.remove();
    finish(view, item, shelf);
    return;
  }
  const reveal = prepareReveal(view, 'tear');
  const { card, flipper } = makeFlipCard(item, r);
  const fill = makeFill();
  const from = fillAt(r);
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  document.body.append(card);
  hideTape(shelf);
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
