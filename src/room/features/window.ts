/**
 * Room feature: window (weather + scenery + sky), curtains, and the lights (pendant, desk lamp, night palette).
 * Owner: window + lights workstream.
 *
 * Everything is driven by roomState, so the terminal (`weather rain`, `lights off`…) and the knobs
 * share one path: the knobs only call `state.set(...)`; the subscribers below redraw.
 *   weatherMode / weather / scenery / sky  → data-attributes on the window's .sky group (CSS shows the layers)
 *   curtains                               → two panels scaled towards the rod ends (+ drag physics)
 *   mainLight / deskLamp                   → data-main / data-lamp on the svg (CSS: night overlay, glow, bulbs)
 */
import gsap from 'gsap';
import { bus } from '../../bus';
import type { RoomCtx } from '../ctx';
import type { Scenery, Weather } from '../../types';
import { reducedMotion } from '../../motion';
import { INK, PAPER, SPOT, E, R, mix } from '../art/kit';
import { CURTAIN } from '../art/base';
import { scaleOf, toScene } from '../layout';
import { RAIN_T, SNOW_T } from '../art/sky';
import './window.css';

const WEATHER_CYCLE: (Weather | 'live')[] = ['clear', 'cloudy', 'rain', 'storm', 'snow', 'fog', 'live'];
const WEATHER_NAME: Record<Weather | 'live', string> = { clear: 'Clear', cloudy: 'Cloudy', rain: 'Rain', storm: 'Thunderstorm', snow: 'Snow', fog: 'Fog', live: 'Live (LA)' };
const SCENERY_CYCLE: Scenery[] = ['palms', 'mountains', 'city', 'beach', 'desert'];
const SCENERY_NAME: Record<Scenery, string> = { palms: 'LA Palms', mountains: 'Mountains', city: 'City Skyline', beach: 'Beach', desert: 'Desert' };
/** Hover tags stay at two words: "Weather: Live", "View: Skyline". */
const TAG_WEATHER: Partial<Record<Weather | 'live', string>> = { live: 'Live', storm: 'Storm' };
const TAG_SCENERY: Partial<Record<Scenery, string>> = { palms: 'Palms', city: 'Skyline' };

