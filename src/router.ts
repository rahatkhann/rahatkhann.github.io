/**
 * History API router. Four views:
 *   home    "/"                     the portfolio homepage (src/home, in the entry chunk)
 *   room    "/room"                 the illustrated room (entered from home through the door)
 *   shelf   "/shelf/<projects|…>"   the bookcase, one shelf active
 *   detail  "/projects/<id>" etc.   an item, with its shelf behind it
 * Home → room is the door; room ↔ shelf zooms the room camera; shelf ↔ detail is the cover flip /
 * torn reveal. Closing a detail goes back to its shelf; the RK logo always goes to the homepage.
 */
import gsap from 'gsap';
import { bus, type NavTarget, type View } from './bus';
import { byId, content } from './content';
import { ROOM_PATH, parsePath, shelfRoute } from './routes';
import type { Item, ItemType, ShelfAPI } from './types';
import type { RoomAPI } from './room';
import { reducedMotion } from './motion';
import { motion } from './theme/tokens';
import { home } from './home';
import { playDoor } from './welcome';
import { takeDoorOrigin } from './door-origin';
import { holdIntro, playIntro } from './room/intro';
import { openInstant, openTransition } from './transition/open';
import { closeInstant, closeTransition } from './transition/close';
import { swapDetail } from './transition/swap';

type Target = { view: 'home' } | { view: 'room'; obj?: string } | { view: 'shelf'; type: ItemType; select?: string } | { view: 'detail'; item: Item };

export interface RouterAPI {
  /** Navigate (pushes history); resolves once the transition has finished. */
  navigate(n: NavTarget): Promise<void>;
  /** The first route has been applied. */
  ready: Promise<void>;
}

/** URL for a navigation request (null for an unknown item). */
export function targetPath(n: NavTarget): string | null {
  if (n.to === 'home') return '/';
  if (n.to === 'room') return ROOM_PATH;
  if (n.to === 'shelf') return shelfRoute(n.type);
  return byId(n.id)?.route ?? null;
}

/**
 * Where a page was opened from, kept in its history entry, so Close and the browser's Back agree:
 *   detail entries: { origin, depth }  (depth = entries since the origin: 1, or more after "Next tape")
 *   shelf entries opened from the homepage: { origin: 'home', depth: 1 }
 *   the room's entry, when leaving it: { obj } (the object used last: the camera returns to it)
 * Deep links have no origin: a detail closes to its shelf, a shelf goes back to the room.
 */
export interface NavState {
  origin?: 'home' | 'room' | 'shelf';
  depth?: number;
  obj?: string;
}
const navState = (): NavState => (history.state as NavState | null) ?? {};

/** The app shell: hidden (visibility, so it stays measurable) while the homepage shows. */
const SHELL = ['frame-header', 'main', 'frame-footer', 'detail-root'];

