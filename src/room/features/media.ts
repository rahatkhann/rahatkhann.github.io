/**
 * Room feature: TV + VCR clock, turntable + music, the header sound toggle. Owner: media workstream.
 *
 * The room's initial JS stays small: the player panel (room/music/panel) and the music engine
 * (audio/music, audio/lofi) are dynamic imports, loaded on first use.
 */
import gsap from 'gsap';
import { bus } from '../../bus';
import { isMobile, reducedMotion } from '../../motion';
import type { Item } from '../../types';
import { PAPER, INK, SPOT, mix, n } from '../art/kit';
import type { RoomCtx } from '../ctx';
import './media.css';

const NS = 'http://www.w3.org/2000/svg';
const SCREEN = { x: 1416, y: 564, w: 90, h: 108 };
const CENTER = `${SCREEN.x + SCREEN.w / 2} ${SCREEN.y + SCREEN.h / 2}`;

type Channel = { kind: 'vlog'; item: Item } | { kind: 'static' } | { kind: 'test' };

export function init(ctx: RoomCtx): void {
  initSoundToggle(ctx);
  initVcrClock(ctx);
  initTv(ctx);
  initTurntable(ctx);
}

/* ------------------------------------------------------------------ sound toggle (header) */
function initSoundToggle(ctx: RoomCtx) {
  const host = document.getElementById('frame-sound');
  if (!host) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'sound-btn';
  btn.setAttribute('aria-label', 'Sound on/off');
  btn.innerHTML =
    '<svg class="sound-btn__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
    '<path class="sound-btn__body" d="M4 9.5h3.6L12.5 5.5v13L7.6 14.5H4z"/>' +
    '<path class="sound-btn__wave" d="M15.6 9.2a4 4 0 0 1 0 5.6M18.2 6.8a7.4 7.4 0 0 1 0 10.4"/>' +
    '<path class="sound-btn__slash" d="M15.4 9.6l5 4.8M20.4 9.6l-5 4.8"/></svg>' +
    '<span class="sound-btn__text t-label">Sound</span>';
  host.append(btn);
  const sync = () => {
    const on = ctx.state.get().sound;
    btn.setAttribute('aria-pressed', String(on));
    btn.title = on ? 'Sound on' : 'Sound off';
  };
  btn.addEventListener('click', () => {
    ctx.audio.setEnabled(!ctx.state.get().sound);
    if (ctx.state.get().sound) ctx.audio.click();
  });
  ctx.state.on('sound', sync);
  sync();
}

