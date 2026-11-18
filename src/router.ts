/**
 * History API router. Three views:
 *   room    "/"                     the illustrated opening screen
 *   shelf   "/shelf/<projects|…>"   the bookcase, one shelf active
 *   detail  "/projects/<id>" etc.   an item, with its shelf behind it
 * Room ↔ shelf zooms the room camera; shelf ↔ detail is the cover flip / torn reveal.
 * Closing a detail goes back to its shelf; the RK logo always goes to the room.
 */
import gsap from 'gsap';
import { bus, type NavTarget, type View } from './bus';
import { byId, content } from './content';
import { parsePath, shelfRoute } from './routes';
import type { Item, ItemType, ShelfAPI } from './types';
import type { RoomAPI } from './room';
import { openInstant, openTransition } from './transition/open';
import { closeTransition } from './transition/close';
import { swapDetail } from './transition/swap';

type Target = { view: 'room' } | { view: 'shelf'; type: ItemType; select?: string } | { view: 'detail'; item: Item };

export function initRouter(shelf: ShelfAPI, room: RoomAPI): void {
  const html = document.documentElement;
  const shelfEl = document.getElementById('shelf')!;
  const baseTitle = document.title;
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

  const announce = () => bus.emit('nav:state', { view: view ?? 'room', shelf: view === 'room' ? null : shelf.activeType() });
  const setView = (v: View, item?: Item) => {
    view = v;
    currentId = item?.id ?? null;
    html.dataset.view = v;
    if (item) document.title = `${item.title} — ${content.site.name}`;
    else if (v === 'shelf') document.title = `${label(shelf.activeType())} — ${content.site.name}`;
    else document.title = baseTitle;
    descMeta().content = item ? item.description.replace(/^TODO:\s*/, '') : baseDesc;
    announce();
  };

  const showShelfStage = (on: boolean) => {
    shelf.setStage(on);
    gsap.set(shelfEl, { opacity: on ? 1 : 0 });
  };

  /** Bring the app to `t`. `animate` = false for first load / deep links. */
  async function goto(t: Target, animate: boolean): Promise<void> {
    // ---------- to the room ----------
    if (t.view === 'room') {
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
    const fromRoom = view === 'room' || view === null;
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

  const pathOf = (t: Target) => (t.view === 'room' ? '/' : t.view === 'shelf' ? shelfRoute(t.type) : t.item.route);
  const push = (path: string) => {
    if (location.pathname !== path) history.pushState({}, '', path);
  };
  const navigate = (t: Target) => {
    push(pathOf(t));
    return enqueue(() => goto(t, true));
  };

  /* ---------- requests ---------- */
  bus.on('nav:go', (n: NavTarget) => {
    if (n.to === 'item') {
      const item = byId(n.id);
      if (item) void navigate({ view: 'detail', item });
      return;
    }
    void navigate(n.to === 'room' ? { view: 'room' } : { view: 'shelf', type: n.type, select: n.select });
  });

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
    let t: Target = { view: 'room' };
    if (route.name === 'shelf') t = { view: 'shelf', type: route.type };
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
  void fromLocation(false);
}
