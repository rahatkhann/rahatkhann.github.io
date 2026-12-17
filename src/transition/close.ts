/** Close: fade content, shrink a paper card back into the tape, flip it to its front, restore the shelf. */
import gsap from 'gsap';
import { motion } from '../theme/tokens';
import { bus } from '../bus';
import { reducedMotion, sec } from '../motion';
import { currentView, unmountDetail } from '../detail';
import type { ShelfAPI } from '../types';
import { fillAt, focusSelectedTape, lockBackground, makeFill, makeFlipCard, pin, selectedRect, showTape, unpin } from './card';

export async function closeTransition(shelf: ShelfAPI): Promise<void> {
  const view = currentView();
  const id = view?.item.id ?? shelf.selectedId() ?? '';
  lockBackground(shelf, false);
  shelf.setInteractive(false);

  const finish = () => {
    unmountDetail();
    showTape();
    unpin();
    shelf.setInteractive(true);
    focusSelectedTape(shelf);
    bus.emit('detail:closed', { id });
  };

  if (!view) return finish();

  if (reducedMotion()) {
    return new Promise<void>((res) =>
      gsap.to(view.el, { opacity: 0, duration: motion.fadeMs / 1000, ease: 'none', onComplete: () => (finish(), res()) }),
    );
  }

  const item = view.item;
  const r = selectedRect(shelf);
  if (view.el.classList.contains('from-shelf')) {
    const box = view.figure.getBoundingClientRect();
    const tl = gsap.timeline();
    if (box.bottom > 0 && box.top < innerHeight) {
      tl.to(view.figure, {
        x: r.cx - box.left - box.width / 2, y: r.cy - box.top - box.height / 2,
        scale: r.h / box.height, rotation: r.rot, duration: 0.64, ease: 'power3.inOut',
      }, 0);
      tl.to([view.hero.querySelector('.detail__text'), view.el.querySelector('.detail__rest')], { opacity: 0, duration: 0.23 }, 0);
      tl.to(view.el, { backgroundColor: 'transparent', duration: 0.46 }, 0.18);
    } else {
      showTape();
      tl.to(view.el, { opacity: 0, duration: 0.32 });
    }
    await tl;
    return finish();
  }
  const to = fillAt(r);
  const { card, flipper } = makeFlipCard(item, r);
  const fill = makeFill();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  gsap.set(fill, { x: 0, y: 0, scale: 1.03 });
  gsap.set(flipper, { rotationY: 180 });
  gsap.set(card, { autoAlpha: 0 });

  return new Promise<void>((resolve) => {
    const tl = gsap.timeline({
      onComplete: () => {
        card.remove();
        fill.remove();
        finish();
        resolve();
      },
    });
    // 1. content fades, the paper sheet takes over
    tl.to(view.el.children, { opacity: 0, duration: motion.fadeMs / 1000, ease: 'power1.out' });
    tl.call(() => {
      document.body.append(fill);
      unmountDetail();
      pin(vw / 2, vh / 2);
    });
    // 2. shrink back into the tape, regaining its tilt
    tl.to(fill, {
      x: to.x,
      y: to.y,
      scaleX: to.scaleX,
      scaleY: to.scaleY,
      rotation: to.rotation,
      duration: 0.5,
      ease: 'power3.inOut',
      onUpdate() {
        const p = this.progress();
        pin(vw / 2 + (r.cx - vw / 2) * p, vh / 2 + (r.cy - vh / 2) * p);
      },
    });
    // 3. swap to the flipper (showing its back) and flip to the front
    tl.call(() => {
      document.body.append(card);
      gsap.set(card, { autoAlpha: 1 });
      fill.remove();
    });
    tl.to(flipper, { rotationY: 0, duration: sec(motion.flipMs), ease: 'power2.inOut' });
  });
}

/** Close with no animation (the bookcase isn't on screen, or a deep link). focus: false = leave focus alone
 * (focusing a tape that is off screen would scroll the page down to the bookcase). */
export function closeInstant(shelf: ShelfAPI, opts: { focus?: boolean } = {}): void {
  const id = currentView()?.item.id ?? shelf.selectedId() ?? '';
  lockBackground(shelf, false);
  unmountDetail();
  showTape();
  unpin();
  shelf.setInteractive(true);
  if (opts.focus) focusSelectedTape(shelf);
  bus.emit('detail:closed', { id });
}
