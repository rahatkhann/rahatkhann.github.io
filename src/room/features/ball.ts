/**
 * The soccer ball: 2D physics on the floor plane.
 *
 *  - Click = a kick away from the side you clicked (click its left side → it goes right), harder the
 *    closer to the edge. Press, drag and release = a flick in the drag's direction and speed.
 *  - It rolls: its rotation follows the distance travelled (angle = distance / radius), friction
 *    slows it smoothly, a hard kick makes it hop a little (damped bounces), and it shrinks slightly
 *    as it rolls back towards the wall (the floor's one-point perspective) and grows coming forward.
 *  - It bounces off the walls, the desk legs, the chair, the bookcase base, the TV cabinet and the
 *    kitten's bowl, losing energy each time. Once it has been still for ~6s it rolls slowly home.
 *  - The simulation runs at a fixed 120Hz; frames draw the state interpolated between two steps,
 *    so motion is smooth at any refresh rate. It only runs while the ball moves (and pauses with the
 *    room: hidden tab, room off stage).
 *  - Reduced motion: a small nudge in place.
 *
 * Coordinates: the floor plane is (x, y) in scene units, where y is the screen y of the ball's
 * contact point (840 = the wall's foot, larger = nearer). The kitten uses `ballApi` to chase it.
 */
import { reducedMotion } from '../../motion';
import { FLOOR_Y } from '../art/base';
import { SCENE_W, layout, scaleOf, toScene } from '../layout';
import type { RoomCtx } from '../ctx';

/** The ball's own drawing: centre + radius (art/right.ts). */
const C = { x: 1296, y: 906 };
const R = 34;

const STEP = 1 / 120;
const G = 1900; // gravity for the little hops (units/s²)
const FRICTION_K = 0.85; // proportional rolling drag (1/s)
const FRICTION_C = 34; // constant rolling resistance (units/s²)
const WALL_E = 0.55; // restitution off walls + furniture
const HOP_E = 0.42; // restitution of a hop on the floor
const IDLE_HOME_MS = 6000;
const VP_Y = 420; // the floor's vanishing point (art/base.ts)

export interface BallApi {
  /** Contact point on the floor (scene units) and whether it is moving. */
  pos(): { x: number; y: number; moving: boolean };
  /** Add velocity (units/s) on the floor plane, plus an optional hop. */
  push(vx: number, vy: number, hop?: number): void;
  /** Its home spot. */
  home: { x: number; y: number };
}

let api: BallApi | null = null;
/** The ball, once the room has set it up (null if it is switched off). */
export const ballApi = (): BallApi | null => api;

/** Footprints on the floor plane (x0, x1, y0, y1): things that stand on the floor. */
function obstacles(): [number, number, number, number][] {
  const d = layout.desk, b = layout.bookcase;
  const chair = toScene('chair', 228, 895);
  const chairR = toScene('chair', 352, 895);
  const cons0 = toScene('console', 1198, 852), cons1 = toScene('console', 1567, 852);
  const list: [number, number, number, number][] = [
    [d.x + 8, d.x + 132, 0, FLOOR_Y + 14], // desk pedestal
    [d.x + d.w - 24, d.x + d.w - 10, 0, FLOOR_Y + 12], // desk leg
    [chair[0], chairR[0], FLOOR_Y + 26, chair[1] - 2], // chair (front legs at its anchor)
    [b.x, b.x + b.w, 0, FLOOR_Y + 16], // bookcase base
    [cons0[0], cons1[0], 0, FLOOR_Y + 14], // TV cabinet
  ];
  if (layout.place.backpack) {
    const l = toScene('backpack', -40, 0), r = toScene('backpack', 40, 0);
    list.push([l[0], r[0], 0, l[1] + 8]); // the backpack against the wall
  }
  const bowl = layout.bowl;
  if (bowl) list.push([bowl.x - bowl.w / 2, bowl.x + bowl.w / 2, bowl.y - 8, bowl.y + 2]);
  return list;
}