export function initRouter(shelf: ShelfAPI, room: RoomAPI, opts: { entry?: boolean } = {}): RouterAPI {
  const html = document.documentElement;
  const shelfEl = document.getElementById('shelf')!;
  const homeTitle = content.site.name;
  const roomTitle = `The Room — ${content.site.name}`;
  let entry = !!opts.entry;
  const descMeta = (): HTMLMetaElement => {
    let m = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!m) {
      m = document.createElement('meta');
      m.name = 'description';
      document.head.append(m);
    }
    return m;
  };
  const baseDesc = descMeta().content;
  const label = (t: ItemType) => content.site.shelves.find((s) => s.type === t)?.label ?? t;

  let view: View | null = null; // null until the first route has been applied
  let currentId: string | null = null;
  let queue: Promise<void> = Promise.resolve();
  const enqueue = (fn: () => Promise<void>) => {
    queue = queue.then(fn).catch((e) => console.error(e));
    return queue;
  };

  const announce = () =>
    bus.emit('nav:state', {
      view: view ?? 'room',
      shelf: view === 'shelf' || view === 'detail' ? shelf.activeType() : null,
      back: view === 'shelf' && navState().origin === 'home' ? 'home' : 'room',
    });
  // the room object used last (its act fires before any navigation it causes)
  let lastObj: string | null = null;
  bus.on('room:act', ({ id }) => {
    if (view === 'room') lastObj = id;
  });
  const setView = (v: View, item?: Item) => {
    view = v;
    currentId = item?.id ?? null;
    html.dataset.view = v;
    if (v !== 'home') home.hide();
    if (item) document.title = `${item.title} — ${content.site.name}`;
    else if (v === 'shelf') document.title = `${label(shelf.activeType())} — ${content.site.name}`;
    else document.title = v === 'home' ? homeTitle : roomTitle;
    descMeta().content = item ? item.description.replace(/^TODO:\s*/, '') : baseDesc;
    announce();
  };

  const showShelfStage = (on: boolean) => {
    shelf.setStage(on);
    gsap.set(shelfEl, { opacity: on ? 1 : 0 });
  };

  /** Fade the whole app shell (header, room/shelf, footer, detail) out; resetShell hands it back to CSS. */
  const shellEls = () => SHELL.map((id) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
  const fadeShell = (to: number, duration: number) =>
    new Promise<void>((res) => gsap.to(shellEls(), { opacity: to, duration, ease: 'power1.out', onComplete: res }));
  const resetShell = () => gsap.set(shellEls(), { clearProps: 'opacity' });

  /** Bring the app to `t`. `animate` = false for first load / deep links. */
  async function goto(t: Target, animate: boolean): Promise<void> {
    // ---------- to the homepage ----------
    if (t.view === 'home') {
      if (view === 'home') return;
      const fromApp = view !== null;
      if (fromApp && animate && !reducedMotion()) await fadeShell(0, 0.28);
      if (view === 'detail') closeInstant(shelf);
      room.setStage(false);
      showShelfStage(false);
      setView('home');
      home.show({ fade: fromApp && animate });
      resetShell();
      return;
    }

    // ---------- to the room ----------
    if (t.view === 'room') {
      // from the homepage (or as the first route when the homepage started the app): through the door
      if (view === 'home' || (view === null && entry)) {
        entry = false;
        await playDoor({
          under: () => {
            setView('room');
            holdIntro();
            void room.resetCamera({ instant: true });
            room.setStage(true);
            showShelfStage(false);
            window.dispatchEvent(new Event('resize')); // re-measure now that the room is on screen
          },
          onEnter: playIntro,
          from: takeDoorOrigin(),
        });
        return;
      }
      if (view === 'detail') {
        // back to the room it was opened from: the room comes up behind the page, framed on the
        // object that opened it, the page fades away, and the camera eases back out to the room
        if (t.obj) await room.focusObject(t.obj, { instant: true });
        else await room.resetCamera({ instant: true });
        room.setStage(true);
        showShelfStage(false);
        const layer = document.getElementById('detail-root')!;
        if (animate) await new Promise<void>((res) => gsap.to(layer, { opacity: 0, duration: motion.baseMs / 1000, ease: 'power1.out', onComplete: res }));
        closeInstant(shelf);
        gsap.set(layer, { clearProps: 'opacity' });
        setView('room');
        await room.resetCamera({ instant: !animate });
        return;
      }
      if (view !== 'shelf') await room.resetCamera({ instant: true });
      if (view === 'shelf' && animate) {
        const type = shelf.activeType();
        setView('room');
        await room.zoomOut(type, shelfEl);
      } else setView('room');
      room.setStage(true);
      showShelfStage(false);
      return;
    }

    // ---------- to a shelf ----------
    if (t.view === 'shelf') {
      if (view === 'detail') {
        setView('shelf');
        await closeTransition(shelf);
      }
      if (view === 'room' && animate) {
        await shelf.showShelf(t.type, { instant: true });
        if (t.select) await shelf.selectById(t.select, { instant: true });
        shelf.setStage(true);
        gsap.set(shelfEl, { opacity: 0 });
        setView('shelf');
        await room.zoomIn(t.type, shelfEl);
        room.setStage(false);
        gsap.set(shelfEl, { opacity: 1 });
        return;
      }
      room.setStage(false);
      showShelfStage(true);
      await shelf.showShelf(t.type, { instant: !animate || view !== 'shelf' });
      if (t.select) await shelf.selectById(t.select, { instant: !animate });
      setView('shelf');
      return;
    }

    // ---------- to an item ----------
    const item = t.item;
    if (view === 'detail') {
      if (currentId !== item.id) {
        setView('detail', item);
        await swapDetail(item, shelf);
      }
      return;
    }
    const fromRoom = view === 'room' || view === null || view === 'home';
    if (view === 'room' && animate && lastObj) {
      // the camera moves in on the object; the page fades in over the end of the move
      shelf.setStage(true); // ready behind the room (the room sits above it)
      await shelf.selectById(item.id, { instant: true });
      const zoom = room.focusObject(lastObj);
      await new Promise((r) => setTimeout(r, reducedMotion() ? 0 : motion.zoomMs * 0.45));
      setView('detail', item);
      announce();
      await openInstant(item, shelf);
      await zoom;
      room.setStage(false);
      showShelfStage(true);
      return;
    }
    if (fromRoom) {
      room.setStage(false);
      showShelfStage(true);
    }
    setView('detail', item);
    if (!animate || fromRoom) {
      await shelf.selectById(item.id, { instant: true });
      announce(); // the active shelf may have changed
      await openInstant(item, shelf);
    } else {
      if (shelf.selectedId() !== item.id) await shelf.selectById(item.id);
      announce();
      await openTransition(item, shelf);
    }
  }

  const pathOf = (t: Target) =>
    t.view === 'home' ? '/' : t.view === 'room' ? ROOM_PATH : t.view === 'shelf' ? shelfRoute(t.type) : t.item.route;
  /** Push the new entry with its origin; first note on the entry we leave where the visitor was. */
  const push = (t: Target) => {
    const path = pathOf(t);
    if (location.pathname === path) return;
    if (view === 'room' && lastObj) history.replaceState({ ...navState(), obj: lastObj } satisfies NavState, '');
    let state: NavState = {};
    const cur = navState();
    if (t.view === 'detail') {
      if (view === 'detail') state = cur.origin ? { origin: cur.origin, depth: (cur.depth ?? 1) + 1 } : {};
      else if (view) state = { origin: view, depth: 1 };
    } else if (t.view === 'shelf' && view === 'home') state = { origin: 'home', depth: 1 };
    history.pushState(state, '', path);
  };
  const navigate = (t: Target) => {
    push(t);
    return enqueue(() => goto(t, true));
  };
  /** Back to the origin through history (so Back and Close agree); false = no origin (deep link). */
  const backToOrigin = (): boolean => {
    const st = navState();
    if (!st.origin || !st.depth) return false;
    history.go(-st.depth);
    return true;
  };

  /* ---------- requests ---------- */
  const toTarget = (n: NavTarget): Target | null => {
    if (n.to === 'item') {
      const item = byId(n.id);
      return item ? { view: 'detail', item } : null;
    }
    if (n.to === 'home') return { view: 'home' };
    if (n.to === 'room') return { view: 'room' };
    return { view: 'shelf', type: n.type, select: n.select };
  };
  const navigateTo = (n: NavTarget): Promise<void> => {
    const t = toTarget(n);
    return t ? navigate(t) : Promise.resolve();
  };
  bus.on('nav:go', (n: NavTarget) => void navigateTo(n));

  bus.on('tape:open', ({ id }) => {
    const item = byId(id);
    if (item) void navigate({ view: 'detail', item });
  });

  bus.on('detail:close', () => {
    if (view !== 'detail' || !currentId) return;
    if (backToOrigin()) return;
    const item = byId(currentId)!;
    void navigate({ view: 'shelf', type: item.type });
  });
  bus.on('nav:back', () => {
    if (view !== 'shelf') return;
    if (navState().origin === 'home' && backToOrigin()) return;
    void navigate({ view: 'room' });
  });

  // ↑/↓, wheel, swipe or a click on a dimmed shelf: keep the URL in step (no history spam)
  bus.on('shelf:changed', ({ type }) => {
    if (view !== 'shelf') return;
    history.replaceState(history.state, '', shelfRoute(type)); // keeps the entry's origin
    document.title = `${label(type)} — ${content.site.name}`;
    announce();
  });

  /* ---------- URL → state ---------- */
  const fromLocation = (animate: boolean) => {
    const route = parsePath(location.pathname);
    let t: Target = { view: 'home' };
    if (route.name === 'room') t = { view: 'room', obj: navState().obj };
    else if (route.name === 'shelf') t = { view: 'shelf', type: route.type };
    else if (route.name === 'item') {
      const item = byId(route.id);
      if (item && item.type === route.type) t = { view: 'detail', item };
    }
    const canonical = pathOf(t);
    if (location.pathname !== canonical) history.replaceState(history.state, '', canonical); // trailing slashes, unknown routes
    return enqueue(() => goto(t, animate));
  };
  window.addEventListener('popstate', () => void fromLocation(true));

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    if (document.querySelector('.bc-index:not([hidden]), .room-pop:not([hidden])')) return; // their own Esc
    if (view === 'detail') {
      e.preventDefault();
      bus.emit('detail:close', { origin: 'key' });
    } else if (view === 'shelf') {
      e.preventDefault();
      bus.emit('nav:back', {});
    }
  });

  // "Next tape" and any other in-detail links to item routes
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element | null)?.closest<HTMLAnchorElement>('a[data-next]');
    if (!a) return;
    e.preventDefault();
    bus.emit('tape:open', { id: a.dataset.next!, origin: 'list' });
  });

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const ready = fromLocation(false);
  return { navigate: navigateTo, ready };
}
