/**
 * The room: the opening screen. An engraved-print illustration of the room with the bookcase in
 * the middle. The router drives it through RoomAPI: show/hide it, and zoom into / out of a shelf.
 * (Placeholder until the illustration lands: plain crossfades.)
 */
import gsap from 'gsap';
import { motion } from '../theme/tokens';
import { reducedMotion, sec } from '../motion';
import type { ItemType } from '../types';
import './room.css';

export interface RoomAPI {
  /** On stage = visible + interactive. */
  setStage(on: boolean): void;
  /** Room → shelf: zoom the camera into that shelf, crossfading into `shelfEl` near the end. */
  zoomIn(type: ItemType, shelfEl: HTMLElement): Promise<void>;
  /** Shelf → room: the reverse. */
  zoomOut(type: ItemType, shelfEl: HTMLElement): Promise<void>;
}

export function initRoom(root: HTMLElement): RoomAPI {
  root.classList.add('room');
  const crossfade = (from: HTMLElement, to: HTMLElement) =>
    new Promise<void>((res) => {
      const d = reducedMotion() ? sec(motion.fadeMs) : 0.45;
      gsap.set(to, { opacity: 0 });
      gsap.to(from, { opacity: 0, duration: d, ease: 'power1.out' });
      gsap.to(to, { opacity: 1, duration: d, ease: 'power1.out', onComplete: res });
    });

  const api: RoomAPI = {
    setStage(on) {
      root.classList.toggle('is-offstage', !on);
      root.inert = !on;
      if (on) gsap.set(root, { opacity: 1 });
    },
    async zoomIn(_type, shelfEl) {
      await crossfade(root, shelfEl);
    },
    async zoomOut(_type, shelfEl) {
      root.classList.remove('is-offstage');
      await crossfade(shelfEl, root);
    },
  };
  return api;
}
