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
import gsap from 'gsap';
import { reducedMotion } from '../motion';
import { hideTag } from './objects';

export interface CameraOpts {
  /** Seconds (default 0.7). */
  duration?: number;
  /** GSAP ease (default 'expo.out'). */
  ease?: string;
  /** focus(): fraction of the viewport the target fills (default 0.7). */
  fill?: number;
}

let cam: HTMLElement;
let current = { x: 0, y: 0, k: 1 };

export function initCamera(layer: HTMLElement): void {
  cam = layer;
  cam.style.transformOrigin = '0 0';
}

function to(t: { x: number; y: number; k: number }, o: CameraOpts = {}): Promise<void> {
  current = t;
  hideTag(); // the tag would stay at the object's old screen position
  // zoomed in, the illustration runs under the header: give the header its paper back
  document.documentElement.classList.toggle('is-room-zoomed', t.k !== 1);
  return new Promise((res) => {
    gsap.killTweensOf(cam);
    const props = { x: t.x, y: t.y, scale: t.k, force3D: true };
    if (reducedMotion() || o.duration === 0) {
      gsap.set(cam, props);
      res();
      return;
    }
    gsap.to(cam, { ...props, duration: o.duration ?? 0.7, ease: o.ease ?? 'expo.out', onComplete: res });
  });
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
