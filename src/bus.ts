/** Tiny typed event bus. All cross-module communication goes through here. */
import type { CursorState, Filter, ItemType } from './types';

export type View = 'room' | 'shelf' | 'detail';
export type NavTarget = { to: 'room' } | { to: 'shelf'; type: ItemType; select?: string };

export interface Events {
  /** Selection changed on the shelf. source = how it happened. */
  'shelf:select': { id: string; index: number; source: 'key' | 'button' | 'wheel' | 'drag' | 'click' | 'api' | 'init' };
  'shelf:filter': { filter: Filter };
  /** Request to open a tape (shelf click/Enter, ABOUT button, list view link). */
  'tape:open': { id: string; origin: 'shelf' | 'about' | 'list' | 'route' };
  'detail:opened': { id: string };
  /** Request to close the detail page (CLOSE button, Esc, browser back). */
  'detail:close': { origin: 'button' | 'key' | 'route' };
  'detail:closed': { id: string };
  'cursor:state': { state: CursorState; label?: string };
  /** Cursor anchor: pin the cursor to a viewport point (e.g. during open transition); null releases it. */
  'cursor:pin': { x: number; y: number } | null;
  'view:mode': { mode: 'shelf' | 'list' };
  /** Open the accessible "list all" index (footer link). */
  'index:open': Record<string, never>;
  /** Request navigation (RK logo, header tabs, room objects). The router owns the URL. */
  'nav:go': NavTarget;
  /** Where the app is now (header tabs + RK logo follow this). */
  'nav:state': { view: View; shelf: ItemType | null };
  /** The bookcase changed its active shelf by itself (↑/↓, wheel, swipe, dimmed-shelf click). */
  'shelf:changed': { type: ItemType };
}

type Handler<T> = (payload: T) => void;
const handlers = new Map<keyof Events, Set<Handler<any>>>();

export const bus = {
  on<K extends keyof Events>(type: K, fn: Handler<Events[K]>): () => void {
    if (!handlers.has(type)) handlers.set(type, new Set());
    handlers.get(type)!.add(fn);
    return () => handlers.get(type)!.delete(fn);
  },
  emit<K extends keyof Events>(type: K, payload: Events[K]): void {
    handlers.get(type)?.forEach((fn) => fn(payload));
  },
};
