/**
 * The room: the opening screen. An engraved-print illustration of the room with the bookcase in
 * the middle. The router drives it through RoomAPI: show/hide it, and zoom into / out of a shelf.
 * (Placeholder until the illustration lands: plain crossfades.)
 */
import gsap from 'gsap';
import { motion } from '../theme/tokens';
import { reducedMotion, sec } from '../motion';
import type { ItemType } from '../types';
import { content } from '../content';
import { sceneSVG } from './scene';
import { GRAIN_HTML } from './art/defs';
import { isMobile } from '../motion';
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
  const stage = document.createElement('div');
  stage.className = 'room-stage';
  stage.innerHTML = sceneSVG(content);
  root.append(stage);
  root.insertAdjacentHTML('beforeend', GRAIN_HTML);

  // phones: the scene pans sideways; frame it on the bookcase and hint once
  const hint = document.createElement('p');
  hint.className = 'room-hint t-micro';
  hint.textContent = '← drag to look around →';
  root.append(hint);
  /**
   * Desktop: the whole room is always visible (bottom-aligned), and never slides under the header:
   * the bookcase cornice (scene y = 160) stays below the subtitle. Wall + floor are drawn wider than
   * the viewBox, so any leftover space is still the room.
   */
  const layout = () => {
    const svg = stage.querySelector<SVGSVGElement>('.room-svg')!;
    // brass shelf plates: their caps never drop under 11px on screen (13 units at scale s)
    const plates = (s: number) => svg.style.setProperty('--plate-k', String(Math.max(1, 11 / (13 * s))));
    if (isMobile()) {
      svg.style.cssText = '';
      plates(svg.getBoundingClientRect().height / 1000);
      return;
    }
    const vw = root.clientWidth, vh = root.clientHeight;
    const hb = document.getElementById('frame-header')?.getBoundingClientRect().bottom ?? 140;
    const s = Math.min(vw / 1600, vh / 1000, (vh - hb - 10) / (1000 - 160));
    svg.style.cssText = `position:absolute;width:${1600 * s}px;height:${1000 * s}px;left:${(vw - 1600 * s) / 2}px;bottom:0;`;
    plates(s);
  };
  layout();
  document.fonts?.ready.then(layout);
  window.addEventListener('resize', layout);

  const frameOnBookcase = () => {
    if (!isMobile()) return;
    const svg = stage.querySelector<SVGSVGElement>('.room-svg')!;
    const scale = svg.getBoundingClientRect().height / 1000;
    stage.scrollLeft = 800 * scale - stage.clientWidth / 2;
  };
  requestAnimationFrame(() => {
    frameOnBookcase();
    // only a real pan by the visitor dismisses the hint (not our own framing scroll)
    const dismiss = () => hint.classList.add('is-gone');
    stage.addEventListener('pointerdown', dismiss, { once: true });
    stage.addEventListener('touchstart', dismiss, { once: true, passive: true });
    stage.addEventListener('wheel', dismiss, { once: true, passive: true });
  });
  window.addEventListener('resize', frameOnBookcase);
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