export function initBall(ctx: RoomCtx, register: (spec: Parameters<RoomCtx['register']>[0]) => SVGGraphicsElement | null): void {
  const { svg, ambient } = ctx;
  const el = svg.querySelector<SVGGElement>('[data-obj="ball"]');
  if (!el) return;
  const rolls = [...el.querySelectorAll<SVGGElement>('.ball-roll')];
  const spin = el.querySelector<SVGGElement>('.ball-spin');
  const shadow = el.querySelector<SVGPathElement>('.ball-shadow');
  const ko = el.querySelector<SVGPathElement>('.ko');
  const sb = scaleOf('ball'); // the ball's layout scale
  const [hx, hy] = toScene('ball', C.x, C.y + R); // home contact point
  const rs = R * sb; // radius in scene units (at home depth)
  const f = (y: number) => (y - VP_Y) / (FLOOR_Y - VP_Y); // perspective factor
  const fHome = f(hy);
  const ry = () => rs * 0.32; // the ball's footprint depth on the foreshortened floor
  const bounds = { x0: 24, x1: SCENE_W - 24, y0: FLOOR_Y + 10, y1: 968 };
  const obs = obstacles();

  // state now + at the previous step (rendering interpolates between them)
  const s = { x: hx, y: hy, vx: 0, vy: 0, h: 0, vh: 0, a: 0 };
  const p = { ...s };
  let acc = 0;
  let running = false;
  let homing = false;
  let idleTimer = 0;
  let stopTick: (() => void) | null = null;

  const draw = (x: number, y: number, h: number, a: number) => {
    const k = f(y) / fHome; // perspective scale
    const dx = (x - hx) / sb, dy = (y - hy) / sb, dh = h / sb;
    const cx = C.x + dx, cy = C.y + R + dy - R * k - dh; // the centre sits r·k above the contact point
    const tf = `translate(${cx.toFixed(2)} ${cy.toFixed(2)}) scale(${k.toFixed(4)}) translate(${-C.x} ${-C.y})`;
    for (const g of rolls) g.setAttribute('transform', tf);
    spin?.setAttribute('transform', `rotate(${((a * 180) / Math.PI).toFixed(2)} ${C.x} ${C.y})`);
    ko?.setAttribute('transform', tf);
    if (shadow) {
      const lift = Math.min(0.45, h / 160);
      const ks = k * (1 - lift);
      shadow.setAttribute('transform', `translate(${(C.x + dx).toFixed(2)} ${(C.y + R + dy).toFixed(2)}) scale(${ks.toFixed(4)}) translate(${-C.x} ${-(C.y + R)})`);
      shadow.style.opacity = String(1 - lift * 1.2);
    }
  };

  const collide = () => {
    const rx = rs * (f(s.y) / fHome), rY = ry();
    // room bounds
    if (s.x < bounds.x0 + rx) (s.x = bounds.x0 + rx), (s.vx = Math.abs(s.vx) * WALL_E);
    else if (s.x > bounds.x1 - rx) (s.x = bounds.x1 - rx), (s.vx = -Math.abs(s.vx) * WALL_E);
    if (s.y < bounds.y0) (s.y = bounds.y0), (s.vy = Math.abs(s.vy) * WALL_E);
    else if (s.y > bounds.y1) (s.y = bounds.y1), (s.vy = -Math.abs(s.vy) * 0.25); // the front edge: no wall, it just stops there
    // furniture (only when low enough to touch it)
    if (s.h > 30) return;
    for (const [x0, x1, y0, y1] of obs) {
      const L = x0 - rx, Rr = x1 + rx, T = y0 - rY, B = y1 + rY;
      if (s.x <= L || s.x >= Rr || s.y <= T || s.y >= B) continue;
      // push out along the shallowest side, reflect that component
      const pen = [s.x - L, Rr - s.x, s.y - T, B - s.y];
      const m = pen.indexOf(Math.min(...pen));
      const e = homing ? 0 : WALL_E;
      if (m === 0) (s.x = L), (s.vx = -Math.abs(s.vx) * e);
      else if (m === 1) (s.x = Rr), (s.vx = Math.abs(s.vx) * e);
      else if (m === 2) (s.y = T), (s.vy = -Math.abs(s.vy) * e);
      else (s.y = B), (s.vy = Math.abs(s.vy) * e);
    }
  };

  const step = () => {
    Object.assign(p, s);
    if (homing) {
      // roll slowly home: steer towards it, arrive gently
      const ex = hx - s.x, ey = hy - s.y, dist = Math.hypot(ex, ey);
      if (dist < 0.6) {
        s.x = hx;
        s.y = hy;
        s.vx = s.vy = 0;
        homing = false;
      } else {
        const want = Math.min(95, dist * 1.4);
        const t = 1 - Math.exp(-STEP * 3);
        s.vx += ((ex / dist) * want - s.vx) * t;
        s.vy += ((ey / dist) * want - s.vy) * t;
      }
    } else {
      // rolling friction (only on the floor)
      if (s.h <= 0) {
        const v = Math.hypot(s.vx, s.vy);
        if (v > 0) {
          const nv = Math.max(0, v * Math.exp(-FRICTION_K * STEP) - FRICTION_C * STEP);
          s.vx *= nv / v;
          s.vy *= nv / v;
        }
      }
    }
    // hops
    if (s.h > 0 || s.vh > 0) {
      s.vh -= G * STEP;
      s.h += s.vh * STEP;
      if (s.h <= 0) {
        s.h = 0;
        s.vh = -s.vh * HOP_E;
        if (s.vh < 70) s.vh = 0;
        else ctx.audio.click(Math.min(1, s.vh / 400) * 0.6);
      }
    }
    const ox = s.x, oy = s.y;
    s.x += s.vx * STEP;
    s.y += s.vy * STEP;
    collide();
    // roll: the angle follows the distance travelled (sideways = full turn; in depth it reads less)
    const k = f(s.y) / fHome;
    const dx = s.x - ox, dy = s.y - oy;
    const dir = Math.abs(dx) >= Math.abs(dy) * 0.25 ? Math.sign(dx) : Math.sign(dy);
    if (s.h <= 0) s.a += (dir * Math.hypot(dx, dy * 0.7)) / (rs * k);
    else s.a += dx / (rs * k) * 0.4; // spinning a little in the air
  };

  const atRest = () => !homing && s.h === 0 && s.vh === 0 && Math.hypot(s.vx, s.vy) < 3;

  const tick = (dt: number) => {
    acc += Math.min(dt, 0.1);
    while (acc >= STEP) {
      step();
      acc -= STEP;
    }
    const t = acc / STEP;
    draw(p.x + (s.x - p.x) * t, p.y + (s.y - p.y) * t, p.h + (s.h - p.h) * t, p.a + (s.a - p.a) * t);
    if (atRest()) sleep();
  };

  const wake = () => {
    window.clearTimeout(idleTimer);
    if (running) return;
    running = true;
    acc = 0;
    Object.assign(p, s);
    stopTick = ambient.tick(tick);
  };
  const sleep = () => {
    running = false;
    stopTick?.();
    stopTick = null;
    s.vx = s.vy = 0;
    draw(s.x, s.y, s.h, s.a);
    // idle → roll home
    if (Math.hypot(s.x - hx, s.y - hy) > 2) {
      idleTimer = window.setTimeout(() => {
        homing = true;
        wake();
      }, IDLE_HOME_MS);
    }
  };

  const push = (vx: number, vy: number, hop = 0) => {
    if (reducedMotion()) return nudge(Math.sign(vx) || 1);
    homing = false;
    s.vx += vx;
    s.vy += vy;
    if (hop > 0 && s.h === 0) s.vh = Math.max(s.vh, hop);
    wake();
  };

  /** Reduced motion: a small nudge in place. */
  let nudging = 0;
  const nudge = (dir: number) => {
    window.clearTimeout(nudging);
    draw(s.x + dir * 3, s.y, 0, s.a + dir * 0.25);
    nudging = window.setTimeout(() => draw(s.x, s.y, 0, s.a), 260);
  };

  /** Client point → scene point. */
  const toSceneXY = (cx: number, cy: number) => {
    const m = svg.getScreenCTM();
    if (!m) return { x: cx, y: cy };
    const q = new DOMPoint(cx, cy).matrixTransform(m.inverse());
    return { x: q.x, y: q.y };
  };
  /** Where the ball's centre is on screen now (scene units). */
  const centre = () => {
    const k = f(s.y) / fHome;
    return { x: s.x, y: s.y - rs * k - s.h, r: rs * k };
  };

  /* ---------- input: click = kick from the clicked side; drag + release = flick ---------- */
  let down: { x: number; y: number; t: number; id: number } | null = null;
  let samples: { x: number; y: number; t: number }[] = [];
  let flicked = false;
  el.style.touchAction = 'none';
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const q = toSceneXY(e.clientX, e.clientY);
    down = { ...q, t: e.timeStamp, id: e.pointerId };
    samples = [{ ...q, t: e.timeStamp }];
    flicked = false;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* not capturable */
    }
  });
  el.addEventListener('pointermove', (e) => {
    if (!down || e.pointerId !== down.id) return;
    const q = toSceneXY(e.clientX, e.clientY);
    samples.push({ ...q, t: e.timeStamp });
    if (samples.length > 12) samples.shift();
  });
  const release = (e: PointerEvent) => {
    if (!down || e.pointerId !== down.id) return;
    const q = toSceneXY(e.clientX, e.clientY);
    const moved = Math.hypot(q.x - down.x, q.y - down.y);
    down = null;
    if (moved < 10) return; // a click: the kick happens in act()
    // a flick: the gesture's velocity over its last ~90ms
    const now = e.timeStamp;
    const recent = samples.filter((p0) => now - p0.t <= 90);
    const a = recent[0] ?? samples[0];
    const dt = Math.max(16, now - a.t) / 1000;
    let vx = (q.x - a.x) / dt, vy = (q.y - a.y) / dt;
    const sp = Math.hypot(vx, vy);
    const MAX = 1150;
    if (sp > MAX) (vx *= MAX / sp), (vy *= MAX / sp);
    if (sp < 60) return;
    flicked = true;
    push(vx * 0.9, vy * 0.45, Math.min(260, sp * 0.18));
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', () => (down = null));

  let lastPointer: { x: number; y: number } | null = null;
  el.addEventListener('pointerdown', (e) => (lastPointer = toSceneXY(e.clientX, e.clientY)), { capture: true });

  register({
    id: 'ball',
    aria: 'Soccer ball: kick it',
    act: ({ source }) => {
      if (flicked) {
        flicked = false;
        return;
      }
      if (reducedMotion()) {
        const side = lastPointer && source === 'pointer' ? Math.sign(centre().x - lastPointer.x) || 1 : Math.random() < 0.5 ? -1 : 1;
        return nudge(side);
      }
      const c = centre();
      let ox: number, oy: number;
      if (source === 'pointer' && lastPointer) {
        ox = c.x - lastPointer.x;
        oy = c.y - lastPointer.y;
      } else {
        // keyboard / guide / terminal: a kick from a random side, slightly forward
        ox = (Math.random() < 0.5 ? -1 : 1) * c.r * 0.7;
        oy = -c.r * 0.2;
      }
      const off = Math.hypot(ox, oy);
      const edge = Math.min(1, off / c.r); // 0 = dead centre, 1 = the rim
      const ux = off ? ox / off : 1, uy = off ? oy / off : 0;
      const power = 260 + 640 * Math.pow(edge, 0.8);
      // the floor is foreshortened: depth moves less on screen than the same push sideways
      push(ux * power, uy * power * 0.26, edge > 0.55 ? power * 0.42 : 0);
    },
  });

  api = {
    pos: () => ({ x: s.x, y: s.y, moving: running }),
    push,
    home: { x: hx, y: hy },
  };
  draw(s.x, s.y, 0, 0);
}
