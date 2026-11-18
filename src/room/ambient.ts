/**
 * Ambient animation control: every looping room animation registers here, so they all pause together
 * when the tab is hidden or the room is off stage (shelf/detail on top), and never run at all under
 * prefers-reduced-motion.
 *
 *   ambient.add(gsap.timeline({ repeat: -1 }).to(...))   // a GSAP loop (returned; paused if not active)
 *   ambient.tick((dt, t) => { ... })                      // a per-frame callback (dt, t in seconds)
 *   ambient.every(1000, () => { ... })                    // a slow timer (clock hands, VCR clock), also paused
 *
 * One-shot reactions to a click (a puff of smoke, a kick) do not need to register: they are short.
 * Under reduced motion they should jump to their end state instead of animating.
 */
import { bus } from '../bus';
import { onReducedMotionChange, reducedMotion } from '../motion';

interface Playable {
  pause(): unknown;
  play(): unknown;
}

const loops = new Set<Playable>();
const ticks = new Set<(dt: number, t: number) => void>();
const timers = new Set<{ ms: number; fn: () => void; id: number }>();
let onStage = true;
let raf = 0;
let last = 0;

const active = () => onStage && !document.hidden && !reducedMotion();

function frame(now: number) {
  raf = 0;
  if (!active()) return;
  const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
  last = now;
  ticks.forEach((fn) => fn(dt, now / 1000));
  if (ticks.size) raf = requestAnimationFrame(frame);
}

function apply() {
  const on = active();
  loops.forEach((l) => (on ? l.play() : l.pause()));
  const clocks = onStage && !document.hidden; // timers are information (clocks): they ignore reduced motion
  timers.forEach((t) => {
    window.clearInterval(t.id);
    t.id = clocks ? window.setInterval(t.fn, t.ms) : 0;
  });
  if (on && ticks.size && !raf) {
    last = 0;
    raf = requestAnimationFrame(frame);
  }
}

document.addEventListener('visibilitychange', apply);
bus.on('room:stage', ({ on }) => {
  onStage = on;
  apply();
});
onReducedMotionChange(apply);

export const ambient = {
  add<T extends Playable>(loop: T): T {
    loops.add(loop);
    if (!active()) loop.pause();
    return loop;
  },
  remove(loop: Playable) {
    loops.delete(loop);
  },
  tick(fn: (dt: number, t: number) => void): () => void {
    ticks.add(fn);
    apply();
    return () => ticks.delete(fn);
  },
  /** setInterval that pauses with the room. Clock-like updates still run under reduced motion (they are state, not motion). */
  every(ms: number, fn: () => void): () => void {
    const t = { ms, fn, id: 0 };
    timers.add(t);
    t.id = onStage && !document.hidden ? window.setInterval(fn, ms) : 0;
    return () => {
      window.clearInterval(t.id);
      timers.delete(t);
    };
  },
  get active() {
    return active();
  },
};
