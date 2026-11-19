/**
 * Room feature: the kitten. Always alive: a weighted-random behaviour picker (each behaviour lasts
 * 5–40s) drives a small task queue: walk / jump along waypoints on the floor and the furniture,
 * then an activity in a pose. Everything is drawn with transforms on SVG groups (art/kitten.ts) in
 * one per-frame tick on the room's ambient loop, so it pauses with a hidden tab / the room off stage.
 *
 * Behaviours: sleep (rug, chair, warm TV top; breathing + z z), groom (lick a paw, wash the face),
 * stretch + yawn, watch the weather on the sill (tail flicks; watches the drops when it rains), bat
 * the curtain, chase / paw the ball (ball physics), walk across the desk (typing on the laptop),
 * loaf + slow blink, wander. More sleep at night (visitor's clock) and with the main light off.
 *
 * Click / tap = pet (purr lines, a heart, a soft purr when sound is on); petting a sleeper wakes it
 * and it stretches. The terminal's `pet` and `feed` reach it through the registry and the bus.
 * Only its own body takes clicks (no hit box), and on the desk it lets clicks through entirely, so
 * it never blocks another object. Reduced motion: it stays asleep on the rug; petting shows a heart.
 */
import { bus } from '../../bus';
import { reducedMotion } from '../../motion';
import { FLOOR_Y } from '../art/base';
import { INK, PAPER, SPOT } from '../art/kit';
import { NOOKS } from '../art/bookcase';
import { KIT_PIVOT, kittenArt, type KittenColor } from '../art/kitten';
import { layout, toScene } from '../layout';
import type { RoomCtx } from '../ctx';
import { ballApi } from './ball';

const SVGNS = 'http://www.w3.org/2000/svg';
const BASE = 1.42; // kitten size at the reference floor depth
const REF_DEPTH = 915;
const VP_Y = 420;
const persp = (depth: number) => (depth - VP_Y) / (REF_DEPTH - VP_Y);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

type Surface = 'floor' | 'chair' | 'desk' | 'sill' | 'console' | 'tv' | 'shelf';
type Pose = 'stand' | 'sit' | 'loaf' | 'sleep' | 'stretch';
type Anim = 'none' | 'breathe' | 'groom' | 'blink' | 'watch' | 'bat' | 'eat' | 'type' | 'purr' | 'paw';
interface Spot {
  x: number;
  y: number; // contact y (scene)
  depth: number; // floor-equivalent y, for the perspective scale
  surface: Surface;
}

/* ---------------- waypoints ---------------- */
function waypoints(): Record<string, Spot> {
  const chairSeat = toScene('chair', 290, 754);
  const sill = toScene('window', 216, 510);
  const kb = toScene('laptop', 295, 640);
  const tvTop = toScene('tv', 1421, 552); // left of the antennas
  const cons = toScene('console', 1382, 712);
  const bowl = layout.bowl ?? { x: 1196, y: 884, w: 40 };
  const floor = (x: number, y: number): Spot => ({ x, y, depth: y, surface: 'floor' });
  const desk = (x: number): Spot => ({ x, y: 637, depth: FLOOR_Y + 6, surface: 'desk' });
  return {
    floorL: floor(176, 914),
    chairF: floor(chairSeat[0] + 4, 922),
    floorM: floor(560, 934),
    rug: floor(layout.bookcase.x + layout.bookcase.w / 2, 912),
    floorR: floor(1262, 918),
    bowl: floor(bowl.x + bowl.w / 2 + 12, bowl.y - 3),
    tvF: floor(1468, 908),
    pack: floor(toScene('backpack', 72, 0)[0], toScene('backpack', 0, 0)[1] + 26), // beside the backpack
    chair: { x: chairSeat[0], y: chairSeat[1], depth: 893, surface: 'chair' },
    deskL: desk(layout.desk.x + 112),
    deskKb: desk(kb[0] + 6),
    deskR: desk(layout.desk.x + layout.desk.w - 116),
    sill: { x: sill[0] - 10, y: sill[1], depth: FLOOR_Y - 2, surface: 'sill' },
    sillL: { x: sill[0] - 66, y: sill[1], depth: FLOOR_Y - 2, surface: 'sill' },
    console: { x: cons[0] - 26, y: cons[1], depth: FLOOR_Y + 12, surface: 'console' },
    tv: { x: tvTop[0], y: tvTop[1], depth: FLOOR_Y + 12, surface: 'tv' },
    // the empty nooks beside the photo frames on the two lower bookcase shelves (only while the frames
    // are there): at the bookcase's depth, the kitten's whole body stays inside the nook
    ...(NOOKS.vlog ? { shelfV: { x: NOOKS.vlog.x, y: NOOKS.vlog.floor, depth: FLOOR_Y + 6, surface: 'shelf' as const } } : {}),
    ...(NOOKS.experience ? { shelfE: { x: NOOKS.experience.x, y: NOOKS.experience.floor, depth: FLOOR_Y + 6, surface: 'shelf' as const } } : {}),
  };
}
const EDGES: [string, string, 'walk' | 'jump'][] = [
  ['floorL', 'chairF', 'walk'],
  ['chairF', 'floorM', 'walk'],
  ['floorM', 'rug', 'walk'],
  ['rug', 'floorR', 'walk'],
  ['floorR', 'bowl', 'walk'],
  ['floorR', 'tvF', 'walk'],
  ['floorR', 'pack', 'walk'],
  ['rug', 'pack', 'walk'],
  ['chairF', 'chair', 'jump'],
  ['chair', 'deskKb', 'jump'],
  ['deskL', 'deskKb', 'walk'],
  ['deskKb', 'deskR', 'walk'],
  ['deskL', 'sill', 'jump'],
  ['sill', 'sillL', 'walk'],
  ['deskR', 'floorM', 'jump'],
  ['tvF', 'console', 'jump'],
  ['console', 'tv', 'jump'],
  // up onto the bookcase: the bottom shelf from the rug, then the one above (only with the nooks)
  ['rug', 'shelfV', 'jump'],
  ['shelfV', 'shelfE', 'jump'],
];

