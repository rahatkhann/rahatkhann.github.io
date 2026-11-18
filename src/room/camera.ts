/**
 * The room camera: zooms the whole scene (the `.room-cam` layer; the paper grain stays put) onto an
 * object or maps one screen rectangle onto another. CSS transform on one layer, so it stays at 60fps.
 *
 *   await camera.focus(el)              // fill ~70% of the viewport with el (laptop, corkboard…)
 *   await camera.map(fromRect, toRect)  // e.g. a bookcase row → where that row sits in the shelf view
 *   await camera.reset()                // back to the whole room
 *
 * Reduced motion: every move is instant (callers crossfade if they want).
 */
import { reducedMotion } from '../motion';
import { motion } from '../theme/tokens';
import { hideTag } from './objects';

export interface CameraOpts {
  /** Seconds (default: the zoom token, 0.75). */
  duration?: number;
  /** CSS easing (default: ease-in-out-cubic, the camera's curve). */
  ease?: string;
  /** focus(): fraction of the viewport the target fills (default 0.7). */
  fill?: number;
}

type Pose = { x: number; y: number; k: number };
let cam: HTMLElement;
let current: Pose = { x: 0, y: 0, k: 1 };
let shown: Pose = current; // what's on screen (differs from `current` mid-move)
let anim: Animation | null = null;

const css = (p: Pose) => `translate3d(${p.x}px, ${p.y}px, 0) scale(${p.k})`;

export function initCamera(layer: HTMLElement): void {
  cam = layer;
  cam.style.transformOrigin = '0 0';
}

/**
 * One wrapper, transform only (translate3d + scale), run as a compositor animation (WAAPI): the
 * scene keeps one raster for the whole move. Driving it per frame from JS made Chrome re-rasterise
 * the hatched scene at the growing scale (GPU raster tasks of 0.4–1.1s, measured). The layer exists
 * only while moving or zoomed (will-change), and the end frame is committed in the same frame the
 * animation ends, so there's no jump at either end.
 */
function to(t: Pose, o: CameraOpts = {}): Promise<void> {
  // start from what's on screen right now (an interrupted move continues from where it is)
  if (anim) {
    const m = new DOMMatrixReadOnly(getComputedStyle(cam).transform);
    shown = { x: m.e, y: m.f, k: m.a || 1 };
    anim.cancel();
    anim = null;
  }
  const from = shown;
  current = t;
  hideTag(); // the tag would stay at the object's old screen position
  // zoomed in, the illustration runs under the header: give the header its paper back
  document.documentElement.classList.toggle('is-room-zoomed', t.k !== 1);
  const commit = () => {
    shown = t;
    cam.style.transform = css(t);
    // back at 1x: drop the layer (crisp raster). Zoomed in, keep it (a zoomed room is short-lived)
    cam.style.willChange = t.k === 1 ? '' : 'transform';
  };
  if (reducedMotion() || o.duration === 0 || (from.x === t.x && from.y === t.y && from.k === t.k)) {
    commit();
    return Promise.resolve();
  }
  cam.style.willChange = 'transform';
  const a = cam.animate([{ transform: css(from) }, { transform: css(t) }], {
    duration: (o.duration ?? motion.zoomMs / 1000) * 1000,
    easing: o.ease ?? motion.easeInOutCubic,
    fill: 'forwards',
  });
  anim = a;
  return a.finished.then(
    () => {
      if (anim !== a) return;
      commit();
      a.cancel(); // the committed style takes over in the same frame
      anim = null;
    },
    () => {}, // cancelled by a newer move
  );
}

/** The untransformed screen rect of an element in the room (undoes the current camera). */
export function baseRect(el: Element): DOMRect {
  const r = el.getBoundingClientRect();
  const { x, y, k } = current;
  return new DOMRect((r.left - x) / k, (r.top - y) / k, r.width / k, r.height / k);
}

export const camera = {
  focus(el: Element, o: CameraOpts = {}) {
    const r = baseRect(el);
    const vw = window.innerWidth, vh = window.innerHeight;
    const k = Math.min((vw * (o.fill ?? 0.7)) / r.width, (vh * (o.fill ?? 0.7)) / r.height);
    return to({ k, x: vw / 2 - k * (r.left + r.width / 2), y: vh / 2 - k * (r.top + r.height / 2) }, o);
  },
  /** Move so that `from` (an untransformed room rect, see baseRect) lands exactly on `toRect` (by width, top-aligned centre). */
  map(from: DOMRect, toRect: DOMRect, o: CameraOpts = {}) {
    const k = toRect.width / from.width;
    return to({ k, x: toRect.left - k * from.left, y: toRect.top + toRect.height / 2 - k * (from.top + from.height / 2) }, o);
  },
  reset(o: CameraOpts = {}) {
    return to({ x: 0, y: 0, k: 1 }, o);
  },
  get zoomed() {
    return current.k !== 1;
  },
};