/** WMO weather code (Open-Meteo `weather_code`) → one of our six. */
export function wmoToWeather(code: number): Weather {
  if (code <= 1) return 'clear';
  if (code <= 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 95) return 'storm';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  return 'clear';
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const $$ = (root: ParentNode, sel: string) => Array.from(root.querySelectorAll<SVGElement>(sel));

export function init(ctx: RoomCtx): void {
  const { root: svg } = ctx; // custom props live on the room root (the layout code rewrites the svg's inline style)
  svg.style.setProperty('--sp-burg', SPOT.burgundy);
  svg.style.setProperty('--sp-burg-t', SPOT.burgundyTint);
  svg.style.setProperty('--sp-ochre', SPOT.ochre);
  svg.style.setProperty('--paper-s', PAPER);
  lights(ctx);
  const sky = svg.querySelector<SVGGElement>('.sky');
  if (!sky) return;
  weatherAndScenery(ctx, sky);
  curtains(ctx);
}

/* =========================================================== weather, scenery, sky */
function weatherAndScenery(ctx: RoomCtx, sky: SVGGElement): void {
  const { svg, state, ambient, register, setLabel } = ctx;
  const cfg = ctx.content.room.window;
  const nextWeather = () => WEATHER_CYCLE[(WEATHER_CYCLE.indexOf(state.get().weatherMode) + 1) % WEATHER_CYCLE.length];
  const nextScenery = () => SCENERY_CYCLE[(SCENERY_CYCLE.indexOf(state.get().scenery) + 1) % SCENERY_CYCLE.length];
  const weatherText = () => `Weather: ${WEATHER_NAME[state.get().weatherMode]}`;
  const weatherTag = () => `Weather: ${TAG_WEATHER[state.get().weatherMode] ?? WEATHER_NAME[state.get().weatherMode]}`;
  const weatherAria = () => {
    const s = state.get();
    return s.weatherMode === 'live' ? `Weather: live from Los Angeles, now ${WEATHER_NAME[s.weather].toLowerCase()}. Change weather` : `${weatherText()}. Change weather`;
  };
  const sceneryText = () => `Scenery: ${SCENERY_NAME[state.get().scenery]}`;
  const sceneryTag = () => `View: ${TAG_SCENERY[state.get().scenery] ?? SCENERY_NAME[state.get().scenery]}`;
  const cycleWeather = () => state.set({ weatherMode: nextWeather() });
  const cycleScenery = () => state.set({ scenery: nextScenery() });

  register({ id: 'window', label: weatherTag(), aria: weatherAria, act: cycleWeather });
  register({ id: 'weather-knob', el: '[data-ctl="weather-knob"]', label: weatherTag(), note: 'Sunshine, rain, snow, fog or a storm: your pick (or live LA weather).', aria: weatherAria, act: cycleWeather });
  register({ id: 'scenery-knob', el: '[data-ctl="scenery-knob"]', label: sceneryTag(), note: 'Swap the view: palms, mountains, city, beach or desert.', aria: () => `${sceneryText()}. Change scenery`, act: cycleScenery });

  const wPointer = svg.querySelector<SVGElement>('[data-ctl="weather-knob"] .knob-pointer');
  const sPointer = svg.querySelector<SVGElement>('[data-ctl="scenery-knob"] .knob-pointer');
  const turn = (el: SVGElement | null, i: number, count: number, span: number) => {
    if (el) el.style.transform = `rotate(${(-span / 2 + (span * i) / (count - 1)).toFixed(1)}deg)`;
  };

  /* ---- animations: built per weather, registered with the ambient controller (paused when hidden / off stage / reduced motion) */
  let anims: gsap.core.Animation[] = [];
  let stopStorm: (() => void) | null = null;
  const track = <T extends gsap.core.Animation>(a: T): T => {
    anims.push(ambient.add(a));
    return a;
  };
  const clearAnims = () => {
    anims.forEach((a) => {
      ambient.remove(a);
      a.kill();
    });
    anims = [];
    stopStorm?.();
    stopStorm = null;
    gsap.set($$(sky, '.rain,.snow,.sway,.deck,.fog-band,.runner,.sky-clouds,.bird,.star'), { clearProps: 'all' });
  };
  const sel = (c: string) => $$(sky, c);
  const startAnims = () => {
    clearAnims();
    const { weather, sky: tod } = state.get();
    const drift = (c: string, amp: number, dur: number, delay = 0) => track(gsap.fromTo(sel(c), { x: -amp }, { x: amp, duration: dur, ease: 'sine.inOut', repeat: -1, yoyo: true, delay }));
    if (weather === 'clear') {
      drift('.sky-clouds', 7, 12);
      track(gsap.fromTo(sel('.bird'), { x: -10, y: 2 }, { x: 18, y: -4, duration: 9, ease: 'sine.inOut', repeat: -1, yoyo: true }));
    }
    if (weather === 'cloudy' || weather === 'rain' || weather === 'storm' || weather === 'snow') {
      drift('.deck-a', 9, 11);
      drift('.deck-b', 9, 14, -3);
    }
    if (weather === 'rain' || weather === 'storm') {
      const fall = (c: string, dur: number) => track(gsap.fromTo(sel(c), { y: -RAIN_T }, { y: 0, duration: dur, ease: 'none', repeat: -1 }));
      fall('.rain-a', weather === 'storm' ? 0.42 : 0.6);
      fall('.rain-b', weather === 'storm' ? 0.66 : 0.95);
      sel('.runner').forEach((r, i) => track(gsap.fromTo(r, { y: 0 }, { y: 46 + i * 12, duration: 3.2 + i * 0.9, ease: 'power2.in', repeat: -1, repeatDelay: 1.5 + i, delay: i * 0.8 })));
    }
    if (weather === 'snow') {
      const fall = (c: string, dur: number, sway: number, sdur: number) => {
        track(gsap.fromTo(sel(c), { y: -SNOW_T }, { y: 0, duration: dur, ease: 'none', repeat: -1 }));
        track(gsap.fromTo(sel(`${c} .sway`), { x: -sway }, { x: sway, duration: sdur, ease: 'sine.inOut', repeat: -1, yoyo: true }));
      };
      fall('.snow-a', 11, 6, 2.6);
      fall('.snow-b', 17, 4, 3.4);
    }
    if (weather === 'fog') sel('.fog-band').forEach((b, i) => track(gsap.fromTo(b, { x: -14 * (+b.dataset.dir! || 1) }, { x: 14 * (+b.dataset.dir! || 1), duration: 8 + i * 1.5, ease: 'sine.inOut', repeat: -1, yoyo: true })));
    if (tod === 'night' && weather === 'clear') track(gsap.fromTo(sel('.star'), { opacity: 1 }, { opacity: 0.25, duration: 1.8, ease: 'sine.inOut', repeat: -1, yoyo: true, stagger: { each: 0.35, repeat: -1, yoyo: true } }));
    if (weather === 'storm') {
      // an occasional flash (the ambient tick never runs under reduced motion, so no flashing at all there)
      const bolt = sel('.bolt'), flash = sel('.flash');
      gsap.set([...bolt, ...flash], { opacity: 0 });
      let wait = 3 + Math.random() * 3;
      stopStorm = ambient.tick((dt) => {
        wait -= dt;
        if (wait > 0) return;
        wait = 7 + Math.random() * 8;
        gsap
          .timeline()
          .set(bolt, { opacity: 1 })
          .to(flash, { opacity: 0.7, duration: 0.05 })
          .to(flash, { opacity: 0.12, duration: 0.09 })
          .to(flash, { opacity: 0.55, duration: 0.04 })
          .to(flash, { opacity: 0, duration: 0.5 })
          .to(bolt, { opacity: 0, duration: 0.3 }, '<0.1');
      });
    }
  };

  /* ---- paint */
  const paint = () => {
    const s = state.get();
    sky.dataset.sky = s.sky;
    sky.dataset.weather = s.weather;
    sky.dataset.scenery = s.scenery;
    turn(wPointer, WEATHER_CYCLE.indexOf(s.weatherMode), WEATHER_CYCLE.length, 300);
    turn(sPointer, SCENERY_CYCLE.indexOf(s.scenery), SCENERY_CYCLE.length, 240);
    setLabel('window', weatherTag());
    setLabel('weather-knob', weatherTag());
    setLabel('scenery-knob', sceneryTag());
  };
  paint();
  startAnims();
  let lastWeather = state.get().weather, lastSky = state.get().sky;
  state.on('*', (s) => {
    paint();
    if (s.weather !== lastWeather || s.sky !== lastSky) {
      lastWeather = s.weather;
      lastSky = s.sky;
      startAnims();
    }
  });

  /* ---- sky follows the visitor's clock */
  let clock = state.skyNow();
  ambient.every(60_000, () => {
    const c = state.skyNow();
    if (c !== clock) {
      clock = c;
      state.set({ sky: c });
    }
  });

  /* ---- live weather (Open-Meteo, no key, no location prompt, nothing about the visitor is sent) */
  let cache: { w: Weather; at: number } | null = null;
  let inflight = false;
  const refreshLive = async () => {
    if (state.get().weatherMode !== 'live') return;
    if (cache && Date.now() - cache.at < 15 * 60_000) {
      state.set({ weather: cache.w });
      return;
    }
    if (inflight) return;
    inflight = true;
    let w: Weather = 'clear';
    try {
      const ctl = new AbortController();
      const timer = window.setTimeout(() => ctl.abort(), 8000);
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${cfg.live.lat}&longitude=${cfg.live.lon}&current=weather_code`;
      const res = await fetch(url, { signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
      window.clearTimeout(timer);
      if (!res.ok) throw new Error(String(res.status));
      const code = (await res.json())?.current?.weather_code;
      if (typeof code !== 'number') throw new Error('no code');
      w = wmoToWeather(code);
      cache = { w, at: Date.now() };
    } catch {
      w = 'clear'; // offline / blocked / API down: fall back to Clear
    } finally {
      inflight = false;
    }
    if (state.get().weatherMode === 'live') state.set({ weather: w });
  };
  const onMode = () => {
    const m = state.get().weatherMode;
    if (m === 'live') {
      state.set({ weather: cache?.w ?? 'clear' });
      void refreshLive();
    } else state.set({ weather: m });
  };
  state.on('weatherMode', onMode);
  ambient.every(15 * 60_000, () => void refreshLive());
  onMode();
}

/* =========================================================== curtains */
function curtains(ctx: RoomCtx): void {
  const { svg, state, register, setLabel } = ctx;
  const el = svg.querySelector<SVGGElement>('[data-obj="curtain"]');
  if (!el) return;
  const { top, lx, rx, open } = CURTAIN;
  const L = $$(svg, '[data-panel="l"]'), Rr = $$(svg, '[data-panel="r"]');
  gsap.set(L, { svgOrigin: `${lx} ${top}` });
  gsap.set(Rr, { svgOrigin: `${rx} ${top}` });
  const disp = { v: state.get().curtains, sway: 0 };
  const bat = { l: 0, r: 0 }; // the kitten's paw: one panel swings on its own
  let prevV = disp.v;
  let goal = disp.v;
  const apply = () => {
    const sc = 1 - (1 - open) * disp.v;
    gsap.set(L, { scaleX: sc, skewX: disp.sway + bat.l });
    gsap.set(Rr, { scaleX: sc, skewX: -disp.sway + bat.r });
  };
  apply();
  bus.on('curtain:bat', ({ side, strength }) => {
    if (reducedMotion()) return;
    const dir = side === 'l' ? -1 : 1;
    gsap.fromTo(bat, { [side]: dir * 4.2 * strength }, { [side]: 0, duration: 1.5, ease: 'elastic.out(1, 0.28)', onUpdate: apply, overwrite: true });
  });
  const swayStep = () => {
    const dv = disp.v - prevV;
    prevV = disp.v;
    disp.sway += (clamp(dv * 200, -4.5, 4.5) - disp.sway) * 0.25;
    apply();
  };
  const animateTo = (v: number, spring = false) => {
    goal = v;
    gsap.killTweensOf(disp);
    if (reducedMotion()) {
      disp.v = v;
      disp.sway = 0;
      prevV = v;
      apply();
      return;
    }
    gsap.to(disp, {
      v,
      duration: spring ? 0.8 : 0.9,
      ease: spring ? 'back.out(1.3)' : 'power2.inOut',
      onUpdate: swayStep,
      onComplete: () => {
        gsap.to(disp, { sway: 0, duration: 1.6, ease: 'elastic.out(1,0.3)', onUpdate: apply });
      },
    });
  };
  const text = () => (state.get().curtains > 0.5 ? 'Curtains: open' : 'Curtains: closed');
  register({
    id: 'curtain',
    label: text(),
    aria: () => (state.get().curtains > 0.5 ? 'Curtains are open. Close them' : 'Curtains are closed. Open them'),
    act: () => state.set({ curtains: state.get().curtains > 0.5 ? 0 : 1 }),
  });
  state.on('curtains', (s) => {
    setLabel('curtain', text());
    if (!dragging && Math.abs(goal - s.curtains) > 0.001) animateTo(s.curtains);
  });
  setLabel('curtain', text());

  // ---- pointer drag: the panel edge follows the pointer with a little lag; letting go carries momentum, then settles
  const TRAVEL = 120; // scene units of edge travel between closed and open
  let dragging = false;
  let drag: { x: number; startV: number; sign: number; moved: boolean; lastX: number; lastT: number; vel: number; target: number } | null = null;
  let swallowClick = false;
  el.style.touchAction = 'none';
  el.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    const side = (e.target as Element).closest('[data-panel]')?.getAttribute('data-panel');
    drag = { x: e.clientX, startV: disp.v, sign: side === 'l' ? -1 : 1, moved: false, lastX: e.clientX, lastT: e.timeStamp, vel: 0, target: disp.v };
    swallowClick = false;
  });
  el.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved) {
      if (Math.abs(dx) < 5) return;
      drag.moved = true;
      dragging = true;
      el.setPointerCapture(e.pointerId);
    }
    const k = svg.getScreenCTM()?.a || 1;
    const t = clamp(drag.startV + (drag.sign * dx) / k / TRAVEL, 0, 1);
    const dt = Math.max(1, e.timeStamp - drag.lastT) / 1000;
    drag.vel = drag.vel * 0.6 + 0.4 * ((t - drag.target) / dt);
    drag.target = t;
    drag.lastT = e.timeStamp;
    drag.lastX = e.clientX;
    goal = t;
    gsap.killTweensOf(disp);
    if (reducedMotion()) {
      disp.v = t;
      apply();
    } else gsap.to(disp, { v: t, duration: 0.3, ease: 'power3.out', onUpdate: swayStep });
  });
  const end = (e: PointerEvent) => {
    const d = drag;
    drag = null;
    if (!d?.moved) return;
    dragging = false;
    swallowClick = true;
    window.setTimeout(() => (swallowClick = false), 60);
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    let v = clamp(d.target + clamp(d.vel, -4, 4) * 0.18, 0, 1);
    if (v < 0.12) v = 0;
    else if (v > 0.88) v = 1;
    animateTo(v, true);
    state.set({ curtains: v });
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  // a drag must not also count as a click (the core's click handler lives on the svg; this runs first)
  el.addEventListener(
    'click',
    (e) => {
      if (swallowClick) {
        e.stopPropagation();
        swallowClick = false;
      }
    },
    true,
  );
  // keyboard: Enter/Space toggles (core); arrows nudge
  el.addEventListener('keydown', (e) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 0.25 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -0.25 : e.key === 'Home' ? -1 : e.key === 'End' ? 1 : 0;
    if (!step) return;
    e.preventDefault();
    state.set({ curtains: clamp(Math.round((state.get().curtains + step) * 4) / 4, 0, 1) });
  });
}

/* =========================================================== lights */
function lights(ctx: RoomCtx): void {
  const { svg, state, ambient, register, setLabel } = ctx;

  // night overlay: flat multiplied fills + dense ink hatching over the whole scene, with holes for the window
  // glass and stepped holes for the desk lamp's pool of light (no gradients: three flat steps).
  const BIG = R(-900, -700, 3400, 2400);
  // drawn in scene space: map the window glass and the lamp's pool through their layout placements
  const [gx, gy] = toScene('window', 84, 204);
  const gs = scaleOf('window');
  const glass = R(gx, gy, 232 * gs, 292 * gs);
  const [ox, oy] = toScene('lamp', 112, 598);
  const [ix, iy] = toScene('lamp', 108, 600);
  const ls = scaleOf('lamp');
  const outer = E(ox, oy, 150 * ls, 92 * ls), inner = E(ix, iy, 86 * ls, 56 * ls);
  const DARK = mix(INK, PAPER, 0.7);
  const layer = (cls: string, d: string, colour: string, hatchP = 'x45d') =>
    `<g class="ov ${cls}"><path d="${d}" fill="${colour}" fill-rule="evenodd"/>${hatchP ? `<path d="${d}" fill="url(#${hatchP})" fill-opacity=".9" fill-rule="evenodd"/>` : ''}</g>`;
  const html =
    `<g class="night-ov" pointer-events="none" aria-hidden="true">` +
    layer('ov-x', BIG + glass + outer, DARK) +
    layer('ov-y', outer + inner, DARK) +
    layer('ov-z', inner, DARK) +
    layer('ov-wy', outer + inner, SPOT.ochreTint, '') +
    layer('ov-wz', inner, SPOT.ochre, '') +
    `</g>`;
  svg.querySelector('.scene')?.insertAdjacentHTML('beforeend', html);

  const mainText = () => `Light: ${state.get().mainLight ? 'on' : 'off'}`;
  const lampText = () => `Lamp: ${state.get().deskLamp ? 'on' : 'off'}`;
  register({ id: 'pendant', label: mainText(), aria: () => `Main light is ${state.get().mainLight ? 'on' : 'off'}. Turn it ${state.get().mainLight ? 'off' : 'on'}`, act: () => state.set({ mainLight: !state.get().mainLight }) });
  register({ id: 'lamp', label: lampText(), aria: () => `Desk lamp is ${state.get().deskLamp ? 'on' : 'off'}. Turn it ${state.get().deskLamp ? 'off' : 'on'}`, act: () => state.set({ deskLamp: !state.get().deskLamp }) });
  const paint = () => {
    const s = state.get();
    svg.dataset.main = s.mainLight ? 'on' : 'off';
    svg.dataset.lamp = s.deskLamp ? 'on' : 'off';
    setLabel('pendant', mainText());
    setLabel('lamp', lampText());
  };
  paint();
  state.on('mainLight', paint);
  state.on('deskLamp', paint);

  // the pendant sways gently on its cord
  const pend = Array.from(svg.querySelectorAll<SVGElement>('.pend'));
  if (pend.length) {
    // it swings from the ceiling rose (the cord's top, set by the room's layout under the header)
    const top = svg.querySelector('.pend-cord')?.getAttribute('d')?.match(/^M[\d.]+ (-?[\d.]+)/)?.[1] ?? '0';
    gsap.set(pend, { svgOrigin: `236 ${top}`, rotation: -0.9 });
    ambient.add(gsap.timeline({ repeat: -1, yoyo: true }).to(pend, { rotation: 0.9, duration: 3.4, ease: 'sine.inOut' }));
  }
}
