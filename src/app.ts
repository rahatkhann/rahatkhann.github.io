/**
 * The app: everything that isn't the homepage (bookcase, detail pages, router).
 * Loaded on demand: by main.ts on a deep link (/shelf/…, /projects/…), or by the homepage when the
 * visitor heads somewhere (prefetched on hover of the bookshelf card / rows).
 * Boot order matters: frame → shelf → detail + router → cursor.
 *
 * The illustrated room (src/room, src/welcome) is retired: kept in the repo, not started or bundled.
 */
import { bus, type NavTarget } from './bus';
import { initFrame } from './frame';
import { initShelf } from './shelf';
import { initDetail } from './detail';
import { initRouter, targetPath, type RouterAPI } from './router';
import { initCursor } from './frame/cursor';

const $ = (id: string) => document.getElementById(id)!;
let router: RouterAPI | null = null;

export function start(): RouterAPI {
  if (router) return router;
  initFrame($('frame-header'), $('frame-footer'));
  const shelf = initShelf($('shelf'));
  initDetail($('detail-root'), shelf);
  router = initRouter(shelf);
  initCursor($('cursor-root'));
  document.documentElement.classList.add('is-ready');
  void router.ready.then(warmShelf);
  return router;
}

/**
 * The bookcase's first paint is heavy (dozens of 3D book layers: ~1s of GPU raster in Chrome). Left
 * alone it happens the moment it scrolls into view, as one long frozen frame. So while the visitor is
 * still on the intro, lay it over the viewport at 0.1% opacity, behind the intro, until the GPU has
 * painted it; then put it back in its section. The painted tiles are kept, so the scroll-in is smooth.
 */
function warmShelf(): void {
  const root = $('shelf');
  const r = $('main').getBoundingClientRect();
  // already filling much of the screen: it is painted as it is seen (a sliver at the bottom isn't)
  if (r.top < window.innerHeight * 0.5 && r.bottom > window.innerHeight * 0.5) return;
  root.classList.add('is-warming');
  // a few frames for the GPU to work through the tiles (the lists too), then hand it back
  let n = 0;
  const done = () => root.classList.remove('is-warming');
  const tick = () => (++n >= 120 ? done() : requestAnimationFrame(tick)); // ~2s: enough at 2x pixel density too
  requestAnimationFrame(tick);
  setTimeout(done, 4000); // never leave it parked (a hidden tab gets no frames)
}

/** Go somewhere from the homepage. Starts the app the first time (the new URL becomes its first route). */
export function go(t: NavTarget): Promise<void> {
  if (router) return router.navigate(t);
  const path = targetPath(t);
  // what the router's own push would record (see NavState in router.ts)
  const state = t.to === 'item' || t.to === 'shelf' ? { origin: 'home', depth: 1 } : {};
  if (path && location.pathname !== path) history.pushState(state, '', path);
  return start().ready;
}

/** Start the app without leaving the homepage (e.g. "List all"), then emit `ev`. */
export function openOverlay(ev: 'index:open'): void {
  start();
  bus.emit(ev, {});
}
