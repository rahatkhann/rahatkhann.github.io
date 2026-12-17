/**
 * History API router. Three views:
 *   home    "/"                     the portfolio homepage (src/home, in the entry chunk)
 *   shelf   "/shelf/<projects|…>"   the bookcase, one shelf active
 *   detail  "/projects/<id>" etc.   an item, with its shelf behind it
 * Home ↔ shelf is a fade; shelf ↔ detail is the cover flip / torn reveal. Closing a detail goes back
 * to its shelf; Back / Esc on a shelf and the RK logo go to the homepage.
 *
 * The illustrated room (src/room) is kept in the repo but no longer part of the site: nothing here
 * imports it, so it isn't bundled. "/room" now lands on the homepage.
 */
import gsap from 'gsap';
import { bus, type NavTarget, type View } from './bus';
import { byId, content } from './content';
import { parsePath, shelfRoute } from './routes';
import type { Item, ItemType, ShelfAPI } from './types';
import { reducedMotion } from './motion';
import { home } from './home';
import { openInstant, openTransition } from './transition/open';
import { closeInstant, closeTransition } from './transition/close';
import { swapDetail } from './transition/swap';

type Target = { view: 'home' } | { view: 'shelf'; type: ItemType; select?: string } | { view: 'detail'; item: Item };

export interface RouterAPI {
  /** Navigate (pushes history); resolves once the transition has finished. */
  navigate(n: NavTarget): Promise<void>;
  /** The first route has been applied. */
  ready: Promise<void>;
}

/** URL for a navigation request (null for an unknown item). */
export function targetPath(n: NavTarget): string | null {
  if (n.to === 'home' || n.to === 'room') return '/'; // the room is retired: its requests go home
  if (n.to === 'shelf') return shelfRoute(n.type);
  return byId(n.id)?.route ?? null;
}

/**
 * Where a page was opened from, kept in its history entry, so Close and the browser's Back agree:
 *   detail entries: { origin, depth }  (depth = entries since the origin: 1, or more after "Next tape")
 *   shelf entries opened from the homepage: { origin: 'home', depth: 1 }
 * Deep links have no origin: a detail closes to its shelf, a shelf goes to the homepage.
 */
export interface NavState {
  origin?: 'home' | 'shelf';
  depth?: number;
}
const navState = (): NavState => (history.state as NavState | null) ?? {};

/** The app shell: hidden (visibility, so it stays measurable) while the homepage shows. */
const SHELL = ['frame-header', 'main', 'frame-footer', 'detail-root'];

export function initRouter(shelf: ShelfAPI): RouterAPI {
  const html = document.documentElement;
  const shelfEl = document.getElementById('shelf')!;
  const homeTitle = content.site.name;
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
      view: view ?? 'shelf',
      shelf: view === 'shelf' || view === 'detail' ? shelf.activeType() : null,
      back: 'home',
    });
  const setView = (v: View, item?: Item) => {
    view = v;
    currentId = item?.id ?? null;
    html.dataset.view = v;
    if (v !== 'home') home.hide();
    if (item) document.title = `${item.title} — ${content.site.name}`;
    else if (v === 'shelf') document.title = `${label(shelf.activeType())} — ${content.site.name}`;
    else document.title = homeTitle;
    descMeta().content = item ? item.description.replace(/^TODO:\s*/, '') : baseDesc;
    announce();
  };

  const showShelfStage = (on: boolean) => {
    shelf.setStage(on);
    gsap.set(shelfEl, { opacity: on ? 1 : 0 });
  };

  /** Fade the whole app shell (header, shelf, footer, detail) out; resetShell hands it back to CSS. */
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
      showShelfStage(false);
      setView('home');
      home.show({ fade: fromApp && animate });
      resetShell();
      return;
    }

    // ---------- to a shelf ----------
    if (t.view === 'shelf') {
      if (view === 'detail') {
        setView('shelf');
        await closeTransition(shelf);
      }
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
    const fromOutside = view === null || view === 'home';
    if (fromOutside) showShelfStage(true);
    setView('detail', item);
    if (!animate || fromOutside) {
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
    t.view === 'home' ? '/' : t.view === 'shelf' ? shelfRoute(t.type) : t.item.route;
  /** Push the new entry with its origin (where the visitor was). */
  const push = (t: Target) => {
    const path = pathOf(t);
    if (location.pathname === path) return;
    let state: NavState = {};
    const cur = navState();
    if (t.view === 'detail') {
      if (view === 'detail') state = cur.origin ? { origin: cur.origin, depth: (cur.depth ?? 1) + 1 } : {};
      else if (view === 'home' || view === 'shelf') state = { origin: view, depth: 1 };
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
    if (n.to === 'home' || n.to === 'room') return { view: 'home' };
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
    void navigate({ view: 'home' });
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
    // only shelves site.json still has (e.g. /shelf/vlogs is gone: it lands on the homepage)
    const hasShelf = (type: ItemType) => content.site.shelves.some((s) => s.type === type);
    if (route.name === 'shelf') {
      if (hasShelf(route.type)) t = { view: 'shelf', type: route.type };
    }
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
    if (document.querySelector('.bc-index:not([hidden])')) return; // its own Esc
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
