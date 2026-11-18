/**
 * The app: everything that isn't the homepage (room, bookcase, detail pages, router, the door).
 * Loaded on demand: by main.ts on a deep link (/room, /shelf/…, /projects/…), or by the homepage when
 * the visitor heads somewhere (prefetched on hover of the enter button / rows).
 * Boot order matters: frame → room → shelf → detail + router → cursor.
 */
import { bus, type NavTarget } from './bus';
import { initFrame } from './frame';
import { initShelf } from './shelf';
import { initDetail } from './detail';
import { initRouter, targetPath, type RouterAPI } from './router';
import { initCursor } from './frame/cursor';
import { initRoom } from './room';
import { holdIntro, playIntro } from './room/intro';

const $ = (id: string) => document.getElementById(id)!;
let router: RouterAPI | null = null;

export interface StartOpts {
  /** First route is the room, reached from the homepage: play the door. */
  entry?: boolean;
  /** First route is the room, landed on directly: print it in. */
  intro?: boolean;
}

export function start(opts: StartOpts = {}): RouterAPI {
  if (router) return router;
  initFrame($('frame-header'), $('frame-footer'));
  const room = initRoom($('room'));
  const shelf = initShelf($('shelf'));
  initDetail($('detail-root'), shelf);
  if (opts.intro) holdIntro();
  router = initRouter(shelf, room, { entry: opts.entry });
  initCursor($('cursor-root'));
  document.documentElement.classList.add('is-ready');
  if (opts.intro) void router.ready.then(() => requestAnimationFrame(() => playIntro()));
  return router;
}

/** Go somewhere from the homepage. Starts the app the first time (the new URL becomes its first route). */
export function go(t: NavTarget): Promise<void> {
  if (router) return router.navigate(t);
  const path = targetPath(t);
  // what the router's own push would record (see NavState in router.ts)
  const state = t.to === 'item' || t.to === 'shelf' ? { origin: 'home', depth: 1 } : {};
  if (path && location.pathname !== path) history.pushState(state, '', path);
  return start({ entry: t.to === 'room' }).ready;
}

/** Start the app without leaving the homepage (e.g. "List all"), then emit `ev`. */
export function openOverlay(ev: 'index:open'): void {
  start();
  bus.emit(ev, {});
}
