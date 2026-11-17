/** Shared motion/environment helpers. */
const rm = window.matchMedia('(prefers-reduced-motion: reduce)');
const fine = window.matchMedia('(hover: hover) and (pointer: fine)');

export const reducedMotion = () => rm.matches;
export const finePointer = () => fine.matches;
export const isMobile = () => window.matchMedia('(max-width: 719.98px)').matches;

export function onReducedMotionChange(fn: (reduced: boolean) => void) {
  rm.addEventListener('change', () => fn(rm.matches));
}

/** ms → seconds for GSAP, collapsed when reduced motion is on. */
export const sec = (ms: number) => (reducedMotion() ? Math.min(ms, 200) : ms) / 1000;
