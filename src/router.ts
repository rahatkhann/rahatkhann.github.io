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
import { home } from './home';
import { playDoor } from './welcome';
import { takeDoorOrigin } from './door-origin';
import { holdIntro, playIntro } from './room/intro';
import { openInstant, openTransition } from './transition/open';
import { closeInstant, closeTransition } from './transition/close';
import { swapDetail } from './transition/swap';

type Target = { view: 'home' } | { view: 'room' } | { view: 'shelf'; type: ItemType; select?: string } | { view: 'detail'; item: Item };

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
    bus.emit('nav:state', { view: view ?? 'room', shelf: view === 'shelf' || view === 'detail' ? shelf.activeType() : null });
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
        await closeTransition(shelf);
        view = 'shelf';
      }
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
  const push = (path: string) => {
    if (location.pathname !== path) history.pushState({}, '', path);
  };
  const navigate = (t: Target) => {
    push(pathOf(t));
    return enqueue(() => goto(t, true));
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
    const item = byId(currentId)!;
    void navigate({ view: 'shelf', type: item.type });
  });

  // ↑/↓, wheel, swipe or a click on a dimmed shelf: keep the URL in step (no history spam)
  bus.on('shelf:changed', ({ type }) => {
    if (view !== 'shelf') return;
    history.replaceState({}, '', shelfRoute(type));
    document.title = `${label(type)} — ${content.site.name}`;
    announce();
  });

  /* ---------- URL → state ---------- */
  const fromLocation = (animate: boolean) => {
    const route = parsePath(location.pathname);
    let t: Target = { view: 'home' };
    if (route.name === 'room') t = { view: 'room' };
    else if (route.name === 'shelf') t = { view: 'shelf', type: route.type };
    else if (route.name === 'item') {
      const item = byId(route.id);
      if (item && item.type === route.type) t = { view: 'detail', item };
    }
    const canonical = pathOf(t);
    if (location.pathname !== canonical) history.replaceState({}, '', canonical); // trailing slashes, unknown routes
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
      bus.emit('nav:go', { to: 'room' });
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
