/**
 * Music engine (lazy-loaded the first time the visitor plays something). It follows roomState:
 * `musicPlaying`, `track`, `volume`. Plays /content/music tracks through an <audio> element, or the
 * built-in generated lo-fi loop when there are none. Everything goes through audio.out(), so the
 * global sound toggle mutes it.
 */
import { content } from '../content';
import { roomState } from '../room/state';
import { audio } from './index';
import type { Lofi } from './lofi';

export interface TrackInfo {
  title: string;
  artist?: string;
  /** null = the built-in generated loop. */
  src: string | null;
}

export const BUILTIN: TrackInfo = { title: 'Slow Static', artist: 'Built-in lo-fi loop', src: null };

/** Local tracks, or the built-in loop when there are none. (An embed replaces both: see the panel.) */
export const tracks = (): TrackInfo[] => (content.room.music.tracks.length ? content.room.music.tracks : [BUILTIN]);

export const trackIndex = (): number => {
  const n = tracks().length;
  return ((roomState.get().track % n) + n) % n;
};
export const currentTrack = (): TrackInfo => tracks()[trackIndex()];

let musicGain: GainNode | null = null;
let el: HTMLAudioElement | null = null;
let lofi: Lofi | null = null;
let playingIdx = -1; // which track is actually sounding
let starting = 0;

const level = () => Math.pow(roomState.get().volume, 1.6) * 0.9;

function gain(): GainNode | null {
  const c = audio.context();
  const out = audio.out();
  if (!c || !out) return null;
  if (!musicGain) {
    musicGain = c.createGain();
    musicGain.gain.value = level();
    musicGain.connect(out);
  }
  return musicGain;
}

function stopSound() {
  starting++;
  lofi?.stop();
  lofi = null;
  if (el) {
    el.pause();
  }
  playingIdx = -1;
}

async function startSound() {
  const my = ++starting;
  const c = audio.context();
  const g = gain();
  if (!c || !g) {
    roomState.set({ musicPlaying: false });
    return;
  }
  const idx = trackIndex();
  const t = tracks()[idx];
  lofi?.stop();
  lofi = null;
  el?.pause();
  playingIdx = idx;
  if (t.src === null) {
    const { startLofi } = await import('./lofi');
    if (my !== starting) return;
    lofi = startLofi(c, g);
  } else {
    if (!el) {
      el = new Audio();
      el.preload = 'auto';
      el.addEventListener('ended', () => {
        const n = tracks().length;
        if (n === 1) {
          el!.currentTime = 0;
          void el!.play();
        } else roomState.set({ track: roomState.get().track + 1 });
      });
      el.addEventListener('error', () => {
        if (playingIdx >= 0 && roomState.get().musicPlaying) roomState.set({ musicPlaying: false });
      });
      c.createMediaElementSource(el).connect(g);
    }
    el.src = t.src;
    try {
      await el.play();
    } catch {
      if (my === starting) roomState.set({ musicPlaying: false });
    }
  }
}

let ready = false;
/** Idempotent: hooks the engine up to the room state. */
export function initMusic(): void {
  if (ready) return;
  ready = true;
  roomState.on('musicPlaying', (s) => (s.musicPlaying ? void startSound() : stopSound()));
  roomState.on('track', (s) => {
    if (s.musicPlaying && trackIndex() !== playingIdx) void startSound();
  });
  // turning the global sound off stops the music (it would play silently otherwise)
  roomState.on('sound', (st) => {
    if (!st.sound && st.musicPlaying) roomState.set({ musicPlaying: false });
  });
  roomState.on('volume', () => {
    if (musicGain) musicGain.gain.setTargetAtTime(level(), musicGain.context.currentTime, 0.03);
  });
  if (roomState.get().musicPlaying) void startSound();
}

/** Position and length in seconds (length null for the endless built-in loop, which reports its cycle position). */
export function progress(): { pos: number; dur: number | null; cycle?: number } {
  if (lofi) return { pos: lofi.position(), dur: null, cycle: 64 * (60 / 70 / 2) };
  if (el && playingIdx >= 0 && isFinite(el.duration)) return { pos: el.currentTime, dur: el.duration };
  return { pos: 0, dur: null };
}

/** Seek (file tracks only). */
export function seek(frac: number): void {
  if (el && isFinite(el.duration)) el.currentTime = Math.max(0, Math.min(1, frac)) * el.duration;
}
