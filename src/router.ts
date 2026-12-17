/**
 * History API router. The site is one page with an overlay:
 *   home    "/"                     the intro (src/home) followed by the full-screen bookcase
 *   detail  "/projects/<id>" etc.   an item, over the homepage
 * "/shelf/<projects|…>" (old links, the nav) lands on "/" scrolled to the bookcase with that shelf
 * active. Shelf ↔ detail is the cover flip / torn reveal when the bookcase is on screen, a fade when
 * it isn't (e.g. the Resume link up in the intro).
 *
 * The illustrated room (src/room) is kept in the repo but no longer part of the site: nothing here
 * imports it, so it isn't bundled. "/room" lands on the homepage.
 */
import gsap from 'gsap';
import { bus, type NavTarget, type View } from './bus';
import { byId, content } from './content';
import { parsePath } from './routes';
import type { Item, ItemType, ShelfAPI } from './types';
import { reducedMotion } from './motion';
import { motion } from './theme/tokens';
import { home } from './home';
import { openInstant, openTransition } from './transition/open';
import { closeInstant, closeTransition } from './transition/close';
import { swapDetail } from './transition/swap';

type Target = { view: 'home'; shelf?: ItemType; select?: string } | { view: 'detail'; item: Item };

export interface RouterAPI {
  /** Navigate (pushes history); resolves once the transition has finished. */
  navigate(n: NavTarget): Promise<void>;
  /** The first route has been applied. */
  ready: Promise<void>;
}

/** URL for a navigation request (null for an unknown item). Shelves live on the homepage. */
export function targetPath(n: NavTarget): string | null {
  if (n.to === 'home' || n.to === 'room' || n.to === 'shelf') return '/';
  return byId(n.id)?.route ?? null;
}

/**
 * Where a detail page was opened from, kept in its history entry, so Close and the browser's Back
 * agree: { origin: 'home', depth } (depth = entries since the homepage: 1, or more after "Next tape").
 * Deep links have no origin: Close replaces the entry with the homepage.
 */
export interface NavState {
  origin?: 'home';
  depth?: number;
}
const navState = (): NavState => (history.state as NavState | null) ?? {};

/** The bookcase section fills (most of) the viewport: transitions can fly to and from its tapes. */
export function shelfOnScreen(): boolean {
  const r = document.getElementById('main')?.getBoundingClientRect();
  if (!r) return false;
  return r.top < window.innerHeight * 0.25 && r.bottom > window.innerHeight * 0.75;
}

export function initRouter(shelf: ShelfAPI): RouterAPI {
  const html = document.documentElement;
  const mainEl = document.getElementById('main')!;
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

  let view: View | null = null; // null until the first route has been applied
  let currentId: string | null = null;
  let queue: Promise<void> = Promise.resolve();
  const enqueue = (fn: () => Promise<void>) => {
    queue = queue.then(fn).catch((e) => console.error(e));
    return queue;
  };

  const announce = () => bus.emit('nav:state', { view: view ?? 'home', shelf: shelf.activeType(), back: 'home' });
  const setView = (v: View, item?: Item) => {
    view = v;
    currentId = item?.id ?? null;
    html.dataset.view = v;
    document.title = item ? `${item.title} — ${content.site.name}` : homeTitle;
    descMeta().content = item ? item.description.replace(/^TODO:\s*/, '') : baseDesc;
    announce();
  };

  /** Bring the bookcase section to the top of the viewport. */
  const scrollToShelf = (smooth: boolean) =>
    new Promise<void>((res) => {
      const y = window.scrollY + mainEl.getBoundingClientRect().top;
      if (Math.abs(window.scrollY - y) < 2) return res();
      if (!smooth || reducedMotion()) {
        window.scrollTo(0, y);
        return res();
      }
      window.scrollTo({ top: y, behavior: 'smooth' });
      // smooth scrolling has no reliable end event everywhere: wait until it settles
      let last = -1;
      let still = 0;
      const t0 = performance.now();
      const check = () => {
        const cur = window.scrollY;
        still = Math.abs(cur - last) < 0.5 ? still + 1 : 0;
        last = cur;
        if (still > 3 || performance.now() - t0 > 1500) return res();
        requestAnimationFrame(check);
      };
      requestAnimationFrame(check);
    });

  /** Close the open detail page: flown back into its tape when the bookcase is on screen, else a fade. */
  async function closeDetail(animate: boolean) {
    if (animate && shelfOnScreen()) return closeTransition(shelf);
    const layer = document.getElementById('detail-root')!;
    if (animate && !reducedMotion()) await new Promise<void>((res) => gsap.to(layer, { opacity: 0, duration: motion.baseMs / 1000, ease: 'power1.out', onComplete: res }));
    closeInstant(shelf, { focus: false });
    gsap.set(layer, { clearProps: 'opacity' });
  }

  /** Bring the app to `t`. `animate` = false for first load / deep links. */
  async function goto(t: Target, animate: boolean): Promise<void> {
    if (t.view === 'home') {
      const first = view === null;
      if (view === 'detail') {
        setView('home');
        await closeDetail(animate);
      } else setView('home');
      home.show();
      if (t.shelf) {
        await scrollToShelf(animate && !first);
        await shelf.showShelf(t.shelf, { instant: !animate || first });
        if (t.select) await shelf.selectById(t.select, { instant: !animate || first });
        announce();
      }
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
    if (view === null) home.show();
    const flip = animate && view === 'home' && shelfOnScreen();
    setView('detail', item);
    if (flip) {
      if (shelf.selectedId() !== item.id) await shelf.selectById(item.id);
      announce();
      await openTransition(item, shelf);
    } else {
      await shelf.selectById(item.id, { instant: true });
      announce(); // the active shelf may have changed
      await openInstant(item, shelf);
    }
  }

  const pathOf = (t: Target) => (t.view === 'home' ? '/' : t.item.route);
  /** Push the new entry with its origin (where the visitor was). */
  const push = (t: Target) => {
    const path = pathOf(t);
    if (location.pathname === path) return;
    let state: NavState = {};
    const cur = navState();
    if (t.view === 'detail') {
      if (view === 'detail') state = cur.origin ? { origin: cur.origin, depth: (cur.depth ?? 1) + 1 } : {};
      else if (view === 'home') state = { origin: 'home', depth: 1 };
    }
    history.pushState(state, '', path);
  };
  const navigate = (t: Target) => {
    // plain "home" from a detail opened there: through history, so Back and Close agree
    if (t.view === 'home' && !t.shelf && view === 'detail' && backToOrigin()) return queue;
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
    if (n.to === 'shelf') return { view: 'home', shelf: n.type, select: n.select };
    return { view: 'home' }; // home, and the retired room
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
    void navigate({ view: 'home' });
  });

  /* ---------- URL → state ---------- */
  const hasShelf = (type: ItemType) => content.site.shelves.some((s) => s.type === type);
  const fromLocation = (animate: boolean) => {
    const route = parsePath(location.pathname);
    let t: Target = { view: 'home' };
    // old shelf links: the homepage, scrolled to that shelf (only shelves site.json still has)
    if (route.name === 'shelf' && hasShelf(route.type)) t = { view: 'home', shelf: route.type };
    else if (route.name === 'item') {
      const item = byId(route.id);
      if (item && item.type === route.type && hasShelf(item.type)) t = { view: 'detail', item };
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
