/**
 * What every room feature gets. Features live in src/room/features/<name>.ts, each owned by one
 * workstream; they talk to each other only through roomState, the bus, and the registry.
 */
import type { Content, ItemType } from '../types';
import type { camera } from './camera';
import type { ambient } from './ambient';
import type { roomState } from './state';
import type { openPanel } from './panel';
import type { registerObject, runObject, setObjectLabel } from './objects';
import type { audio } from '../audio';

export interface RoomCtx {
  /** The room root (position: fixed, full viewport). */
  root: HTMLElement;
  /** The illustration (viewBox 0 0 1760 1000). Query objects by [data-obj] / [data-ctl] / classes. */
  svg: SVGSVGElement;
  /** The layer the camera transforms (contains the scrollable stage + svg). */
  cam: HTMLElement;
  /** The horizontally scrollable stage (phones). */
  stage: HTMLElement;
  content: Content;
  state: typeof roomState;
  register: typeof registerObject;
  run: typeof runObject;
  setLabel: typeof setObjectLabel;
  camera: typeof camera;
  panel: typeof openPanel;
  ambient: typeof ambient;
  audio: typeof audio;
}

/** The navigation feature implements the room ⇄ shelf zoom (RoomAPI delegates to it). */
export interface ZoomImpl {
  zoomIn(type: ItemType, shelfEl: HTMLElement): Promise<void>;
  zoomOut(type: ItemType, shelfEl: HTMLElement): Promise<void>;
}
