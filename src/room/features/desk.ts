/**
 * Room feature: laptop terminal, corkboard notes, and the small interactions. Owner: desk + board workstream.
 *
 * Everything here is registered through the shared core (ctx.register), so hover lift, tag labels,
 * focus rings, the touch two-tap and the Room guide come for free. Rules followed throughout:
 *  - never animate the transform of a registered element: only inner groups (.jersey-shirt,
 *    .flag-cloth, .globe-spin, .mm-needle, .drawer-open/.drawer-closed, .leaves, .ball-roll…)
 *  - loops go through ctx.ambient (they pause off stage and never run under reduced motion)
 *  - under reduced motion, actions jump to their end state
 * The terminal and the note form are separate chunks, loaded on first use.
 */
import './desk.css';
import gsap from 'gsap';
import { bus } from '../../bus';
import { isMobile, reducedMotion } from '../../motion';
import { calendar } from '../art/right';
import { CLOCK } from '../art/wall';
import { baseRect } from '../camera';
import type { RoomCtx } from '../ctx';
import { initBoard } from '../notes/board';

const SPOT_BURGUNDY_TINT = '#C79AA3';
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export function init(ctx: RoomCtx): void {
  const { svg, content, state, ambient } = ctx;
  const links = content.links;
  const all = <T extends Element = SVGElement>(sel: string): T[] => [...svg.querySelectorAll<T>(sel)];
  const one = <T extends Element = SVGElement>(sel: string): T | null => svg.querySelector<T>(sel);
  const openUrl = (url: string): void => void window.open(url, '_blank', 'noopener,noreferrer');
  const loop = <T extends { pause(): unknown; play(): unknown }>(t: T): T => ambient.add(t);
  const animated = () => !reducedMotion();

  /** Small objects get an invisible tap target of at least ~52 scene units (≥44px on phones). */
  const roomy = (el: SVGGraphicsElement | null, min = 52) => {
    if (!el) return el;
    let b: DOMRect;
    try {
      b = el.getBBox();
    } catch {
      return el;
    }
    if (!b.width || !b.height || (b.width >= min && b.height >= min)) return el;
    const w = Math.max(b.width, min), h = Math.max(b.height, min);
    const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    r.setAttribute('class', 'hit');
    r.setAttribute('x', String(b.x + b.width / 2 - w / 2));
    r.setAttribute('y', String(b.y + b.height / 2 - h / 2));
    r.setAttribute('width', String(w));
    r.setAttribute('height', String(h));
    (el.querySelector(':scope > .i') ?? el).append(r);
    return el;
  };
  const reg = (spec: Parameters<RoomCtx['register']>[0]) => roomy(ctx.register(spec));

  /** Zoom the camera onto an object, leaving room beside it for a panel (right on desktop, below on phones). */
  const zoomTo = (el: Element, frac: number) => {
    const r = baseRect(el);
    const vw = window.innerWidth, vh = window.innerHeight;
    const mobile = isMobile();
    const maxH = vh * (mobile ? 0.26 : 0.7);
    const w = Math.min(vw * (mobile ? 0.84 : frac), r.width * (maxH / r.height));
    const to = mobile ? new DOMRect((vw - w) / 2, vh * 0.17, w, vh * 0.26) : new DOMRect(vw * 0.05, vh * 0.1, w, vh * 0.8);
    return ctx.camera.map(r, to);
  };
  const unzoom = () => void ctx.camera.reset();

  /* =====================================================================
   * Laptop: terminal
   * ===================================================================== */
  let panelBusy = false;
  reg({
    id: 'laptop',
    aria: 'Laptop: open the terminal',
    act: async ({ el }) => {
      if (panelBusy) return;
      panelBusy = true;
      try {
        const mod = import('../terminal');
        await zoomTo(el, 0.4);
        (await mod).openTerminal(ctx, el, () => {
          panelBusy = false;
          unzoom();
        });
      } catch {
        panelBusy = false;
        unzoom();
      }
    },
  });

  /* =====================================================================
   * Corkboard: pin a note (+ the LinkedIn card stays a clickable link)
   * ===================================================================== */
  const board = initBoard(ctx);
  reg({
    id: 'corkboard',
    aria: 'Corkboard: pin a note for Rahat',
    act: async ({ el }) => {
      if (panelBusy) return;
      panelBusy = true;
      try {
        const mod = import('../notes');
        await zoomTo(el, 0.46);
        (await mod).openNotes(ctx, el, board, () => {
          panelBusy = false;
          unzoom();
        });
      } catch {
        panelBusy = false;
        unzoom();
      }
    },
  });
  reg({ id: 'corkboard-linkedin', el: '[data-ctl="corkboard-linkedin"]', label: 'LinkedIn', aria: 'LinkedIn card: open my LinkedIn in a new tab', act: () => openUrl(links.linkedin) });

  /* =====================================================================
   * Wall calendar (real date) → booking page
   * ===================================================================== */
  reg({ id: 'calendar', aria: 'Wall calendar: book a meeting (opens the booking page)', act: () => openUrl(links.booking) });
  let calDay = new Date().getDate();
  const redrawCalendar = () => {
    const host = one('[data-obj="calendar"]');
    if (!host) return;
    const fresh = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${calendar()}</svg>`, 'image/svg+xml');
    for (const layer of ['c', 'i']) {
      const src = fresh.querySelector(`.${layer}`);
      const dst = host.querySelector(`:scope > .${layer}`);
      if (src && dst) dst.innerHTML = src.innerHTML;
    }
    calDay = new Date().getDate();
  };
  const checkDay = () => {
    if (new Date().getDate() !== calDay) redrawCalendar();
  };
  ambient.every(30_000, checkDay);
  bus.on('room:stage', ({ on }) => on && checkDay());

  /* =====================================================================
   * Wall clock: real time, ticking hands
   * ===================================================================== */
  const hands = { h: all('.clock-h'), m: all('.clock-m'), s: all('.clock-s') };
  const rot = (els: SVGElement[], deg: number) => els.forEach((e) => e.setAttribute('transform', `rotate(${+deg.toFixed(2)} ${CLOCK.cx} ${CLOCK.cy})`));
  const timeText = (long = false) => {
    const d = new Date();
    const t = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    return long ? `${d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })} · ${t}` : t;
  };
  const tickClock = () => {
    const d = new Date();
    const s = d.getSeconds(), m = d.getMinutes(), h = d.getHours() % 12;
    rot(hands.s, s * 6);
    rot(hands.m, (m + s / 60) * 6);
    rot(hands.h, (h + m / 60) * 30);
    ctx.setLabel('clock', `Clock: ${timeText()}`);
  };
  if (hands.s.length) {
    tickClock();
    ambient.every(1000, tickClock);
    reg({
      id: 'clock',
      label: `Clock: ${timeText()}`,
      aria: () => `Wall clock: it is ${timeText(true)}`,
      act: () => {
        ctx.setLabel('clock', timeText(true));
        if (animated()) gsap.fromTo(hands.s, { opacity: 0.3 }, { opacity: 1, duration: 0.4 });
      },
    });
  }

  /* =====================================================================
   * Desk drawer → resume folder
   * ===================================================================== */
  {
    const closed = all('[data-obj="drawer"] .drawer-closed');
    const opened = all('[data-obj="drawer"] .drawer-open');
    let isOpen = false;
    const resumeItem = content.items.find((i) => i.type === 'me' && i.layout === 'resume');
    const setDrawer = (open: boolean, anim = true) => {
      isOpen = open;
      if (open) {
        closed.forEach((e) => e.setAttribute('display', 'none'));
        opened.forEach((e) => e.removeAttribute('display'));
        if (anim && animated()) gsap.fromTo(opened, { y: -6, opacity: 0 }, { y: 0, opacity: 1, duration: 0.28, ease: 'power3.out' });
      } else {
        opened.forEach((e) => e.setAttribute('display', 'none'));
        closed.forEach((e) => e.removeAttribute('display'));
        if (anim && animated()) gsap.fromTo(closed, { y: 6, opacity: 0 }, { y: 0, opacity: 1, duration: 0.22, ease: 'power3.out' });
      }
      ctx.setLabel('drawer', open ? 'Open the resume' : 'Open the drawer');
    };
    reg({
      id: 'drawer',
      label: 'Open the drawer',
      aria: () => (isOpen ? 'Desk drawer, open: open the resume' : 'Desk drawer: slide it open'),
      act: () => {
        if (!isOpen) return setDrawer(true);
        if (resumeItem) bus.emit('nav:go', { to: 'item', id: resumeItem.id });
        else openUrl(links.resumePdf);
        window.setTimeout(() => setDrawer(false, false), 900); // closed again when you come back
      },
    });
  }

  /* =====================================================================
   * Envelope → email
   * ===================================================================== */
  reg({ id: 'envelope', aria: 'Envelope: write me an email', act: () => void (window.location.href = links.email) });

  /* =====================================================================
   * Oscilloscope: knob cycles the waveform
   * ===================================================================== */
  {
    const traces = all<SVGPathElement>('.trace');
    const X0 = 371, Y0 = 572, PERIODS = 5;
    const rep = (s: string) => s.repeat(PERIODS);
    const WAVES: [string, string][] = [
      ['sine', `M${X0} ${Y0}${rep('q4 -9 8 0t8 0')}`],
      ['square', `M${X0} ${Y0 - 9}${rep('h8v18h8v-18')}`],
      ['triangle', `M${X0} ${Y0}${rep('l4 -9 8 18 4 -9')}`],
      ['heartbeat', `M${X0} ${Y0}${rep('h2l1 -2 1 2h1l1 -9 1.5 14 1 -5h2l2 -3 2 3h1.5')}`],
    ];
    let w = 0;
    if (traces.length && animated()) loop(gsap.fromTo(traces, { x: 0 }, { x: -16, duration: 1.1, ease: 'none', repeat: -1 }));
    reg({
      id: 'scope',
      label: 'Oscilloscope: sine',
      aria: () => `Oscilloscope: showing a ${WAVES[w][0]} wave. Activate to change the waveform`,
      act: () => {
        w = (w + 1) % WAVES.length;
        traces.forEach((t) => t.setAttribute('d', WAVES[w][1]));
        ctx.setLabel('scope', `Oscilloscope: ${WAVES[w][0]}`);
      },
    });
  }

  /* =====================================================================
   * Raspberry Pi: the activity LED flickers now and then; click → it blinks a boot pattern and a tiny
   * "rpi online" tag pops up over the board
   * ===================================================================== */
  {
    const led = all('[data-obj="rpi"] .led');
    const tag = all('[data-obj="rpi"] .rpi-tag');
    let idle: gsap.core.Timeline | null = null;
    if (led.length && animated()) {
      // disk activity: two quick flickers, then quiet (time-based, pauses with the room)
      idle = loop(
        gsap
          .timeline({ repeat: -1, repeatDelay: 1.6 })
          .to(led, { opacity: 0.15, duration: 0.05 })
          .to(led, { opacity: 1, duration: 0.05 }, '+=0.08')
          .to(led, { opacity: 0.15, duration: 0.05 }, '+=0.12')
          .to(led, { opacity: 1, duration: 0.05 }, '+=0.06'),
      );
    }
    let busy = false;
    reg({
      id: 'rpi',
      aria: 'Raspberry Pi: blink its activity LED',
      act: () => {
        if (busy || !led.length) return;
        busy = true;
        idle?.pause();
        const done = () => {
          busy = false;
          gsap.set(led, { opacity: 1 });
          if (ambient.active) idle?.play();
        };
        if (!animated()) {
          // no motion: the tag just shows for a moment
          gsap.set(tag, { opacity: 1 });
          window.setTimeout(() => (gsap.set(tag, { opacity: 0 }), done()), 1800);
          return;
        }
        const tl = gsap.timeline({ onComplete: done });
        // boot pattern: three slow, then a burst of fast
        let t = 0;
        for (const [on, off] of [[0.22, 0.18], [0.22, 0.18], [0.22, 0.3], [0.06, 0.06], [0.06, 0.06], [0.06, 0.06], [0.06, 0.06], [0.06, 0.2]]) {
          tl.set(led, { opacity: 1 }, t);
          t += on;
          tl.set(led, { opacity: 0.1 }, t);
          t += off;
        }
        tl.fromTo(tag, { opacity: 0, y: 3 }, { opacity: 1, y: 0, duration: 0.24, ease: 'quint.out' }, 0.15);
        tl.to(tag, { opacity: 0, duration: 0.3, ease: 'power1.in' }, t + 0.9);
      },
    });
  }

  /* =====================================================================
   * Wall pieces: the Bangladesh flag and the USC pennant swing a little when touched
   * ===================================================================== */
  for (const [id, aria, origin] of [
    ['bdflag', 'Bangladesh flag: give it a nudge', '60 2'],
    ['pennant', 'USC pennant: give it a nudge', '10 5'],
  ] as const) {
    const el = svg.querySelector<SVGGElement>(`[data-obj="${id}"]`);
    if (!el) continue;
    const parts = [...el.querySelectorAll<SVGGElement>(':scope > .c, :scope > .i')];
    reg({
      id,
      aria,
      act: () => {
        if (!animated()) return;
        gsap.killTweensOf(parts);
        gsap
          .timeline()
          .to(parts, { rotation: 4, svgOrigin: origin, duration: 0.18, ease: 'power2.out' })
          .to(parts, { rotation: 0, svgOrigin: origin, duration: 1.4, ease: 'elastic.out(1, 0.3)' });
      },
    });
  }

  /* =====================================================================
   * Soldering iron: smoke (drifting, and a puff on click)
   * ===================================================================== */
  {
    const smoke = all<SVGPathElement>('[data-obj="iron"] .smoke');
    let idle: gsap.core.Tween | null = null;
    if (smoke.length && animated()) {
      gsap.set(smoke, { opacity: 0.55 });
      idle = loop(gsap.fromTo(smoke, { y: 0, opacity: 0.55, scaleX: 1 }, { y: -7, opacity: 0.12, scaleX: 1.25, svgOrigin: '186 620', duration: 2.4, ease: 'sine.inOut', repeat: -1, yoyo: true }));
    }
    reg({
      id: 'iron',
      aria: 'Soldering iron: a puff of smoke',
      act: ({ el }) => {
        const host = el.querySelector(':scope > .i');
        const base = smoke[0];
        if (!host || !base || !animated()) return;
        for (let i = 0; i < 3; i++) {
          const p = base.cloneNode(true) as SVGPathElement;
          p.setAttribute('class', 'smoke-puff');
          p.setAttribute('stroke-width', '1.1');
          p.removeAttribute('style');
          host.append(p);
          gsap.fromTo(p, { x: 0, y: 0, opacity: 0, scale: 0.7, svgOrigin: '186 620' }, { x: rnd(-6, 8), y: -rnd(18, 30), opacity: 0.9, scale: rnd(1.1, 1.5), duration: 0.5, delay: i * 0.18, ease: 'power1.out', onComplete: () => void gsap.to(p, { opacity: 0, y: '-=10', duration: 0.9, ease: 'sine.in', onComplete: () => p.remove() }) });
        }
        void idle;
      },
    });
  }

  /* =====================================================================
   * Chai mug: steam, refill on click
   * ===================================================================== */
  {
    const steamPaths = all<SVGPathElement>('[data-obj="mug"] .steam path');
    const steam = all('[data-obj="mug"] .steam');
    if (animated()) steamPaths.forEach((p, i) => loop(gsap.fromTo(p, { y: 0, opacity: 0.8 }, { y: -5, opacity: 0.2, duration: 2.1 + i * 0.7, ease: 'sine.inOut', repeat: -1, yoyo: true })));
    reg({
      id: 'mug',
      aria: 'Chai mug: Refill chai',
      act: () => {
        if (!animated() || !steam.length) return;
        gsap.fromTo(steam, { scaleY: 1, opacity: 1 }, { scaleY: 1.6, opacity: 1, svgOrigin: '222 598', duration: 0.5, ease: 'power2.out', yoyo: true, repeat: 1, repeatDelay: 1.2 });
      },
    });
  }

  /* =====================================================================
   * Laptop code scrolling
   * ===================================================================== */
  {
    const code = all('.code');
    if (code.length && animated()) loop(gsap.fromTo(code, { y: 0 }, { y: -90, duration: 9, ease: 'none', repeat: -1 }));
  }

  /* =====================================================================
   * Globe: click or drag to spin
   * ===================================================================== */
  {
    const spins = all('[data-obj="globe"] .globe-spin');
    const g = { v: 0 };
    const apply = () => gsap.set(spins, { x: ((g.v % 60) + 60) % 60 });
    let spin: gsap.core.Tween | null = null;
    let dragMoved = false;
    const el = reg({
      id: 'globe',
      aria: 'Globe: spin it (click, or drag with a mouse)',
      act: () => {
        if (dragMoved) {
          dragMoved = false;
          return;
        }
        spin?.kill();
        if (!animated()) {
          g.v += rnd(10, 50);
          apply();
          return;
        }
        spin = gsap.to(g, { v: `+=${rnd(150, 260)}`, duration: 2.4, ease: 'power3.out', onUpdate: apply });
      },
    });
    if (el) {
      let x0 = 0, v0 = 0, active = false, last = 0, vel = 0;
      const k = () => 60 / ((el.getBoundingClientRect().width || 60) * 0.88); // scene units per px of drag
      el.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch' || !animated()) return;
        spin?.kill();
        active = true;
        dragMoved = false;
        x0 = e.clientX;
        v0 = g.v;
        last = e.clientX;
        vel = 0;
        el.setPointerCapture(e.pointerId);
        el.classList.add('is-dragging');
      });
      el.addEventListener('pointermove', (e) => {
        if (!active) return;
        if (Math.abs(e.clientX - x0) > 4) dragMoved = true;
        g.v = v0 + (e.clientX - x0) * k();
        vel = (e.clientX - last) * k();
        last = e.clientX;
        apply();
      });
      const end = () => {
        if (!active) return;
        active = false;
        el.classList.remove('is-dragging');
        if (dragMoved) spin = gsap.to(g, { v: `+=${vel * 22}`, duration: 1.4, ease: 'power3.out', onUpdate: apply });
        // a drag's trailing click is swallowed by dragMoved; clear it if no click follows
        window.setTimeout(() => (dragMoved = false), 60);
      };
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
    }
  }

  /* =====================================================================
   * Multimeter: wiggling needle + random reading
   * ===================================================================== */
  {
    const needles = all('[data-obj="multimeter"] .mm-needle');
    const displays = all('[data-obj="multimeter"] .mm-display');
    const show = (v: number) => displays.forEach((d) => (d.textContent = v.toFixed(2)));
    reg({
      id: 'multimeter',
      aria: 'Multimeter: take a reading',
      act: () => {
        const reading = rnd(0.1, 9.9);
        const to = -50 + (reading / 9.9) * 100; // needle angle follows the reading
        if (!animated()) {
          gsap.set(needles, { rotation: to });
          return show(reading);
        }
        const c = { v: parseFloat(displays[0]?.textContent || '8.88') };
        gsap
          .timeline()
          .to(needles, { rotation: to + 35, duration: 0.12, ease: 'power2.out' })
          .to(needles, { rotation: to - 22, duration: 0.14 })
          .to(needles, { rotation: to + 8, duration: 0.12 })
          .to(needles, { rotation: to, duration: 0.2 }, '>');
        gsap.to(c, { v: reading, duration: 0.55, ease: 'steps(7)', onUpdate: () => show(c.v) });
      },
    });
    const ms = needles;
    ms.forEach((n) => gsap.set(n, { svgOrigin: n.getAttribute('style')?.match(/transform-origin:\s*([\d.]+)px\s+([\d.]+)px/)?.slice(1, 3).join(' ') ?? '0 0' }));
  }

  /* =====================================================================
   * Jersey: flip to show the back; sways gently
   * ===================================================================== */
  {
    const shirts = all('[data-obj="jersey"] .jersey-shirt');
    const hang = all('[data-obj="jersey"] .jersey-hang');
    const fronts = all('[data-obj="jersey"] .jersey-front');
    const backs = all('[data-obj="jersey"] .jersey-back');
    let back = false;
    const swap = (b: boolean) => {
      back = b;
      fronts.forEach((e) => (b ? e.setAttribute('display', 'none') : e.removeAttribute('display')));
      backs.forEach((e) => (b ? e.removeAttribute('display') : e.setAttribute('display', 'none')));
      ctx.setLabel('jersey', b ? 'Flip it back' : 'Flip the jersey');
    };
    if (hang.length && animated()) loop(gsap.fromTo(hang, { rotation: -1.1 }, { rotation: 1.1, svgOrigin: '1290 404', duration: 3.4, ease: 'sine.inOut', repeat: -1, yoyo: true }));
    reg({
      id: 'jersey',
      label: 'Flip the jersey',
      aria: () => (back ? 'Jersey, showing the back: flip it to the front' : 'Jersey: flip it to see the back'),
      act: () => {
        const next = !back;
        if (!animated()) return swap(next);
        gsap.to(shirts, { scaleX: 0, svgOrigin: '1290 500', duration: 0.2, ease: 'power2.in', onComplete: () => {
          swap(next);
          gsap.to(shirts, { scaleX: 1, svgOrigin: '1290 500', duration: 0.26, ease: 'power2.out' });
        } });
      },
    });
  }

  /* =====================================================================
   * Pirate flag: gust on click, gentle sway when it rains
   * ===================================================================== */
  {
    const cloth = all('[data-obj="flag"] .flag-cloth');
    let gentle: gsap.core.Tween | null = null;
    const setGentle = (on: boolean) => {
      if (on && !gentle && animated() && cloth.length) {
        gentle = loop(gsap.fromTo(cloth, { skewY: -1.4, scaleX: 1 }, { skewY: 1.8, scaleX: 0.985, svgOrigin: '1414 386', duration: 1.3, ease: 'sine.inOut', repeat: -1, yoyo: true }));
      } else if (!on && gentle) {
        ambient.remove(gentle);
        gentle.kill();
        gentle = null;
        gsap.to(cloth, { skewY: 0, scaleX: 1, duration: 0.5, ease: 'power2.out' });
      }
    };
    setGentle(['rain', 'storm'].includes(state.get().weather));
    state.on('weather', (s) => setGentle(s.weather === 'rain' || s.weather === 'storm'));
    reg({
      id: 'flag',
      aria: 'Pirate flag: blow a gust of wind',
      act: () => {
        if (!animated() || !cloth.length) return;
        gentle?.pause();
        gsap
          .timeline({ onComplete: () => void (gentle && ambient.active && gentle.play()) })
          .to(cloth, { skewY: -9, scaleX: 0.93, svgOrigin: '1414 386', duration: 0.22, ease: 'power2.out' })
          .to(cloth, { skewY: 7, scaleX: 1.02, duration: 0.26, ease: 'sine.inOut' })
          .to(cloth, { skewY: -5, scaleX: 0.97, duration: 0.26, ease: 'sine.inOut' })
          .to(cloth, { skewY: 3, scaleX: 1, duration: 0.28, ease: 'sine.inOut' })
          .to(cloth, { skewY: 0, scaleX: 1, duration: 0.4, ease: 'sine.out' });
      },
    });
  }

  /* =====================================================================
   * Soccer ball: kick it; a little physics, then it rolls back
   * ===================================================================== */
  {
    const rolls = all('[data-obj="ball"] .ball-roll');
    const shadows = all('[data-obj="ball"] .ball-shadow');
    const R = 34, CX = 1296, CY = 906;
    const s = { x: 0, y: 0, vx: 0, vy: 0, rot: 0 };
    let running = false, comeBack: gsap.core.Tween | gsap.core.Timeline | null = null, jumped = false;
    const draw = () => {
      gsap.set(rolls, { x: s.x, y: s.y, rotation: s.rot, svgOrigin: `${CX} ${CY}` });
      gsap.set(shadows, { x: s.x, opacity: Math.max(0.35, 1 + s.y / 220) });
    };
    const step = (_t: number, dt: number) => {
      const d = Math.min(dt / 1000, 0.05);
      const px = s.x;
      s.vy += 1700 * d;
      s.y += s.vy * d;
      s.x += s.vx * d;
      if (s.y >= 0) {
        s.y = 0;
        if (s.vy > 90) s.vy *= -0.5;
        else s.vy = 0;
        s.vx *= 1 - 0.9 * d; // rolling friction
      }
      if (s.x < -760) {
        s.x = -760;
        s.vx = Math.abs(s.vx) * 0.6;
      } else if (s.x > 250) {
        s.x = 250;
        s.vx = -Math.abs(s.vx) * 0.6;
      }
      s.rot += ((s.x - px) / R) * (180 / Math.PI);
      draw();
      if (s.y === 0 && s.vy === 0 && Math.abs(s.vx) < 14) {
        gsap.ticker.remove(step);
        running = false;
        s.vx = 0;
        // settle: roll back to where it started
        const from = s.x;
        const back = { p: 0 };
        comeBack = gsap.to(back, {
          p: 1,
          duration: Math.min(2.4, 0.6 + Math.abs(from) / 420),
          delay: 1,
          ease: 'power2.inOut',
          onUpdate: () => {
            const nx = from * (1 - back.p);
            s.rot += ((nx - s.x) / R) * (180 / Math.PI);
            s.x = nx;
            draw();
          },
        });
      }
    };
    reg({
      id: 'ball',
      aria: 'Soccer ball: kick it',
      act: () => {
        if (!rolls.length) return;
        if (!animated()) {
          jumped = !jumped;
          s.x = jumped ? -160 : 0;
          s.rot = jumped ? -300 : 0;
          return draw();
        }
        comeBack?.kill();
        s.vx = (s.x < -300 ? 1 : -1) * rnd(300, 430);
        s.vy = -rnd(380, 520);
        if (!running) {
          running = true;
          gsap.ticker.add(step);
        }
      },
    });
  }

  /* =====================================================================
   * Plant: water it; sways gently
   * ===================================================================== */
  {
    const leaves = all('[data-obj="plant"] .leaves');
    if (leaves.length && animated()) loop(gsap.fromTo(leaves, { rotation: -1.3 }, { rotation: 1.3, svgOrigin: '1578 784', duration: 4.2, ease: 'sine.inOut', repeat: -1, yoyo: true }));
    reg({
      id: 'plant',
      aria: 'Plant: water it',
      act: ({ el }) => {
        if (!animated()) return;
        const host = el.querySelector(':scope > .i');
        if (host) {
          for (let i = 0; i < 5; i++) {
            const d = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            d.setAttribute('class', 'water-drop');
            d.setAttribute('d', 'M0 -5c2 3 3.4 5 3.4 7.2a3.4 3.4 0 0 1 -6.8 0c0 -2.2 1.4 -4.2 3.4 -7.2z');
            d.setAttribute('fill', SPOT_BURGUNDY_TINT);
            d.setAttribute('stroke', '#1A1412');
            d.setAttribute('stroke-width', '.6');
            host.append(d);
            gsap.fromTo(d, { x: 1556 + rnd(0, 44), y: 700, opacity: 0 }, { y: 772, opacity: 1, duration: 0.5, delay: i * 0.13, ease: 'power2.in', onComplete: () => void gsap.to(d, { opacity: 0, y: '+=6', duration: 0.18, onComplete: () => d.remove() }) });
          }
        }
        gsap.fromTo(leaves, { scaleY: 0.94 }, { scaleY: 1, svgOrigin: '1578 784', duration: 1.1, delay: 0.55, ease: 'elastic.out(1, 0.35)', overwrite: false });
      },
    });
  }

  /* =====================================================================
   * Picture frame (ME shelf) → About Rahat
   * ===================================================================== */
  {
    const about = content.items.find((i) => i.type === 'me' && i.layout === 'about');
    reg({
      id: 'frame',
      aria: 'Picture frame: about Rahat',
      act: () => bus.emit('nav:go', about ? { to: 'item', id: about.id } : { to: 'shelf', type: 'me' }),
    });
  }
}