/* ------------------------------------------------------------------ VCR clock (real time) */
function initVcrClock(ctx: RoomCtx) {
  const el = ctx.svg.querySelector<SVGTextElement>('.vcr-clock');
  if (!el) return;
  const upd = () => {
    const d = new Date();
    el.textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  upd();
  ctx.ambient.every(5000, upd); // .every keeps running under reduced motion: it is information
}

/* ------------------------------------------------------------------ TV */
function initTv(ctx: RoomCtx) {
  const svg = ctx.svg;
  const live = svg.querySelector<SVGGElement>('.tv-live');
  const glass = svg.querySelector<SVGGElement>('.tv-glass');
  const dot = svg.querySelector<SVGCircleElement>('.tv-dot');
  const pic = svg.querySelector<SVGGElement>('.tv-pic');
  const roll = svg.querySelector<SVGRectElement>('.tv-roll');
  const fx = svg.querySelector<SVGGElement>('.tv-fx');
  if (!live || !glass || !dot || !pic || !roll || !fx) return;

  // the channel list: 'vlogs' expands to one channel per vlog
  const channels: Channel[] = [];
  for (const c of ctx.content.room.tv.channels) {
    if (c === 'vlogs') for (const item of ctx.content.items.filter((i) => i.type === 'vlog')) channels.push({ kind: 'vlog', item });
    else channels.push({ kind: c });
  }
  if (!channels.length) channels.push({ kind: 'static' });

  const flash = document.createElementNS(NS, 'rect');
  flash.setAttribute('x', String(SCREEN.x));
  flash.setAttribute('y', String(SCREEN.y));
  flash.setAttribute('width', String(SCREEN.w));
  flash.setAttribute('height', String(SCREEN.h));
  flash.setAttribute('fill', PAPER);
  flash.setAttribute('opacity', '0');
  live.append(flash);

  const live_ = document.createElement('div'); // screen-reader announcements
  live_.className = 'media-live';
  live_.setAttribute('aria-live', 'polite');
  ctx.root.append(live_);

  const idx = () => ((ctx.state.get().tvChannel % channels.length) + channels.length) % channels.length;
  const cur = () => channels[idx()];
  const name = (c: Channel, k: number) => (c.kind === 'vlog' ? c.item.title : c.kind === 'static' ? 'Static' : 'Test pattern') + ` (channel ${k + 1})`;

  /* ---- picture ---- */
  let snowTick: (() => void) | null = null;
  const rand = (() => {
    let s = 12345;
    return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  })();
  const snowPaths = () => {
    let a = '', b = '';
    for (let i = 0; i < 300; i++) {
      const x = SCREEN.x + rand() * (SCREEN.w - 1.6), y = SCREEN.y + rand() * (SCREEN.h - 1.6);
      const w = 1 + rand() * 1.6;
      const r = `M${n(x)} ${n(y)}h${n(w)}v1.2h${n(-w)}Z`;
      if (i % 2) a += r;
      else b += r;
    }
    return [a, b];
  };

  const draw = (c: Channel, k: number) => {
    snowTick = null;
    const X = SCREEN.x, Y = SCREEN.y, W = SCREEN.w, H = SCREEN.h;
    const tag = `<rect x="${X + 4}" y="${Y + 5}" width="26" height="9" fill="${PAPER}"/><text x="${X + 7}" y="${Y + 11.6}" class="t-cap tv-t" font-size="5.6">CH ${String(k + 1).padStart(2, '0')}</text>`;
    if (c.kind === 'vlog') {
      const title = c.item.title.toUpperCase();
      pic.innerHTML =
        `<image href="${c.item.cover.src}" x="${X}" y="${Y}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"/>` +
        `<rect x="${X}" y="${Y + 78}" width="${W}" height="30" fill="${INK}" fill-opacity=".12"/>` +
        tag +
        `<rect x="${X + 4}" y="${Y + 86}" width="${W - 8}" height="17" fill="${PAPER}" stroke="${INK}" stroke-width=".7"/>` +
        `<rect x="${X + 4}" y="${Y + 86}" width="3" height="17" fill="${SPOT.burgundy}"/>` +
        `<text x="${X + 10}" y="${Y + 92.4}" class="t-cap tv-t" font-size="4.6" style="fill:${SPOT.burgundy}">NOW SHOWING</text>` +
        `<text x="${X + 10}" y="${Y + 99.8}" class="t-cap tv-t tv-title" font-size="6.4" style="letter-spacing:.06em">${title.replace(/&/g, '&amp;')}</text>`;
      const t = pic.querySelector<SVGTextElement>('.tv-title')!;
      requestAnimationFrame(() => {
        // squeeze long titles to the caption plate
        if (t.getComputedTextLength() > W - 17) {
          t.setAttribute('textLength', String(W - 17));
          t.setAttribute('lengthAdjust', 'spacingAndGlyphs');
        }
      });
    } else if (c.kind === 'static') {
      pic.innerHTML =
        `<rect x="${X}" y="${Y}" width="${W}" height="${H}" fill="${mix(PAPER, INK, 0.5)}"/>` +
        `<rect x="${X}" y="${Y}" width="${W}" height="${H}" fill="url(#stipd)"/>` +
        `<path class="tv-snow-a" fill="${PAPER}"/><path class="tv-snow-b" fill="${INK}"/>` +
        tag;
      const a = pic.querySelector('.tv-snow-a')!, b = pic.querySelector('.tv-snow-b')!;
      const redraw = () => {
        const [p, q] = snowPaths();
        a.setAttribute('d', p);
        b.setAttribute('d', q);
      };
      redraw();
      let acc = 0;
      snowTick = () => {
        acc += 1;
        if (acc % 3 === 0) redraw();
      };
    } else {
      const cols = [PAPER, SPOT.ochreLight, SPOT.ochre, SPOT.burgundyTint, SPOT.burgundy, INK];
      const bw = W / cols.length;
      let bars = '', mini = '';
      cols.forEach((col, i) => {
        bars += `<rect x="${n(X + i * bw)}" y="${Y}" width="${n(bw + 0.4)}" height="72" fill="${col}"/>`;
        mini += `<rect x="${n(X + i * bw)}" y="${Y + 72}" width="${n(bw + 0.4)}" height="9" fill="${cols[cols.length - 1 - i]}"/>`;
      });
      pic.innerHTML =
        bars + mini +
        `<rect x="${X}" y="${Y + 81}" width="${W}" height="${H - 81}" fill="${INK}"/>` +
        `<path d="M${X} ${Y + 36}h${W}M${X + W / 2} ${Y}v81" stroke="${INK}" stroke-width=".8" fill="none"/>` +
        `<circle cx="${X + W / 2}" cy="${Y + 36}" r="30" fill="none" stroke="${INK}" stroke-width="1.6"/>` +
        `<circle cx="${X + W / 2}" cy="${Y + 36}" r="30" fill="none" stroke="${PAPER}" stroke-width=".7" stroke-dasharray="3 4"/>` +
        `<circle cx="${X + W / 2}" cy="${Y + 36}" r="12" fill="${PAPER}" stroke="${INK}" stroke-width="1.2"/>` +
        `<text x="${X + W / 2}" y="${Y + 38.4}" text-anchor="middle" class="t-cap tv-t" font-size="6">TEST</text>` +
        `<text x="${X + W / 2}" y="${Y + 99}" text-anchor="middle" class="t-cap" font-size="6.2" style="fill:${PAPER}">NO SIGNAL · ${String(k + 1).padStart(2, '0')}</text>`;
    }
  };

  /* ---- power (CRT) ---- */
  const tl = { cur: null as gsap.core.Timeline | null };
  const stopFx = () => tl.cur?.kill();
  let removeTick: (() => void) | null = null;
  let rollY = 0;
  const startTick = () => {
    removeTick?.();
    removeTick = ctx.ambient.tick((dt) => {
      rollY = (rollY + dt * 34) % (SCREEN.h + 14);
      roll.setAttribute('transform', `translate(0 ${n(rollY - 14)})`);
      snowTick?.();
    });
  };
  const show = (on: boolean) => {
    live.style.display = on ? '' : 'none';
    glass.style.display = on ? 'none' : '';
    dot.style.display = 'none';
  };
  const setPower = (on: boolean, animate: boolean) => {
    stopFx();
    gsap.killTweensOf([live, dot, flash]);
    if (on) {
      draw(cur(), idx());
      startTick();
    } else {
      removeTick?.();
      removeTick = null;
      snowTick = null;
    }
    if (!animate || reducedMotion()) {
      gsap.set(live, { clearProps: 'transform,opacity' });
      gsap.set(flash, { attr: { opacity: 0 } });
      show(on);
      return;
    }
    if (on) {
      show(true);
      gsap.set(live, { scaleX: 0.04, scaleY: 0.012, svgOrigin: CENTER });
      gsap.set(flash, { attr: { opacity: 1 } });
      tl.cur = gsap
        .timeline()
        .to(live, { scaleX: 1, duration: 0.14, ease: 'power2.out' })
        .to(live, { scaleY: 1, duration: 0.28, ease: 'power3.out' })
        .to(flash, { attr: { opacity: 0 }, duration: 0.4, ease: 'power1.out' }, '-=0.15')
        .set(live, { clearProps: 'transform' });
    } else {
      gsap.set(live, { svgOrigin: CENTER });
      tl.cur = gsap
        .timeline()
        .to(flash, { attr: { opacity: 0.9 }, duration: 0.08 })
        .to(live, { scaleY: 0.012, duration: 0.16, ease: 'power2.in' })
        .to(live, { scaleX: 0.02, duration: 0.14, ease: 'power2.in' })
        .add(() => {
          live.style.display = 'none';
          glass.style.display = '';
          dot.style.display = '';
          gsap.set(live, { clearProps: 'transform' });
          gsap.set(flash, { attr: { opacity: 0 } });
        })
        .fromTo(dot, { opacity: 1, scale: 1, svgOrigin: CENTER }, { opacity: 0, scale: 0.2, duration: 0.55, ease: 'power2.out' })
        .add(() => {
          dot.style.display = 'none';
        });
    }
  };

  /** A short burst of static when the channel changes. */
  const switchChannel = () => {
    draw(cur(), idx());
    if (reducedMotion() || !ctx.state.get().tvOn) return;
    gsap.killTweensOf(flash);
    gsap.fromTo(flash, { attr: { opacity: 0.85 } }, { attr: { opacity: 0 }, duration: 0.3, ease: 'power1.out' });
    gsap.fromTo(pic, { y: 3 }, { y: 0, duration: 0.25, ease: 'power2.out', clearProps: 'transform' });
  };

  /* ---- knobs ---- */
  const pw = svg.querySelector<SVGGElement>('[data-ctl="tv-power"] .knob-pointer');
  const ch = svg.querySelector<SVGGElement>('[data-ctl="tv-channel"] .knob-pointer');
  const rot = (g: SVGGElement | null, deg: number) => {
    if (g) g.style.transform = `rotate(${deg}deg)`;
  };

  const announce = () => {
    const s = ctx.state.get();
    live_.textContent = s.tvOn ? `TV on: ${name(cur(), idx())}` : 'TV off';
  };
  const refresh = () => {
    const s = ctx.state.get();
    const c = cur();
    rot(pw, s.tvOn ? 90 : 0);
    rot(ch, idx() * 45);
    ctx.setLabel('tv', !s.tvOn ? 'TV: turn on' : c.kind === 'vlog' ? `Watch: ${c.item.title}` : 'Open vlogs');
    ctx.setLabel('tv-power', s.tvOn ? 'TV power: turn off' : 'TV power: turn on');
    ctx.setLabel('tv-channel', 'Channel: next');
    const tv = svg.querySelector('[data-obj="tv"]');
    tv?.setAttribute('aria-label', !s.tvOn ? 'Vlogs TV: turn on' : c.kind === 'vlog' ? `Vlogs TV, on, ${c.item.title}: open this vlog` : 'Vlogs TV, on: open the vlogs shelf');
    svg.querySelector('[data-ctl="tv-power"]')?.setAttribute('aria-label', s.tvOn ? 'TV power: turn off' : 'TV power: turn on');
    svg.querySelector('[data-ctl="tv-channel"]')?.setAttribute('aria-label', `TV channel: next (now ${name(c, idx())})`);
  };

  ctx.register({
    id: 'tv',
    act: ({ target }) => {
      const s = ctx.state.get();
      if (!s.tvOn) return ctx.state.set({ tvOn: true });
      void target;
      const c = cur();
      bus.emit('nav:go', c.kind === 'vlog' ? { to: 'item', id: c.item.id } : { to: 'shelf', type: 'vlog' });
    },
  });
  ctx.register({
    id: 'tv-power',
    el: '[data-ctl="tv-power"]',
    label: 'TV power',
    aria: 'TV power',
    act: () => ctx.state.set({ tvOn: !ctx.state.get().tvOn }),
  });
  ctx.register({
    id: 'tv-channel',
    el: '[data-ctl="tv-channel"]',
    label: 'Channel',
    aria: 'TV channel',
    act: () => {
      const s = ctx.state.get();
      ctx.state.set({ tvChannel: s.tvChannel + 1, tvOn: true });
    },
  });

  ctx.state.on('tvOn', (s) => {
    setPower(s.tvOn, true);
    refresh();
    announce();
  });
  ctx.state.on('tvChannel', () => {
    if (ctx.state.get().tvOn) switchChannel();
    refresh();
    announce();
  });
  setPower(ctx.state.get().tvOn, false);
  refresh();

  // phones: widen the knobs' tap areas to the right (over empty wall) as far as the neighbouring knob allows
  const hits = () => {
    const s = svg.getBoundingClientRect().height / 1000;
    svg.querySelectorAll<SVGRectElement>('[data-ctl^="tv-"] .hit').forEach((r) => {
      const w = isMobile() ? Math.max(18, 44 / s) : 18;
      r.setAttribute('width', String(n(w)));
    });
  };
  hits();
  window.addEventListener('resize', hits);
}

/* ------------------------------------------------------------------ turntable */
function initTurntable(ctx: RoomCtx) {
  const svg = ctx.svg;
  const record = svg.querySelector<SVGGElement>('.record');
  const arm = svg.querySelector<SVGGElement>('.tonearm');
  const led = svg.querySelector<SVGCircleElement>('.tt-led');
  const music = ctx.content.room.music;
  let angle = 0;
  let removeTick: (() => void) | null = null;

  const el = ctx.register({
    id: 'turntable',
    aria: 'Record player: open the music player',
    label: 'Music',
    act: async () => {
      const { openPlayer } = await import('../music/panel');
      openPlayer(ctx, el ?? undefined);
    },
  });

  const view = (playing: boolean) => {
    if (arm) arm.style.transform = `rotate(${playing ? 70 : 0}deg)`;
    if (led) led.setAttribute('fill', playing ? SPOT.vermilion : INK);
    removeTick?.();
    removeTick = null;
    if (playing) {
      // the spin is a per-frame tick: it pauses off stage / hidden tab and never runs under reduced motion
      removeTick = ctx.ambient.tick((dt) => {
        angle = (angle + dt * 200) % 360;
        record?.setAttribute('transform', `rotate(${n(angle)})`);
      });
    }
    ctx.setLabel('turntable', playing ? 'Music: playing' : 'Music');
  };

  ctx.state.on('musicPlaying', (s) => {
    if (s.musicPlaying) {
      if (music.embed) return void ctx.state.set({ musicPlaying: false }); // an embed plays inside its own panel
      if (!s.sound) ctx.audio.setEnabled(true); // pressing play (or `music` in the terminal) turns the sound on
      void import('../../audio/music').then((m) => m.initMusic());
    }
    view(s.musicPlaying);
  });
  // turning the global sound off stops the music (it would play silently otherwise)
  ctx.state.on('sound', (s) => {
    if (!s.sound && s.musicPlaying) ctx.state.set({ musicPlaying: false });
  });
  view(false);
}
