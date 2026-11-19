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
import { SCENE_H, SCENE_W, layout as roomLayout, toLocal } from './layout';
import { camera, initCamera } from './camera';
import { openPanel } from './panel';
import { ambient } from './ambient';
import { audio } from '../audio';
import type { RoomCtx } from './ctx';
import * as nav from './features/nav';
import * as windowFeature from './features/window';
import * as media from './features/media';
import * as desk from './features/desk';
import * as kitten from './features/kitten';
import * as photos from './features/photos';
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
   * The ceiling moulding (and the pendant's cord + rose) sit just under the header, so the cord never
   * crosses the header text. `top` = the header's bottom edge in scene units.
   */
  const ceilingEl = svg.querySelector<SVGGElement>('.ceiling');
  const cord = svg.querySelector<SVGPathElement>('.pend-cord');
  const rose = svg.querySelector<SVGGElement>('.pend-rose');
  const cordD = cord?.getAttribute('d') ?? '';
  const placeCeiling = (top: number) => {
    const y = Math.min(top + 15, roomLayout.artTop - 16); // the moulding is 15 units tall above its line
    ceilingEl?.setAttribute('transform', `translate(0 ${y.toFixed(1)})`);
    if (!cord || !rose) return;
    const [, ly] = toLocal('pendant', 0, y); // the pendant's own coordinates (it is placed + scaled)
    cord.setAttribute('d', cordD.replace(/^M([\d.]+) -700/, `M$1 ${(ly + 8).toFixed(1)}`));
    rose.setAttribute('transform', `translate(0 ${(ly + 700).toFixed(1)})`);
  };

  /**
   * Desktop: the whole room is always visible (bottom-aligned), and never slides under the header:
   * the topmost art stays HEADER_GAP below the subtitle. The scene is at most 94vw wide (and never
   * wider than 1760px), centred, so the bookcase sits under the name. Wall + floor are drawn wider
   * than the viewBox, so any leftover space is still the room.
   */
  const layout = () => {
    // brass shelf plates: their caps never drop under 11px on screen (13 units at scale s)
    const plates = (s: number) => svg.style.setProperty('--plate-k', String(Math.max(1, 11 / (13 * s))));
    if (isMobile()) {
      svg.style.cssText = '';
      plates(svg.getBoundingClientRect().height / SCENE_H);
      placeCeiling(4); // the stage starts under the header
      return;
    }
    const vw = root.clientWidth, vh = root.clientHeight;
    const hb = document.getElementById('frame-header')?.getBoundingClientRect().bottom ?? 140;
    // the header (name, subtitle, HOME, SOUND, tabs) never touches the art: its topmost piece sits
    // at least HEADER_GAP below the header's bottom edge
    const HEADER_GAP = 28;
    const maxW = Math.min(vw * 0.94, 1760);
    const s = Math.min(maxW / SCENE_W, vh / SCENE_H, (vh - hb - HEADER_GAP) / (SCENE_H - roomLayout.artTop));
    svg.style.cssText = `position:absolute;width:${SCENE_W * s}px;height:${SCENE_H * s}px;left:${(vw - SCENE_W * s) / 2}px;bottom:0;`;
    plates(s);
    const svgTop = vh - SCENE_H * s;
    placeCeiling((hb + 10 - svgTop) / s);
  };
  layout();
  document.fonts?.ready.then(layout);
  window.addEventListener('resize', layout);

  // phones: the scene pans sideways; frame it on the bookcase and hint once
  const frameOnBookcase = () => {
    if (!isMobile()) return;
    const scale = svg.getBoundingClientRect().height / SCENE_H;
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
  photos.init(ctx);
  kitten.init(ctx);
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
