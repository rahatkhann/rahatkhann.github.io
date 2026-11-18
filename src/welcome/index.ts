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
  /** Screen rect of the homepage card's door illustration, when that's what was clicked. */
  from?: DOMRect | null;
}

/** The doorway's centre in the overlay door (viewBox -60 0 620 700; opening 260 × 570 at 120, 70). */
const ORIGIN = '50% 50.7%';
/** In the card art (public/generated/home/door.svg, 360 × 300): opening 112 × 214 at 132, 34. */
const CARD = { cx: (132 + 56) / 360, cy: (34 + 107) / 300, h: 214 / 300 };

/** The transform that lays the overlay's doorway over the card's doorway. */
function fromCard(door: HTMLElement, from: DOMRect): gsap.TweenVars {
  const r = door.getBoundingClientRect();
  const dCx = r.left + r.width * 0.5;
  const dCy = r.top + r.height * 0.507;
  const dH = r.height * (570 / 700);
  return {
    x: from.left + from.width * CARD.cx - dCx,
    y: from.top + from.height * CARD.cy - dCy,
    scale: (from.height * CARD.h) / dH,
  };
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
    gsap.set(door, { transformOrigin: ORIGIN });
    gsap.set(leaf, { transformPerspective: 1100, transformOrigin: '29% 50%' });
    const tl = gsap.timeline({ onComplete: done });
    let t = 0;
    if (opts.from) {
      // 1. the card's little door (already ajar) grows into the full-screen door as the paper comes up
      tl.fromTo(root, { opacity: 0 }, { opacity: 1, duration: 0.42, ease: 'power1.out' }, 0)
        .fromTo(door, fromCard(door, opts.from), { x: 0, y: 0, scale: 1, duration: 0.75, ease: 'power3.inOut' }, 0)
        .set(leaf, { rotateY: 24 }, 0);
      t = 0.75;
    } else {
      // 1. the paper and the closed door come up over the homepage
      tl.fromTo(root, { opacity: 0 }, { opacity: 1, duration: 0.32, ease: 'power1.out' }, 0).fromTo(
        door,
        { y: 18, scale: 0.94 },
        { y: 0, scale: 1, duration: 0.5, ease: 'power3.out' },
        0,
      );
      t = 0.5;
    }
    tl
      // 2. swap underneath, once the paper covers the page
      .call(opts.under, [], 0.44)
      // 3. the door swings away from us on its left hinge, then the camera moves through the doorway
      .to(leaf, { rotateY: 78, duration: 0.95, ease: 'power3.inOut' }, t)
      .to(door, { scale: 9, duration: 1.0, ease: 'power3.in' }, t + 0.75)
      // 4. the room prints in as we pass the threshold
      .call(opts.onEnter, [], t + 1.3)
      .to(root, { opacity: 0, duration: 0.45, ease: 'power1.out' }, t + 1.35);
  });
}
