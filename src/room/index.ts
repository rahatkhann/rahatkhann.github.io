/**
 * The room: the opening screen. An engraved-print illustration with the bookcase in the middle.
 *
 * Layers (root = #room, fixed, full viewport):
 *   .room-cam    the camera layer (zoom transforms)  → .room-stage (scrolls sideways on phones) → svg
 *   .room-grain  paper grain, never zoomed
 *   .room-ui     tag labels + hint (screen space)
 *
 * The router drives it through RoomAPI. Everything interactive lives in features/*, built on the
 * shared core: state.ts (room state), objects.ts (registry + hover/focus/tap), camera.ts, panel.ts,
 * ambient.ts, ../audio.
 */
import { bus } from '../bus';
import type { ItemType } from '../types';
import { content } from '../content';
import { sceneSVG } from './scene';
import { GRAIN_HTML } from './art/defs';
import { isMobile } from '../motion';
import { roomState } from './state';
import { initObjects, objectEl, registerObject, runObject, setObjectLabel } from './objects';
import { motion } from '../theme/tokens';
import { layout as roomLayout } from './layout';
import { camera, initCamera } from './camera';
import { openPanel } from './panel';
import { ambient } from './ambient';
import { audio } from '../audio';
import type { RoomCtx } from './ctx';
import * as nav from './features/nav';
import * as windowFeature from './features/window';
import * as media from './features/media';
import * as desk from './features/desk';
import './room.css';

export interface RoomAPI {
  /** On stage = visible + interactive. */
  setStage(on: boolean): void;
  /** Room → shelf: zoom the camera into that shelf, crossfading into `shelfEl` near the end. */
  zoomIn(type: ItemType, shelfEl: HTMLElement): Promise<void>;
  /** Shelf → room: the reverse. */
  zoomOut(type: ItemType, shelfEl: HTMLElement): Promise<void>;
  /** Camera onto a registered object (room → its detail page; instant = start a return there). */
  focusObject(id: string, opts?: { instant?: boolean }): Promise<void>;
  /** Camera back to the whole room. */
  resetCamera(opts?: { instant?: boolean }): Promise<void>;
}

export function initRoom(root: HTMLElement): RoomAPI {
  root.classList.add('room');
  root.innerHTML = `<div class="room-cam"><div class="room-stage">${sceneSVG(content)}</div></div>${GRAIN_HTML}<div class="room-ui"><p class="room-hint t-micro">← drag to look around →</p></div>`;
  const cam = root.querySelector<HTMLElement>('.room-cam')!;
  const stage = root.querySelector<HTMLElement>('.room-stage')!;
  const svg = stage.querySelector<SVGSVGElement>('.room-svg')!;
  const ui = root.querySelector<HTMLElement>('.room-ui')!;
  const hint = ui.querySelector<HTMLElement>('.room-hint')!;

  /**
   * Desktop: the whole room is always visible (bottom-aligned), and never slides under the header:
   * the bookcase cornice (scene y = 160) stays below the subtitle. Wall + floor are drawn wider than
   * the viewBox, so any leftover space is still the room.
   */
  const layout = () => {
    // brass shelf plates: their caps never drop under 11px on screen (13 units at scale s)
    const plates = (s: number) => svg.style.setProperty('--plate-k', String(Math.max(1, 11 / (13 * s))));
    if (isMobile()) {
      svg.style.cssText = '';
      plates(svg.getBoundingClientRect().height / 1000);
      return;
    }
    const vw = root.clientWidth, vh = root.clientHeight;
    const hb = document.getElementById('frame-header')?.getBoundingClientRect().bottom ?? 140;
    // the header (name, subtitle, HOME, SOUND, tabs) never touches the art: its topmost piece sits
    // at least HEADER_GAP below the header's bottom edge
    const HEADER_GAP = 28;
    const s = Math.min(vw / 1600, vh / 1000, (vh - hb - HEADER_GAP) / (1000 - roomLayout.artTop));
    svg.style.cssText = `position:absolute;width:${1600 * s}px;height:${1000 * s}px;left:${(vw - 1600 * s) / 2}px;bottom:0;`;
    plates(s);
  };
  layout();
  document.fonts?.ready.then(layout);
  window.addEventListener('resize', layout);

  // phones: the scene pans sideways; frame it on the bookcase and hint once
  const frameOnBookcase = () => {
    if (!isMobile()) return;
    const scale = svg.getBoundingClientRect().height / 1000;
    stage.scrollLeft = roomLayout.focusX * scale - stage.clientWidth / 2;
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

  initObjects(svg, ui);
  initCamera(cam);
  const ctx: RoomCtx = {
    root,
    svg,
    cam,
    stage,
    content,
    state: roomState,
    register: registerObject,
    run: runObject,
    setLabel: setObjectLabel,
    camera,
    panel: openPanel,
    ambient,
    audio,
  };
  const zoom = nav.init(ctx);
  windowFeature.init(ctx);
  media.init(ctx);
  desk.init(ctx);
  bus.emit('room:ready', {});

  return {
    setStage(on) {
      root.classList.toggle('is-offstage', !on);
      root.inert = !on;
      if (on) root.style.opacity = '1';
      bus.emit('room:stage', { on });
    },
    zoomIn: (type, shelfEl) => zoom.zoomIn(type, shelfEl),
    zoomOut: (type, shelfEl) => zoom.zoomOut(type, shelfEl),
    focusObject(id, o = {}) {
      const el = objectEl(id);
      if (!el) return Promise.resolve();
      return camera.focus(el, { fill: 0.5, duration: o.instant ? 0 : motion.zoomMs / 1000 });
    },
    resetCamera(o = {}) {
      if (!camera.zoomed) return Promise.resolve();
      return camera.reset({ duration: o.instant ? 0 : motion.zoomMs / 1000 });
    },
  };
}
