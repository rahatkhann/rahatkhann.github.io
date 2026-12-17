/** Content reveal for the detail page: torn cover + staggered text. */
import gsap from 'gsap';
import { motion } from '../theme/tokens';
import { isMobile } from '../motion';
import { splitLines } from '../detail/split';
import type { DetailView } from '../detail';
import { createTear } from './torn';

export type RevealMode = 'tear' | 'calm';

export function prepareReveal(view: DetailView, mode: RevealMode) {
  const titleSplit = splitLines(view.title);
  const descSplit = splitLines(view.desc);
  const blocks = (els: (HTMLElement | null)[]) => els.filter((e): e is HTMLElement => !!e);
  const preText = blocks([view.kicker]);
  const midText = blocks([view.meta]);
  const postText = blocks([view.credit, view.extra, view.actions]);

  gsap.set([...preText, ...midText, ...postText], { opacity: 0, y: 14 });
  gsap.set([...titleSplit.lines, ...descSplit.lines], { yPercent: 105 });

  const tear = mode === 'tear' ? createTear(view.figure, { mobile: isMobile() }) : null;
  if (mode === 'calm') gsap.set(view.figure, { opacity: 0 });

  return {
    build(): gsap.core.Timeline {
      const tl = gsap.timeline({
        onComplete: () => {
          titleSplit.restore();
          descSplit.restore();
          tear?.destroy();
          // only what the reveal animated: clearProps 'all' also wiped the figure's inline --aspect,
          // so book-shaped covers snapped to the tape shape the moment the reveal finished
          gsap.set(view.figure, { clearProps: 'opacity' });
          gsap.set([...preText, ...midText, ...postText], { clearProps: 'opacity,transform' });
        },
      });
      if (tear) tl.add(tear.tween.play(0), 0);
      else tl.to(view.figure, { opacity: 1, duration: 0.9, ease: 'power2.out' }, 0);
      const step = motion.staggerMs / 1000;
      const rise = motion.textRiseMs / 1000;
      let t = (mode === 'tear' ? 200 : 80) / 1000;
      const lineIn = (els: HTMLElement[], gap = step) =>
        els.forEach((e) => {
          tl.to(e, { yPercent: 0, duration: rise, ease: 'expo.out' }, t);
          t += gap;
        });
      const blockIn = (els: HTMLElement[]) =>
        els.forEach((e) => {
          tl.to(e, { opacity: 1, y: 0, duration: rise, ease: 'expo.out' }, t);
          t += step;
        });
      blockIn(preText);
      lineIn(titleSplit.lines);
      blockIn(midText);
      lineIn(descSplit.lines);
      blockIn(postText);
      return tl;
    },
    cancel() {
      titleSplit.restore();
      descSplit.restore();
      tear?.destroy();
    },
  };
}
