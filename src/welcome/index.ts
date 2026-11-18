/**
 * The door: the transition into the room (homepage → /room). Not a screen of its own any more.
 *
 *   1. paper + the closed engraved door fade in over the homepage (the door rises a little)
 *   2. under that cover the app swaps to the room (held, unprinted)          → opts.under()
 *   3. the door swings open on its left hinge (CSS 3D), the camera moves through the doorway
 *   4. the room prints in behind it (room/intro.ts) and the paper fades away  → opts.onEnter()
 *
 * Reduced motion: a plain crossfade (paper in, swap, paper out). Input is ignored while it runs.
 */
import gsap from 'gsap';
import './welcome.css';
import { GRAIN_HTML } from '../room/art/defs';
import { reducedMotion } from '../motion';
import { doorHTML } from './door';

export interface DoorOpts {
  /** Swap the app to the room while the paper covers the screen. */
  under: () => void;
  /** The camera is passing through: start printing the room in. */
  onEnter: () => void;
}

export function playDoor(opts: DoorOpts): Promise<void> {
  const reduced = reducedMotion();
  const root = document.createElement('div');
  root.className = 'welcome';
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = `${reduced ? '' : doorHTML()}${GRAIN_HTML}`;
  document.body.append(root);
  const door = root.querySelector<HTMLElement>('.wd-door');
  const leaf = root.querySelector<HTMLElement>('.wd-leaf');

  return new Promise<void>((resolve) => {
    const done = () => {
      root.remove();
      resolve();
    };
    if (reduced || !door || !leaf) {
      gsap
        .timeline({ onComplete: done })
        .fromTo(root, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'none' })
        .call(opts.under)
        .call(opts.onEnter)
        .to(root, { opacity: 0, duration: 0.3, ease: 'none' }, '+=0.05');
      return;
    }
    gsap
      .timeline({ onComplete: done })
      // 1. the paper and the closed door come up over the homepage
      .fromTo(root, { opacity: 0 }, { opacity: 1, duration: 0.32, ease: 'power1.out' }, 0)
      .fromTo(door, { y: 18, scale: 0.94 }, { y: 0, scale: 1, duration: 0.5, ease: 'power3.out' }, 0)
      // 2. swap underneath
      .call(opts.under, [], 0.34)
      // 3. the door swings away from us on its left hinge, then the camera moves through
      .fromTo(leaf, { rotateY: 0 }, { rotateY: 78, transformPerspective: 1100, transformOrigin: '29% 50%', duration: 1.0, ease: 'power3.inOut' }, 0.5)
      .to(door, { scale: 9, transformOrigin: '50% 50.7%', duration: 1.0, ease: 'power3.in' }, 1.3)
      // 4. the room prints in as we pass the threshold
      .call(opts.onEnter, [], 1.85)
      .to(root, { opacity: 0, duration: 0.45, ease: 'power1.out' }, 1.9);
  });
}
