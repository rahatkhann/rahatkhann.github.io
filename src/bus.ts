/** Tiny typed event bus. All cross-module communication goes through here. */
import type { CursorState, Filter, ItemType } from './types';

// 'room' and the room:* events belong to the retired room (src/room), kept so its code still compiles.
export type View = 'home' | 'room' | 'shelf' | 'detail';
/** Navigation requests. `item` opens that item's detail page (from anywhere, with its shelf behind). */
export type NavTarget = { to: 'home' } | { to: 'room' } | { to: 'shelf'; type: ItemType; select?: string } | { to: 'item'; id: string };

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
  /** Open the Room guide panel (footer link): every interactive object as a plain button list. */
  'guide:open': Record<string, never>;
  /** Request navigation (RK logo, header tabs, room objects). The router owns the URL. */
  'nav:go': NavTarget;
  /** Where the app is now (header tabs + RK logo follow this). */
  'nav:state': { view: View; shelf: ItemType | null; /** Where "back" goes from a shelf (its origin). */ back: 'home' | 'room' };
  /** "Back" from a shelf (its back button, Esc): to where it was opened from (homepage or room). */
  'nav:back': Record<string, never>;
  /** The bookcase changed its active shelf by itself (↑/↓, wheel, swipe, dimmed-shelf click). */
  'shelf:changed': { type: ItemType };
  /** The room's SVG is mounted and its objects registered (features can query the DOM now). */
  'room:ready': Record<string, never>;
  /** The room just came on / went off stage (router). */
  'room:stage': { on: boolean };
  /** A room object was used (pointer, key, guide, terminal); for analytics-free side effects like the soft click. */
  'room:act': { id: string; source: ActSource };
  /** The terminal's `feed`: refill the bowl, the kitten goes to eat. */
  'kitten:feed': Record<string, never>;
  /** The kitten batted at a curtain (the window feature makes it sway). */
  'curtain:bat': { side: 'l' | 'r'; strength: number };
}
export type ActSource = 'pointer' | 'key' | 'guide' | 'terminal';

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