type Task =
  | { kind: 'move'; to: Spot; jump: boolean; node?: string; speed?: number }
  | { kind: 'act'; pose: Pose; anim: Anim; dur: number; face?: 1 | -1 }
  | { kind: 'chase'; dur: number }
  | { kind: 'call'; fn: () => void };

export function init(ctx: RoomCtx): void {
  const { svg, content, state, ambient } = ctx;
  if (content.room.objects.kitten?.on === false) return;
  const cfg = content.room.kitten ?? { name: 'TODO', color: 'orange' };
  const named = cfg.name && cfg.name.toUpperCase() !== 'TODO' ? cfg.name : '';
  const scene = svg.querySelector<SVGGElement>('.scene');
  if (!scene) return;

  /* ---------- mount ---------- */
  const posG = document.createElementNS(SVGNS, 'g');
  posG.setAttribute('class', 'kitten-pos');
  posG.innerHTML = `<g class="obj kitten" data-obj="kitten"><g class="i">${kittenArt(cfg.color as KittenColor)}</g></g>`;
  const fx = document.createElementNS(SVGNS, 'g');
  fx.setAttribute('class', 'kitten-fx');
  fx.setAttribute('pointer-events', 'none');
  fx.setAttribute('aria-hidden', 'true');
  // under the night overlay (it dims with the room); its little effects stay on top
  const nightOv = scene.querySelector(':scope > .night-ov');
  scene.insertBefore(posG, nightOv);
  scene.append(fx);
  const objEl = posG.querySelector<SVGGElement>('[data-obj="kitten"]')!;
  const shadowEl = posG.querySelector<SVGElement>('.kit-shadow');
  const poses = new Map<Pose, SVGGElement>();
  posG.querySelectorAll<SVGGElement>('[data-pose]').forEach((g) => poses.set(g.dataset.pose as Pose, g));
  const parts = new Map<string, SVGGElement[]>();
  posG.querySelectorAll<SVGGElement>('[data-k]').forEach((g) => {
    const k = g.dataset.k!;
    parts.set(k, [...(parts.get(k) ?? []), g]);
  });
  const tongue = posG.querySelector<SVGElement>('[data-k="tongue"]');
  const setT = (k: string, tf: string) => parts.get(k)?.forEach((g) => g.setAttribute('transform', tf));
  const rot = (k: string, deg: number, pv: readonly number[]) => setT(k, deg ? `rotate(${deg.toFixed(2)} ${pv[0]} ${pv[1]})` : '');

  const W = waypoints();
  const bowlEl = svg.querySelector<SVGGElement>('.bowl');
  const ballObj = svg.querySelector<SVGGElement>('[data-obj="ball"]');
  const ballEl = ballObj?.closest<SVGGElement>('.scene > *') ?? null; // its layout wrapper
  const bowlFood = svg.querySelector<SVGGElement>('.bowl-food');
  let food = 1;

  /* ---------- state ---------- */
  const k = {
    x: W.rug.x,
    y: W.rug.y,
    depth: W.rug.depth,
    surface: 'floor' as Surface,
    node: 'rug' as string | null,
    face: 1 as 1 | -1,
    pose: 'sleep' as Pose,
    anim: 'breathe' as Anim,
    phase: 0, // walk cycle phase
    t: 0, // time in the current task
  };
  let queue: Task[] = [];
  let task: Task | null = null;
  let jump: { from: Spot; to: Spot; dur: number; peak: number } | null = null;
  let typing: { el: SVGTextElement; line: string; next: number } | null = null;
  let blinkAt = rnd(2, 5);
  let purrUntil = 0;
  let clock = 0;

  /* ---------- graph ---------- */
  const adj = new Map<string, { to: string; jump: boolean }[]>();
  for (const [a, b, kind] of EDGES) {
    if (!W[a] || !W[b]) continue;
    adj.set(a, [...(adj.get(a) ?? []), { to: b, jump: kind === 'jump' }]);
    adj.set(b, [...(adj.get(b) ?? []), { to: a, jump: kind === 'jump' }]);
  }
  const route = (from: string, to: string): { to: string; jump: boolean }[] => {
    if (from === to) return [];
    const prev = new Map<string, { from: string; jump: boolean }>();
    const q = [from];
    const seen = new Set([from]);
    while (q.length) {
      const c = q.shift()!;
      if (c === to) break;
      for (const e of adj.get(c) ?? []) {
        if (seen.has(e.to)) continue;
        seen.add(e.to);
        prev.set(e.to, { from: c, jump: e.jump });
        q.push(e.to);
      }
    }
    const path: { to: string; jump: boolean }[] = [];
    for (let c = to; c !== from; ) {
      const p = prev.get(c);
      if (!p) return [];
      path.unshift({ to: c, jump: p.jump });
      c = p.from;
    }
    return path;
  };
  /** Tasks that take the kitten from wherever it is to a waypoint. */
  const travel = (to: string, speed?: number): Task[] => {
    const out: Task[] = [];
    let from = k.node;
    if (!from) {
      // somewhere on the floor (after chasing the ball): walk to the nearest floor waypoint first
      let best = 'rug', bd = Infinity;
      for (const [id, s] of Object.entries(W)) {
        if (s.surface !== 'floor') continue;
        const d = Math.hypot(s.x - k.x, (s.y - k.y) * 2);
        if (d < bd) (bd = d), (best = id);
      }
      if (W[to].surface === 'floor' && best !== to && route(best, to).every((e) => !e.jump)) {
        out.push({ kind: 'move', to: W[to], jump: false, node: to, speed });
        return out;
      }
      out.push({ kind: 'move', to: W[best], jump: false, node: best, speed });
      from = best;
    }
    for (const e of route(from, to)) out.push({ kind: 'move', to: W[e.to], jump: e.jump, node: e.to, speed });
    return out;
  };

  /* ---------- behaviours ---------- */
  const night = () => {
    const h = new Date().getHours();
    return h >= 22 || h < 7;
  };
  const sleepy = () => (night() ? 3 : 1) * (state.get().mainLight ? 1 : 3);
  const act = (pose: Pose, anim: Anim, dur: number, face?: 1 | -1): Task => ({ kind: 'act', pose, anim, dur, face });
  const behaviours: { name: string; w: () => number; plan: () => Task[] }[] = [
    {
      name: 'sleep',
      w: () => 2.2 * sleepy(),
      plan: () => {
        const spot = pick(['rug', 'chair', 'tv', 'rug', 'pack']);
        return [...travel(spot), act('sleep', 'breathe', rnd(18, 38)), act('stretch', 'none', 3.2), act('sit', 'blink', rnd(2, 4))];
      },
    },
    {
      name: 'groom',
      w: () => 2,
      plan: () => [...travel(pick(['rug', 'floorR', 'chair', 'sill', 'floorL', 'pack'])), act('sit', 'groom', rnd(8, 16))],
    },
    { name: 'stretch', w: () => (k.surface === 'floor' ? 0.8 : 0.3), plan: () => [act('stretch', 'none', rnd(3, 4.5)), act('sit', 'blink', rnd(3, 6))] },
    { name: 'sill', w: () => 1.5 / sleepy(), plan: () => [...travel('sill'), act('sit', 'watch', rnd(12, 28), -1)] },
    { name: 'curtain', w: () => 0.9 / sleepy(), plan: () => [...travel('sillL'), act('stand', 'bat', rnd(5, 8), -1), act('sit', 'blink', 3)] },
    {
      name: 'ball',
      w: () => (ballApi() ? 1.6 / sleepy() : 0),
      plan: () => [...(k.surface === 'floor' ? [] : travel('floorM')), { kind: 'chase', dur: rnd(7, 14) }, act('sit', 'blink', rnd(3, 5))],
    },
    {
      name: 'desk',
      w: () => 1.3 / sleepy(),
      plan: () => [
        ...travel('deskL'),
        { kind: 'move', to: W.deskKb, jump: false, node: 'deskKb' },
        act('stand', 'type', rnd(4, 7), 1),
        { kind: 'move', to: W.deskR, jump: false, node: 'deskR' },
        act('sit', 'blink', rnd(2, 4)),
        ...route('deskR', 'floorM').map((e) => ({ kind: 'move' as const, to: W[e.to], jump: e.jump, node: e.to })),
      ],
    },
    { name: 'loaf', w: () => 1.8 * Math.sqrt(sleepy()), plan: () => [...travel(pick(['rug', 'floorL', 'tv', 'chair', 'pack'])), act('loaf', 'blink', rnd(10, 24))] },
    {
      // now and then: up onto a bookcase shelf to sit (or loaf) beside a family photo, then back down
      name: 'shelf',
      w: () => (W.shelfV ? 0.55 : 0),
      plan: () => {
        const spot = W.shelfE && Math.random() < 0.5 ? 'shelfE' : 'shelfV';
        return [
          ...travel(spot),
          act(Math.random() < 0.6 ? 'sit' : 'loaf', 'blink', rnd(8, 18)),
          // back down (planned from the shelf, not from where the kitten is now)
          ...route(spot, 'rug').map((e) => ({ kind: 'move' as const, to: W[e.to], jump: e.jump, node: e.to })),
        ];
      },
    },
    { name: 'wander', w: () => 1, plan: () => [...travel(pick(['floorL', 'floorM', 'floorR', 'tvF', 'rug'])), act('sit', 'blink', rnd(5, 8))] },
  ];
  let lastName = '';
  const choose = () => {
    const opts = behaviours.filter((b) => b.name !== lastName);
    const ws = opts.map((b) => Math.max(0, b.w()));
    let r = Math.random() * ws.reduce((a, b) => a + b, 0);
    let b = opts[0];
    for (let i = 0; i < opts.length; i++) if ((r -= ws[i]) <= 0) {
      b = opts[i];
      break;
    }
    lastName = b.name;
    queue = b.plan();
  };

  /* ---------- drawing ---------- */
  const showPose = (p: Pose) => {
    if (p === k.pose && poses.get(p)?.getAttribute('display') !== 'none') return;
    k.pose = p;
    poses.forEach((g, name) => (name === p ? g.removeAttribute('display') : g.setAttribute('display', 'none')));
  };
  const place = () => {
    const s = BASE * persp(k.depth);
    posG.setAttribute('transform', `translate(${k.x.toFixed(2)} ${k.y.toFixed(2)}) scale(${(k.face * s).toFixed(4)} ${s.toFixed(4)})`);
    // the shadow stays on the ground during a jump
    shadowEl?.setAttribute('display', jump ? 'none' : 'inline');
    // the desk: let clicks through to the laptop, mug, lamp... (it never blocks another object)
    objEl.style.pointerEvents = k.surface === 'desk' || jump ? 'none' : '';
  };
  const resetParts = () => {
    for (const key of ['tail', 'tail2', 'leg-bf', 'leg-ff', 'leg-bn', 'leg-fn', 'head', 'torso', 'sitPaw', 'sitHead', 'sitTail2', 'loafTail2', 'breath', 'eyes', 'sitEyes', 'loafEyes']) setT(key, '');
    poses.get('stretch')?.removeAttribute('transform');
    if (tongue) tongue.setAttribute('display', 'none');
  };

  /** Depth order on the floor: the kitten goes in front of / behind the ball and the bowl. */
  const reorder = () => {
    const items: { el: Element; y: number }[] = [];
    if (bowlEl && layout.bowl) items.push({ el: bowlEl, y: layout.bowl.y });
    const b = ballApi();
    if (ballEl && b) items.push({ el: ballEl, y: b.pos().y });
    items.sort((a, c) => a.y - c.y);
    const ahead = k.surface === 'floor' ? items.find((it) => it.y > k.y) : undefined;
    const before = ahead?.el ?? nightOv ?? fx;
    if (posG.nextSibling !== before) scene.insertBefore(posG, before);
  };

  /* ---------- effects: z z, purr lines, heart ---------- */
  interface Fx {
    el: SVGElement;
    t: number;
    dur: number;
    x: number;
    y: number;
    dx: number;
    dy: number;
    s0: number;
  }
  const fxs: Fx[] = [];
  const headPos = () => {
    const s = BASE * persp(k.depth);
    const hx = k.pose === 'sleep' ? 11 : k.pose === 'sit' ? 8 : k.pose === 'loaf' ? 16 : 22;
    const hy = k.pose === 'sleep' ? -16 : k.pose === 'sit' ? -50 : k.pose === 'loaf' ? -28 : -40;
    return { x: k.x + hx * s * k.face, y: k.y + hy * s, s };
  };
  const spawn = (markup: string, x: number, y: number, dx: number, dy: number, dur: number, s0 = 1) => {
    const g = document.createElementNS(SVGNS, 'g');
    g.innerHTML = markup;
    fx.append(g);
    fxs.push({ el: g, t: 0, dur, x, y, dx, dy, s0 });
  };
  const zMark = (sz: number) => `<text x="0" y="0" font-size="${sz}" text-anchor="middle" style="font-family:'Caveat',cursive;font-weight:500;fill:${INK}">z</text>`;
  const HEART = `<path d="M0 3.2C-4.6 -0.4 -6 -3 -4.2 -5.1C-2.8 -6.6 -0.8 -6 0 -4.4C0.8 -6 2.8 -6.6 4.2 -5.1C6 -3 4.6 -0.4 0 3.2Z" fill="${SPOT.burgundy}" stroke="${INK}" stroke-width=".8"/>`;
  const PURR = `<path d="M0 -5q3 5 0 10M4 -7q4.4 7 0 14" fill="none" stroke="${INK}" stroke-width=".9" stroke-linecap="round" stroke-opacity=".8"/>`;
  let zAt = 0;
  const tickFx = (dt: number) => {
    for (let i = fxs.length - 1; i >= 0; i--) {
      const f = fxs[i];
      f.t += dt;
      const p = f.t / f.dur;
      if (p >= 1) {
        f.el.remove();
        fxs.splice(i, 1);
        continue;
      }
      const e = 1 - Math.pow(1 - p, 2);
      const sc = f.s0 * (0.7 + 0.4 * Math.min(1, p * 3));
      f.el.setAttribute('transform', `translate(${(f.x + f.dx * e).toFixed(2)} ${(f.y + f.dy * e).toFixed(2)}) scale(${sc.toFixed(3)})`);
      f.el.setAttribute('opacity', (p < 0.15 ? p / 0.15 : 1 - Math.max(0, (p - 0.55) / 0.45)).toFixed(3));
    }
  };

  /* ---------- sound: a soft purr (filtered noise, amplitude-modulated ~24Hz) ---------- */
  const purrSound = (dur = 1.8) => {
    if (!state.get().sound) return;
    const c = ctx.audio.context();
    const out = ctx.audio.out();
    if (!c || !out) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 220;
    const am = c.createGain();
    am.gain.value = 0.5;
    const lfo = c.createOscillator();
    lfo.frequency.value = 24;
    const depth = c.createGain();
    depth.gain.value = 0.5;
    lfo.connect(depth).connect(am.gain);
    const env = c.createGain();
    const t0 = c.currentTime;
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(0.32, t0 + 0.25);
    env.gain.setValueAtTime(0.32, t0 + dur - 0.5);
    env.gain.linearRampToValueAtTime(0, t0 + dur);
    src.connect(lp).connect(am).connect(env).connect(out);
    src.start(t0);
    lfo.start(t0);
    src.stop(t0 + dur);
    lfo.stop(t0 + dur);
  };

  /* ---------- laptop typing (while it stands on the keyboard) ---------- */
  const laptopClip = svg.querySelector<SVGGElement>('[data-obj="laptop"] [clip-path]');
  const startTyping = () => {
    if (!laptopClip || typing) return;
    const g = document.createElementNS(SVGNS, 'g');
    g.setAttribute('class', 'kit-typing');
    g.innerHTML = `<rect x="256" y="598" width="78" height="20" fill="${INK}"/><text x="259" y="607" font-size="6" style="font-family:ui-monospace,Menlo,Consolas,monospace;fill:${PAPER}"></text><text x="259" y="614.5" font-size="6" style="font-family:ui-monospace,Menlo,Consolas,monospace;fill:${SPOT.ochre}">&gt; _</text>`;
    laptopClip.append(g);
    typing = { el: g.querySelector('text')!, line: '', next: 0 };
  };
  const KEYS = 'asdfghjkl;qwertyuiopzxcvbnm,./[]=-0987';
  const tickTyping = (dt: number) => {
    if (!typing) return;
    typing.next -= dt;
    if (typing.next > 0) return;
    typing.next = rnd(0.07, 0.24);
    const ch = Math.random() < 0.3 ? typing.line.slice(-1) || 'k' : KEYS[Math.floor(Math.random() * KEYS.length)];
    typing.line = (typing.line + ch).slice(-22);
    typing.el.textContent = typing.line;
  };
  const stopTyping = () => {
    if (!typing) return;
    const g = typing.el.parentNode as SVGGElement;
    typing = null;
    window.setTimeout(() => g.remove(), 2200);
  };

  /* ---------- the per-frame tick ---------- */
  const startTask = () => {
    task = queue.shift() ?? null;
    if (!task) {
      choose();
      task = queue.shift() ?? null;
    }
    k.t = 0;
    if (!task) return;
    resetParts();
    if (task.kind === 'move') {
      k.node = null;
      if (task.jump) {
        const from: Spot = { x: k.x, y: k.y, depth: k.depth, surface: k.surface };
        const dist = Math.hypot(task.to.x - k.x, task.to.y - k.y);
        jump = { from, to: task.to, dur: 0.46 + dist * 0.0011, peak: Math.min(k.y, task.to.y) - 26 - Math.abs(task.to.x - k.x) * 0.06 };
        if (task.to.x !== k.x) k.face = task.to.x > k.x ? 1 : -1;
      }
    } else if (task.kind === 'act') {
      if (task.face) k.face = task.face;
      if (task.anim === 'type') startTyping();
    } else if (task.kind === 'call') {
      task.fn();
      task = null;
    }
  };
  const endTask = () => {
    if (task?.kind === 'move') {
      k.node = task.node ?? null;
      if (task.jump) jump = null;
    }
    if (task?.kind === 'act' && task.anim === 'type') stopTyping();
    task = null;
  };

  /** Walk cycle on the stand pose (phase in radians). */
  const walkLegs = (amp: number) => {
    const s = Math.sin(k.phase), c = Math.sin(k.phase + Math.PI);
    rot('leg-fn', s * amp, KIT_PIVOT['leg-fn']);
    rot('leg-bf', s * amp, KIT_PIVOT['leg-bf']);
    rot('leg-ff', c * amp, KIT_PIVOT['leg-ff']);
    rot('leg-bn', c * amp, KIT_PIVOT['leg-bn']);
    const bob = Math.abs(Math.cos(k.phase)) * 0.9;
    setT('torso', `translate(0 ${bob.toFixed(2)})`);
    setT('head', `translate(0 ${(bob * 0.6).toFixed(2)})`);
  };
  const tailSway = (amp: number, speed: number) => {
    rot('tail', Math.sin(clock * speed) * amp, KIT_PIVOT.tail);
    rot('tail2', Math.sin(clock * speed - 0.9) * amp * 1.3, KIT_PIVOT.tail2);
  };
  let frameDt = 1 / 60;
  const blink = (key: 'eyes' | 'sitEyes' | 'loafEyes', pv: readonly number[], slow = false) => {
    blinkAt -= frameDt;
    if (blinkAt > 0) return setT(key, '');
    const len = slow ? 1.4 : 0.16;
    const p = -blinkAt / len;
    if (p >= 1) {
      blinkAt = slow ? rnd(3, 6) : rnd(2.5, 6);
      return setT(key, '');
    }
    const sy = slow ? Math.max(0.08, Math.abs(Math.cos(p * Math.PI))) : Math.max(0.1, Math.abs(Math.cos(p * Math.PI)));
    setT(key, `translate(${pv[0]} ${pv[1]}) scale(1 ${sy.toFixed(3)}) translate(${-pv[0]} ${-pv[1]})`);
  };

  const tick = (dt: number) => {
    clock += dt;
    frameDt = dt;
    if (!task) startTask();
    if (!task) return;
    k.t += dt;
    const purring = clock < purrUntil;

    if (task.kind === 'move') {
      showPose('stand');
      if (jump) {
        const p = clamp(k.t / jump.dur, 0, 1);
        const e = ease(p);
        const { from, to, peak } = jump;
        // a projectile: steady across, a parabola up and down through the peak
        k.x = from.x + (to.x - from.x) * p;
        const cy = 2 * peak - (from.y + to.y) / 2;
        k.y = (1 - p) * (1 - p) * from.y + 2 * p * (1 - p) * cy + p * p * to.y;
        k.depth = from.depth + (to.depth - from.depth) * e;
        k.surface = p < 0.5 ? from.surface : to.surface;
        // legs: tucked in the air, reaching out to land
        rot('leg-fn', p < 0.5 ? -30 : -12, KIT_PIVOT['leg-fn']);
        rot('leg-ff', p < 0.5 ? -26 : -8, KIT_PIVOT['leg-ff']);
        rot('leg-bn', p < 0.5 ? 34 : 10, KIT_PIVOT['leg-bn']);
        rot('leg-bf', p < 0.5 ? 30 : 8, KIT_PIVOT['leg-bf']);
        tailSway(6, 6);
        if (p >= 1) {
          k.x = to.x;
          k.y = to.y;
          k.depth = to.depth;
          k.surface = to.surface;
          endTask();
        }
      } else {
        const speed = task.speed ?? 54;
        const dx = task.to.x - k.x, dy = task.to.y - k.y;
        const dist = Math.hypot(dx, dy);
        if (Math.abs(dx) > 0.5) k.face = dx > 0 ? 1 : -1;
        const stepLen = Math.min(dist, speed * dt);
        if (dist > 0.01) {
          k.x += (dx / dist) * stepLen;
          k.y += (dy / dist) * stepLen;
          if (task.to.surface === 'floor') k.depth = k.y;
          else k.depth += ((task.to.depth - k.depth) * stepLen) / Math.max(dist, 0.001);
        }
        k.surface = task.to.surface;
        k.phase += (stepLen / 22) * Math.PI * 2;
        walkLegs(speed > 70 ? 30 : 24);
        tailSway(speed > 70 ? 10 : 7, 4);
        if (dist <= 0.6) {
          k.x = task.to.x;
          k.y = task.to.y;
          k.depth = task.to.depth;
          endTask();
        }
      }
    } else if (task.kind === 'chase') {
      const b = ballApi();
      if (!b || k.t > task.dur) endTask();
      else {
        k.node = null;
        const bp = b.pos();
        // aim for a spot just beside the ball, on our side of it
        const side = k.x < bp.x ? -1 : 1;
        const tx = bp.x + side * 34, ty = clamp(bp.y + 2, FLOOR_Y + 22, 962);
        const dx = tx - k.x, dy = ty - k.y, dist = Math.hypot(dx, dy);
        if (dist > 6) {
          showPose('stand');
          const sp = bp.moving ? 92 : 70;
          const st = Math.min(dist, sp * dt);
          k.x += (dx / dist) * st;
          k.y += (dy / dist) * st;
          k.depth = k.y;
          k.surface = 'floor';
          k.face = bp.x > k.x ? 1 : -1;
          k.phase += (st / 22) * Math.PI * 2;
          walkLegs(30);
          tailSway(12, 6);
        } else {
          // paw it: a quick swipe, then the ball rolls a little (same physics as a kick)
          showPose('stand');
          k.face = bp.x > k.x ? 1 : -1;
          const cyc = (k.t * 1.6) % 1;
          rot('leg-fn', cyc < 0.25 ? -70 * Math.sin((cyc / 0.25) * Math.PI) : 0, KIT_PIVOT['leg-fn']);
          if (cyc < 0.13 && cyc + dt * 1.6 >= 0.13 && !bp.moving) b.push(k.face * rnd(90, 190), rnd(-30, 30), Math.random() < 0.3 ? 120 : 0);
          tailSway(14, 7);
        }
      }
    } else if (task.kind === 'act') {
      showPose(task.pose);
      const a = task.anim;
      if (task.pose === 'sleep') {
        const br = 1 + 0.05 * Math.sin((clock * Math.PI * 2) / 3.2);
        setT('breath', `scale(1 ${br.toFixed(4)})`);
        if (clock > zAt) {
          zAt = clock + 1.15;
          const h = headPos();
          spawn(zMark(13 + Math.random() * 4), h.x + 6 * h.s * k.face, h.y - 4, 10 * k.face, -26, 2.6, h.s);
        }
      } else if (task.pose === 'stretch') {
        const p = clamp(k.t / task.dur, 0, 1);
        const st = 1 + 0.07 * Math.sin(p * Math.PI);
        poses.get('stretch')?.setAttribute('transform', `scale(${st.toFixed(4)} ${(2 - st).toFixed(4)})`);
      } else if (task.pose === 'sit') {
        if (a === 'groom' && !purring) {
          // alternate: lick the paw (head down, tongue), then wash the face (paw circles over it)
          const cyc = k.t % 5;
          const up = clamp(Math.min(cyc / 0.5, (5 - cyc) / 0.5), 0, 1);
          const wash = cyc > 2.4;
          const pawA = -150 * up + (wash ? Math.sin(k.t * 7) * 14 * up : 0);
          rot('sitPaw', pawA, KIT_PIVOT.sitPaw);
          rot('sitHead', (wash ? 6 + Math.sin(k.t * 7 + 1) * 6 : 14) * up, KIT_PIVOT.sitHead);
          tongue?.setAttribute('display', !wash && up > 0.9 && Math.sin(k.t * 14) > 0 ? '' : 'none');
          setT('sitEyes', `translate(${KIT_PIVOT.sitEyes[0]} ${KIT_PIVOT.sitEyes[1]}) scale(1 ${(1 - 0.85 * up).toFixed(3)}) translate(${-KIT_PIVOT.sitEyes[0]} ${-KIT_PIVOT.sitEyes[1]})`);
        } else if (a === 'watch') {
          const rain = ['rain', 'storm'].includes(state.get().weather);
          // watching the weather: chin up; following the drops when it rains
          const look = rain ? -10 + Math.sin(k.t * 5.2) * 7 : -8 + Math.sin(k.t * 0.7) * 3;
          rot('sitHead', look, KIT_PIVOT.sitHead);
          blink('sitEyes', KIT_PIVOT.sitEyes);
        } else blink('sitEyes', KIT_PIVOT.sitEyes);
        // tail tip flicks
        rot('sitTail2', Math.sin(clock * (a === 'watch' ? 3.4 : 1.6)) * (a === 'watch' ? 22 : 10), KIT_PIVOT.sitTail2);
      } else if (task.pose === 'loaf') {
        blink('loafEyes', KIT_PIVOT.loafEyes, true);
        rot('loafTail2', Math.sin(clock * 0.9) * 8, KIT_PIVOT.loafTail2);
      } else if (task.pose === 'stand') {
        if (a === 'bat') {
          const cyc = (k.t * 0.95) % 1;
          const sw = cyc < 0.32 ? Math.sin((cyc / 0.32) * Math.PI) : 0;
          rot('leg-fn', -95 * sw, KIT_PIVOT['leg-fn']);
          rot('head', -10 * sw, KIT_PIVOT.head);
          if (cyc < 0.16 && cyc + dt * 0.95 >= 0.16) bus.emit('curtain:bat', { side: k.face < 0 ? 'l' : 'r', strength: rnd(0.7, 1.1) });
          tailSway(14, 6);
        } else if (a === 'eat') {
          rot('head', 34 + Math.sin(k.t * 9) * 4, KIT_PIVOT.head);
          food = Math.max(0.25, food - dt * 0.09);
          bowlFood?.setAttribute('transform', `scale(1 ${food.toFixed(3)})`);
          tailSway(5, 2);
        } else if (a === 'type') {
          const tap = Math.sin(k.t * 11);
          rot('leg-fn', tap > 0.3 ? -14 : 0, KIT_PIVOT['leg-fn']);
          rot('leg-ff', tap < -0.3 ? -12 : 0, KIT_PIVOT['leg-ff']);
          rot('head', 16, KIT_PIVOT.head);
          tickTyping(dt);
          tailSway(9, 3);
        } else {
          tailSway(6, 2);
          blink('eyes', KIT_PIVOT.eye);
        }
      }
      if (k.t >= task.dur) endTask();
    }
    if (purring) {
      if (Math.floor(clock * 2.2) !== Math.floor((clock - dt) * 2.2)) {
        const h = headPos();
        spawn(PURR, h.x - 10 * h.s * k.face, h.y + 14 * h.s, -6 * k.face, -4, 0.9, h.s);
      }
    }
    place();
    reorder();
    tickFx(dt);
  };

  /* ---------- interactions ---------- */
  const heart = () => {
    const h = headPos();
    spawn(HEART, h.x, h.y - 6, 0, -24, 1.6, h.s * 1.1);
  };
  const pet = () => {
    if (reducedMotion()) {
      // a still heart, no motion
      const h = headPos();
      const g = document.createElementNS(SVGNS, 'g');
      g.innerHTML = HEART;
      g.setAttribute('transform', `translate(${h.x.toFixed(1)} ${(h.y - 12).toFixed(1)}) scale(${h.s.toFixed(3)})`);
      fx.append(g);
      window.setTimeout(() => g.remove(), 1400);
      purrSound(1.2);
      return;
    }
    heart();
    purrSound(2);
    purrUntil = clock + 2.4;
    const asleep = task?.kind === 'act' && task.pose === 'sleep';
    if (asleep) {
      // woken up: a big stretch, then a contented sit
      endTask();
      queue = [act('stretch', 'none', 3), act('sit', 'blink', rnd(3, 5))];
      lastName = 'sleep';
    } else if (task?.kind === 'move' && !jump) {
      // it stops for the pets, then carries on where it was going
      const rest = [task, ...queue];
      endTask();
      queue = [act('sit', 'blink', 2.4), ...rest];
    } else if (task?.kind === 'chase') {
      endTask();
      queue = [act('sit', 'blink', 2.4)];
    }
  };

  const label = named || 'Kitten';
  ctx.register({
    id: 'kitten',
    el: objEl,
    label,
    aria: () => (task?.kind === 'act' && task.pose === 'sleep' ? `${label} is asleep: pet to wake` : `Pet ${label}`),
    act: pet,
  });

  bus.on('kitten:feed', () => {
    food = 1;
    bowlFood?.setAttribute('transform', '');
    if (reducedMotion()) return;
    stopTyping();
    endTask();
    jump = null;
    queue = [...travel('bowl'), act('stand', 'eat', rnd(6, 8), -1), act('sit', 'groom', rnd(5, 8))];
    lastName = 'feed';
  });

  /* ---------- QA hook (?kittendebug): force a behaviour, read the state ---------- */
  if (new URLSearchParams(location.search).has('kittendebug')) {
    (window as unknown as Record<string, unknown>).__kitten = {
      do(name: string) {
        const b = behaviours.find((x) => x.name === name);
        if (!b) return false;
        stopTyping();
        endTask();
        jump = null;
        queue = b.plan();
        lastName = name;
        return true;
      },
      state: () => ({ x: k.x, y: k.y, surface: k.surface, pose: k.pose, node: k.node, task: task?.kind === 'act' ? `${task.pose}:${task.anim}` : task?.kind ?? null, queue: queue.length, behaviour: lastName }),
    };
  }

  /* ---------- start ---------- */
  if (reducedMotion()) {
    // asleep and still on the rug
    showPose('sleep');
    place();
    reorder();
    return;
  }
  // first impression: loafing or dozing on the rug, then on with its day
  queue = Math.random() < 0.5 || sleepy() > 1 ? [act('sleep', 'breathe', rnd(5, 10)), act('stretch', 'none', 3)] : [act('loaf', 'blink', rnd(5, 9))];
  showPose(queue[0].kind === 'act' ? queue[0].pose : 'sit');
  place();
  reorder();
  ambient.tick((dt) => tick(Math.min(dt, 0.05)));
}
