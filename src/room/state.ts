/**
 * Room state store: everything a visitor can change in the room, in one typed place.
 *
 * Every feature reads and writes the room through this store, never through each other:
 *   - the window knobs and the terminal's `weather rain` both do `roomState.set({ weatherMode: 'rain' })`
 *   - the window feature subscribes (`roomState.on('weather', …)`) and redraws.
 * Some keys are remembered across visits (localStorage, best effort); the rest reset per load.
 */
import defaults from '../generated/room-defaults.json';
import type { RoomDefaults, Scenery, Weather } from '../types';

export type Sky = 'day' | 'evening' | 'night';

export interface RoomState {
  /** What the visitor chose: a weather, or 'live' (real LA weather via Open-Meteo). */
  weatherMode: Weather | 'live';
  /** What the window shows now ('live' resolved; falls back to 'clear'). */
  weather: Weather;
  scenery: Scenery;
  /** From the visitor's clock (window feature keeps it current). */
  sky: Sky;
  /** Pendant (main) light. Off = the dim night palette. */
  mainLight: boolean;
  deskLamp: boolean;
  /** Curtain openness: 0 = closed, 1 = fully open. */
  curtains: number;
  tvOn: boolean;
  /** Index into content.room.tv.channels (the vlogs channel expands to one channel per vlog). */
  tvChannel: number;
  musicPlaying: boolean;
  /** Track index (built-in ambient loop when there are no tracks). */
  track: number;
  /** 0..1 */
  volume: number;
  /** Global sound toggle (header speaker). Off by default; nothing ever autoplays. */
  sound: boolean;
}

type Key = keyof RoomState;
type Listener = (state: RoomState, changed: Key[]) => void;

/** Remembered across visits. */
const PERSIST: Key[] = ['weatherMode', 'scenery', 'mainLight', 'deskLamp', 'curtains', 'volume', 'sound', 'track'];
const STORAGE = 'rk-room';

function skyNow(d = new Date()): Sky {
  const h = d.getHours() + d.getMinutes() / 60;
  if (h >= 7 && h < 17.5) return 'day';
  if ((h >= 17.5 && h < 20.5) || (h >= 5.5 && h < 7)) return 'evening';
  return 'night';
}

function load(): Partial<RoomState> {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE) || '{}');
    const out: Partial<RoomState> = {};
    for (const k of PERSIST) if (k in raw) (out as Record<string, unknown>)[k] = raw[k];
    return out;
  } catch {
    return {};
  }
}
function save(s: RoomState) {
  try {
    const out: Record<string, unknown> = {};
    for (const k of PERSIST) out[k] = s[k];
    localStorage.setItem(STORAGE, JSON.stringify(out));
  } catch {
    /* private mode / blocked storage: just don't remember */
  }
}

// (not content.json: the homepage shares this store and never loads the full content)
const cfg = defaults as RoomDefaults;
let state: RoomState = {
  weatherMode: cfg.weather,
  weather: cfg.weather === 'live' ? 'clear' : cfg.weather,
  scenery: cfg.scenery,
  sky: skyNow(),
  mainLight: true,
  deskLamp: true,
  curtains: 1,
  tvOn: false,
  tvChannel: 0,
  musicPlaying: false, // never autoplay, even if it was playing last visit
  track: 0,
  volume: 0.6,
  sound: false,
  ...load(),
};
if (state.weatherMode !== 'live') state.weather = state.weatherMode;

const listeners = new Map<Key | '*', Set<Listener>>();

export const roomState = {
  get(): Readonly<RoomState> {
    return state;
  },
  /** Merge a patch; listeners of the changed keys (and '*') are called once each. */
  set(patch: Partial<RoomState>) {
    const changed = (Object.keys(patch) as Key[]).filter((k) => patch[k] !== undefined && patch[k] !== state[k]);
    if (!changed.length) return;
    state = { ...state, ...patch };
    if (changed.some((k) => PERSIST.includes(k))) save(state);
    const called = new Set<Listener>();
    for (const k of [...changed, '*' as const]) {
      listeners.get(k)?.forEach((fn) => {
        if (called.has(fn)) return;
        called.add(fn);
        fn(state, changed);
      });
    }
  },
  /** Subscribe to one key (or '*'). Returns an unsubscribe function. */
  on(key: Key | '*', fn: Listener): () => void {
    if (!listeners.has(key)) listeners.set(key, new Set());
    listeners.get(key)!.add(fn);
    return () => listeners.get(key)!.delete(fn);
  },
  skyNow,
};
