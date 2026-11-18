/**
 * Audio core. One lazily-created AudioContext (only after a visitor's gesture) with a master gain.
 * Nothing makes a sound unless the global sound toggle is on (roomState.sound, off by default).
 *
 *   audio.click()        // a tiny soft click (room objects use it via the 'room:act' bus event)
 *   audio.context()      // the AudioContext (music player, Web Audio loop); null before a gesture
 *   audio.out()          // master GainNode to connect sources to
 */
import { bus } from '../bus';
import { roomState } from '../room/state';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let gestured = false;

for (const ev of ['pointerdown', 'keydown'] as const) {
  window.addEventListener(
    ev,
    () => {
      gestured = true;
    },
    { once: true, capture: true },
  );
}

function ensure(): AudioContext | null {
  if (!gestured) return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = roomState.get().sound ? 1 : 0;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

// the global toggle mutes/unmutes everything (with a short ramp, no pops)
roomState.on('sound', (s) => {
  if (!ctx || !master) return;
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setTargetAtTime(s.sound ? 1 : 0, ctx.currentTime, 0.05);
});

export const audio = {
  context: ensure,
  out(): AudioNode | null {
    ensure();
    return master;
  },
  get enabled() {
    return roomState.get().sound;
  },
  setEnabled(on: boolean) {
    roomState.set({ sound: on });
    if (on) ensure();
  },
  /** A tiny soft click (filtered noise blip). Silent unless sound is on. */
  click(strength = 1) {
    if (!roomState.get().sound) return;
    const c = ensure();
    if (!c || !master) return;
    const len = Math.floor(c.sampleRate * 0.03);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 6);
    const src = c.createBufferSource();
    src.buffer = buf;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2400;
    bp.Q.value = 1.2;
    const g = c.createGain();
    g.gain.value = 0.18 * strength;
    src.connect(bp).connect(g).connect(master);
    src.start();
  },
};

bus.on('room:act', () => audio.click());
