/** History API router: real URLs, deep links, open/close/swap orchestration. */
import { bus } from './bus';
import { byId, content } from './content';
import { parsePath } from './routes';
import type { Item, ShelfAPI } from './types';
import { openInstant, openTransition } from './transition/open';
import { closeTransition } from './transition/close';
import { swapDetail } from './transition/swap';

type View = 'shelf' | 'detail';

export function initRouter(shelf: ShelfAPI): void {
  const root = document.documentElement;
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

  let view: View = 'shelf';
  let currentId: string | null = null;
  let queue: Promise<void> = Promise.resolve();
  const enqueue = (fn: () => Promise<void>) => {
    queue = queue.then(fn).catch((e) => console.error(e));
    return queue;
  };

  const setView = (v: View, item?: Item) => {
    view = v;
    currentId = item?.id ?? null;
    root.dataset.view = v;
    document.title = item ? `${item.title} — ${content.site.name}` : baseTitle;
    descMeta().content = item ? item.description.replace(/^TODO:\s*/, '') : baseDesc;
  };

  /** Bring the app to the requested state. `how` only matters when opening from the shelf. */
  async function goto(item: Item | null, how: 'flip' | 'instant'): Promise<void> {
    if (!item) {
      if (view === 'detail') {
        setView('shelf');
        await closeTransition(shelf);
      }
      return;
    }
    if (view === 'shelf') {
      setView('detail', item);
      if (how === 'instant') {
        await shelf.selectById(item.id, { instant: true });
        await openInstant(item, shelf);
      } else {
        if (shelf.selectedId() !== item.id) await shelf.selectById(item.id);
        await openTransition(item, shelf);
      }
    } else if (currentId !== item.id) {
      setView('detail', item);
      await swapDetail(item, shelf);
    }
  }

  const push = (path: string) => {
    if (location.pathname !== path) history.pushState({}, '', path);
  };

  bus.on('tape:open', ({ id, origin }) => {
    const item = byId(id);
    if (!item) return;
    push(item.route);
    enqueue(() => goto(item, origin === 'route' ? 'instant' : 'flip'));
  });

  bus.on('detail:close', ({ origin }) => {
    if (view !== 'detail') return;
    if (origin !== 'route') push('/');
    enqueue(() => goto(null, 'flip'));
  });

  const fromLocation = (how: 'flip' | 'instant') => {
    const route = parsePath(location.pathname);
    if (route.name === 'item') {
      const item = byId(route.id);
      if (item && item.type === route.type) {
        // normalize trailing slash etc.
        if (location.pathname !== item.route) history.replaceState({}, '', item.route);
        return enqueue(() => goto(item, how));
      }
    }
    if (location.pathname !== '/') history.replaceState({}, '', '/');
    return enqueue(() => goto(null, how));
  };

  window.addEventListener('popstate', () => void fromLocation('flip'));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && view === 'detail' && !e.defaultPrevented) {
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
  root.dataset.view = 'shelf';
  void fromLocation('instant');
}
