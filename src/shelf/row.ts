/**
 * One shelf of the bookcase. The row is a pure function of a continuous float `pos`
 * (the selected index as a real number). Selection = GSAP tween of pos; drag/wheel move pos directly.
 * Every item has its own physical size (books vary in height/thickness, tapes are uniform), so each
 * slot carries its own --W/--H/--D. The row loops infinitely only when its items overfill the width;
 * otherwise it shows them once, centered.
 * In list mode the same items render as an editorial list (thumbnail → same open transition).
 */
import { gsap } from 'gsap';
import { bus } from '../bus';
import { motion, tapeGeom } from '../theme/tokens';
import { finePointer, reducedMotion, sec } from '../motion';
import { coverAspect, renderCoverFace, renderSpineFace } from '../tape';
import type { CursorState, Item, ItemType, ShelfConfig } from '../types';

export type Source = 'key' | 'button' | 'wheel' | 'drag' | 'click' | 'api' | 'init';
export type Mode = 'shelf' | 'list';

export interface RowGeom {
  vw: number;
  Hmax: number; // tallest object on this shelf when active (px)
  base: number; // y of the shelf line when active (px, viewport coords)
  listTop: number; // list mode area (viewport coords)
  listBottom: number;
  mobile: boolean;
}

interface Slot {
  el: HTMLElement;
  box: HTMLElement;
  front: HTMLElement;
  spine: HTMLElement;
  shadow: HTMLElement;
  disc: HTMLElement;
  k: number;
  item: Item | null;
  cover: boolean;
  jy: number;
  jr: number;
}

export const TYPE_LABEL: Record<ItemType, string> = { project: 'Project', blog: 'Blog', vlog: 'Vlog', experience: 'Experience', me: 'Me' };

const mod = (a: number, n: number) => ((a % n) + n) % n;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
function hash01(s: string, salt: number) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967295;
}
function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
export const ARROW_R = '<svg viewBox="0 0 28 10" width="28" height="10" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1"><path d="M1 5h26M23 1l4 4-4 4"/></svg>';
const PLAY = '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M3.5 2l6.5 4-6.5 4z" fill="currentColor"/></svg>';

const LIST_THUMB_W = 52; // px, list-mode cover thumbnail width
const THUMB_RENDER_W = 200; // px, the face is rendered at this width and scaled down (crisp type)

export interface Row {
  cfg: ShelfConfig;
  items: Item[];
  el: HTMLElement;
  readonly loops: boolean;
  mode: Mode;
  layout(g: RowGeom): void;
  render(): void;
  step(dir: number, source: Source): void;
  select(index: number, opts?: { instant?: boolean; source?: Source }): Promise<void>;
  selectedIndex(): number;
  selectedItem(): Item;
  face(): HTMLElement | null;
  tape(): HTMLElement | null;
  tilt(): number;
  focusSelected(): void;
  setActive(on: boolean, instant?: boolean): void;
  setInteractive(on: boolean): void;
  setMode(m: Mode, instant?: boolean): void;
  listMove(dir: number): void;
  dragStart(): void;
  dragMove(dx: number): void;
  dragEnd(vx: number): void;
  isDragging(): boolean;
}

export function createRow(cfg: ShelfConfig, items: Item[], startIndex: number): Row {
  const el = h('section', 'bc-row');
  el.dataset.shelf = cfg.type;
  el.setAttribute('aria-label', `${cfg.label} shelf`);

  const stage = h('div', 'sh-stage');
  stage.setAttribute('role', 'region');
  stage.setAttribute('aria-roledescription', 'carousel');
  stage.setAttribute('aria-label', cfg.label);
  const line = h('div', 'bc-line');
  const caption = h('div', 'sh-meta'); // x position set by render()
  const capIn = h('div', 'sh-meta__in'); // animated by mode switches
  const mask = h('div', 'sh-meta__mask');
  capIn.append(mask);
  caption.append(capIn);
  const listEl = h('div', 'bl is-off'); // laid out from the start, invisible until List is chosen
  el.append(line, stage, caption, listEl);

  /* ---------- state ---------- */
  const n = items.length;
  const st = { pos: clamp(startIndex, 0, n - 1) };
  let target = st.pos;
  let tween: gsap.core.Tween | null = null;
  let active = false;
  let interactive = true;
  let mode: Mode = 'shelf';
  let shown: Mode = 'shelf'; // what is on screen (list only while active)
  let dragging = false;
  let selK = Math.round(st.pos);
  let loops = false;
  let g: RowGeom = { vw: 0, Hmax: 0, base: 0, listTop: 0, listBottom: 0, mobile: false };
  let pitch = 60; // average spine pitch, for drag mapping
  let dragStartPos = 0;

  const slots = new Map<number, Slot>();
  const pool: Slot[] = [];

  /** 1 = this shelf is active and its selected item is pulled out face-first; 0 = only spines. */
  const pr = { v: 0 };

  /* wobble spring */
  let wob = 0, wobV = 0, vel = 0, lastPos = st.pos, lastT = 0, running = false;

  /* ---------- geometry ---------- */
  interface Dims { W: number; H: number; D: number; gap: number }
  let dims: Dims[] = [];
  const itemAt = (k: number) => items[mod(k, n)];
  const dimAt = (k: number) => dims[mod(k, n)];

  function computeDims() {
    const unitD = g.Hmax / 6; // a VHS spine's thickness
    dims = items.map((it) => {
      const H = g.Hmax * it.geom.heightF;
      const D = H / it.geom.spineRatio;
      const W = H / it.geom.coverAspect;
      // tapes stand apart in their cases; books lean on each other
      const gap = it.object === 'vhs' ? unitD * tapeGeom.gap : it.object === 'postcard' ? unitD * 0.14 : unitD * (0.03 + 0.04 * hash01(it.id, 9));
      return { W, H, D, gap };
    });
    pitch = dims.reduce((s, d) => s + d.D + d.gap, 0) / n;
    const natural = dims.reduce((s, d) => s + d.D + d.gap, 0) + Math.max(...dims.map((d) => d.W - d.D));
    loops = natural > g.vw * 1.02;
  }

  const openness = (k: number, p: number) => smooth(Math.max(0, 1 - Math.abs(k - p))) * pr.v;
  const slotWidth = (k: number, o: number) => {
    const d = dimAt(k);
    const th = (Math.PI / 2) * (1 - o);
    return d.W * Math.cos(th) + d.D * Math.sin(th) + d.gap;
  };

  /* ---------- slots ---------- */
  function makeSlot(): Slot {
    const s = h('div', 'sh-slot');
    const box = h('div', 'sh-box');
    box.setAttribute('role', 'button');
    const front = h('div', 'sh-face sh-face--front');
    const spine = h('div', 'sh-face sh-face--spine');
    // no back cover: books only turn between spine-out (90°) and cover-out (0°), so it never shows,
    // and every face is a 3D layer the browser has to paint and composite
    const right = h('div', 'sh-face sh-face--right');
    const top = h('div', 'sh-face sh-face--top');
    const disc = h('span', 'sh-disc');
    disc.setAttribute('aria-hidden', 'true');
    disc.innerHTML = PLAY;
    box.append(front, spine, right, top, disc);
    const shadow = h('div', 'sh-shadow');
    s.append(shadow, box);
    return { el: s, box, front, spine, shadow, disc, k: 0, item: null, cover: false, jy: 0, jr: 0 };
  }

  function bind(s: Slot, k: number) {
    const item = itemAt(k);
    const d = dimAt(k);
    s.k = k;
    gsap.killTweensOf(s.el);
    s.el.style.opacity = '';
    s.el.dataset.k = String(k);
    s.jy = hash01(item.id + ':' + k, 2) * 2;
    s.jr = (hash01(item.id + ':' + k, 3) - 0.5) * 0.6;
    s.el.style.setProperty('--W', d.W.toFixed(2) + 'px');
    s.el.style.setProperty('--H', d.H.toFixed(2) + 'px');
    s.el.style.setProperty('--D', d.D.toFixed(2) + 'px');
    if (s.item !== item) {
      s.item = item;
      s.cover = false;
      s.front.textContent = '';
      s.spine.textContent = '';
      s.spine.append(renderSpineFace(item));
      s.el.style.setProperty('--spine', item.spineHex);
      s.el.dataset.object = item.object;
      s.box.setAttribute('aria-label', `${item.title} — ${item.kicker}, ${item.year}`);
    }
    s.cover = s.cover && s.front.childElementCount > 0;
    applyA11y(s);
  }

  function applyA11y(s: Slot) {
    const d = s.k - selK;
    const canonical = loops ? d >= -Math.floor((n - 1) / 2) && d <= Math.floor(n / 2) : true;
    s.box.tabIndex = active && s.k === selK ? 0 : -1;
    if (canonical) s.el.removeAttribute('aria-hidden');
    else s.el.setAttribute('aria-hidden', 'true');
    if (s.k === selK) s.box.setAttribute('aria-current', 'true');
    else s.box.removeAttribute('aria-current');
  }

  function releaseAll() {
    for (const s of slots.values()) {
      s.el.remove();
      pool.push(s);
    }
    slots.clear();
  }

  /* ---------- the model: everything below is a pure function of p ---------- */
  function render() {
    if (!g.Hmax) return;
    const reduced = reducedMotion();
    let p = reduced ? Math.round(st.pos) : st.pos;
    const c = new Map<number, number>(); // slot centre x (viewport coords)
    let kmin: number, kmax: number;

    if (loops) {
      const kref = Math.floor(p);
      const fr = p - kref;
      const wOf = (k: number) => slotWidth(k, openness(k, p));
      const rel = new Map<number, number>([[kref, 0]]);
      rel.set(kref + 1, (wOf(kref) + wOf(kref + 1)) / 2);
      const P = fr * rel.get(kref + 1)!;
      const half = g.vw / 2 + g.Hmax; // margin beyond the edges
      kmax = kref + 1;
      while (rel.get(kmax)! - P < half) {
        rel.set(kmax + 1, rel.get(kmax)! + (wOf(kmax) + wOf(kmax + 1)) / 2);
        kmax++;
      }
      kmin = kref;
      while (P - rel.get(kmin)! < half) {
        rel.set(kmin - 1, rel.get(kmin)! - (wOf(kmin) + wOf(kmin - 1)) / 2);
        kmin--;
      }
      for (const [k, v] of rel) c.set(k, g.vw / 2 + v - P);
    } else {
      // shown once, as a centered group; a little rubber band past the ends while dragging
      const pc = clamp(p, 0, n - 1);
      p = pc + (p - pc) * 0.35;
      kmin = 0;
      kmax = n - 1;
      const w = items.map((_, k) => slotWidth(k, openness(k, clamp(p, 0, n - 1))));
      const total = w.reduce((a, b) => a + b, 0);
      let x = g.vw / 2 - total / 2 - (p - clamp(p, 0, n - 1)) * pitch;
      for (let k = 0; k < n; k++) {
        c.set(k, x + w[k] / 2);
        x += w[k];
      }
      p = clamp(p, 0, n - 1);
    }

    // Keep the active cover aligned with the viewport even on short shelves.
    if (!loops && pr.v) {
      const i = Math.floor(p);
      const center = c.get(i)! + ((c.get(i + 1) ?? c.get(i)!) - c.get(i)!) * (p - i);
      const shift = (g.vw / 2 - center) * pr.v;
      for (const [k, x] of c) c.set(k, x + shift);
    }

    for (const [sk, s] of slots) {
      if (sk < kmin || sk > kmax) {
        slots.delete(sk);
        s.el.remove();
        pool.push(s);
      }
    }

    const newSel = Math.round(p);
    const wobAmp = reduced ? 0 : wob * tapeGeom.wobbleMaxDeg;
    for (let k = kmin; k <= kmax; k++) {
      let s = slots.get(k);
      if (!s) {
        s = pool.pop() ?? makeSlot();
        bind(s, k);
        slots.set(k, s);
        stage.append(s.el);
      }
      const d = dimAt(k);
      const dk = k - p;
      const ad = Math.abs(dk);
      const preview = previews.get(k)?.amount ?? 0;
      const open = openness(k, p);
      const o = open + (1 - open) * preview;
      if (!s.cover && (ad <= 3 || preview > 0) && s.item) {
        s.front.append(renderCoverFace(s.item, { size: 'shelf', eager: ad <= 2 }));
        s.cover = true;
      }
      const x = c.get(k)! + (g.vw / 2 - c.get(k)!) * preview;
      const th = 90 * (1 - o);
      const tz = -(d.W / 2) * (1 - o) - (d.D / 2) * o;
      const lean = reduced ? 0 : wobAmp * Math.min(ad, 1) * Math.exp(-ad / 2) * (1 - o);
      const rz = (reduced ? 0 : tapeGeom.selectedTiltDeg * o) + s.jr * (1 - o) + lean;
      const sc = reduced ? 1 : 1 + (tapeGeom.selectedScale - 1) * o;
      const lift = reduced ? 0 : tapeGeom.selectedLiftPx * o;
      s.el.style.transform = `translate3d(${x.toFixed(2)}px,${(g.base + s.jy * (1 - o)).toFixed(2)}px,0)`;
      s.box.style.transform = `translateY(${-lift.toFixed(2)}px) translateZ(${tz.toFixed(2)}px) rotateZ(${rz.toFixed(3)}deg) rotateY(${th.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
      s.el.style.setProperty('--o', o.toFixed(3));
      s.el.style.zIndex = String(preview ? 1100 + Math.round(preview * 100) : Math.max(1, Math.round(1000 - ad * 20)));
      s.shadow.style.transform = `translateX(-50%) scaleX(${(slotWidth(k, o) / d.W).toFixed(3)})`;
      s.shadow.style.opacity = (0.75 + 0.25 * o).toFixed(2);
      s.disc.style.opacity = String(Math.pow(Math.max(0, o * 1.4 - 0.4), 2).toFixed(3));
    }

    // caption follows the selected item (centered when looping)
    const fl = Math.floor(p);
    const cx = loops ? g.vw / 2 : (c.get(fl) ?? g.vw / 2) + ((c.get(Math.min(fl + 1, kmax)) ?? 0) - (c.get(fl) ?? 0)) * (p - fl);
    // the caption's width is measured when its text or the layout changes, never here: reading it
    // after the transforms above forced a full layout on every frame
    if (!capHalf) capHalf = caption.offsetWidth / 2 || 180;
    const half = Math.min(capHalf, g.vw / 2);
    const margin = g.mobile ? 16 : 96;
    caption.style.transform = `translateX(${clamp(cx, margin + half, g.vw - margin - half).toFixed(1)}px) translateX(-50%)`;

    if (newSel !== selK) {
      selK = newSel;
      onSelK();
    }
  }

  function onSelK() {
    const hadFocus = stage.contains(document.activeElement);
    for (const s of slots.values()) applyA11y(s);
    if (hadFocus) slots.get(selK)?.box.focus({ preventScroll: true });
    showMeta(mod(selK, n));
    syncListSel();
  }

  /* ---------- caption ---------- */
  let capHalf = 0; // half the caption's width (0 = measure on the next render)
  let metaEls: HTMLElement[] = [];
  let metaIdx = -1;
  function showMeta(idx: number, instant = false) {
    if (idx === metaIdx && !instant) return;
    metaIdx = idx;
    const it = items[idx];
    const m = h('div', 'sh-meta__item');
    m.append(h('h3', 'sh-title', it.title));
    m.append(h('p', 'sh-sub t-kicker', `${TYPE_LABEL[it.type]} / ${it.summary}`));
    m.append(h('p', 'sh-year t-micro', it.year));
    const old = metaEls;
    metaEls = [m];
    mask.append(m);
    capHalf = 0;
    const reduced = reducedMotion();
    old.forEach((o) => {
      gsap.killTweensOf(o);
      if (instant) return o.remove();
      gsap.to(o, reduced ? { opacity: 0, duration: sec(motion.fadeMs), onComplete: () => o.remove() } : { yPercent: -115, duration: sec(motion.textRiseMs), ease: 'expo.out', onComplete: () => o.remove() });
    });
    if (instant) return;
    gsap.fromTo(m, reduced ? { opacity: 0 } : { yPercent: 115 }, reduced ? { opacity: 1, duration: sec(motion.fadeMs) } : { yPercent: 0, duration: sec(motion.textRiseMs), ease: 'expo.out' });
  }

  /* ---------- loop ---------- */
  function tick() {
    const now = performance.now();
    const dt = clamp((now - lastT) / 1000, 0.001, 0.05);
    lastT = now;
    const v = (st.pos - lastPos) / dt;
    lastPos = st.pos;
    vel += (v - vel) * 0.35;
    const K = tapeGeom.springK, C = tapeGeom.springC;
    const F = K * clamp(vel * 0.1, -1, 1);
    for (let i = 0; i < 2; i++) {
      const a = F - K * wob - C * wobV;
      wobV += a * (dt / 2);
      wob += wobV * (dt / 2);
    }
    render();
    if (![...previews.values()].some(state => gsap.isTweening(state)) && !tween && !dragging && Math.abs(wob) < 0.002 && Math.abs(wobV) < 0.02 && Math.abs(vel) < 0.02) {
      wob = wobV = vel = 0;
      render();
      gsap.ticker.remove(tick);
      running = false;
    }
  }
  function kick() {
    if (running) return;
    running = true;
    lastT = performance.now();
    lastPos = st.pos;
    gsap.ticker.add(tick);
  }

  /* ---------- selection ---------- */
  let settleResolvers: Array<() => void> = [];
  let lastEmittedId: string | null = null;
  let pendingSource: Source = 'init';
  function settle() {
    const idx = mod(Math.round(st.pos), n);
    const it = items[idx];
    if (active && it.id !== lastEmittedId) {
      lastEmittedId = it.id;
      bus.emit('shelf:select', { id: it.id, index: idx, source: pendingSource });
    }
    const rs = settleResolvers;
    settleResolvers = [];
    rs.forEach((r) => r());
  }

  function goTo(k: number, source: Source, instant = false): Promise<void> {
    if (!loops) k = clamp(k, 0, n - 1);
    clearPreview();
    pendingSource = source;
    target = k;
    tween?.kill();
    tween = null;
    return new Promise<void>((resolve) => {
      settleResolvers.push(resolve);
      if (instant || shown === 'list') {
        st.pos = k;
        render();
        kick();
        settle();
        return;
      }
      if (reducedMotion()) {
        gsap.killTweensOf(stage);
        gsap.to(stage, {
          opacity: 0,
          duration: sec(motion.fadeMs) / 2,
          onComplete: () => {
            st.pos = k;
            render();
            gsap.to(stage, { opacity: 1, duration: sec(motion.fadeMs) / 2, onComplete: settle });
          },
        });
        return;
      }
      tween = gsap.to(st, {
        pos: k,
        duration: sec(motion.shelfMs),
        ease: motion.gsapOutExpo,
        onComplete: () => {
          tween = null;
          st.pos = k;
          settle();
        },
      });
      kick();
    });
  }

  /** Nearest virtual slot showing item index i. */
  function slotFor(i: number): number {
    if (!loops) return i;
    const cur = Math.round(target);
    let delta = mod(i - mod(cur, n), n);
    if (delta > n / 2) delta -= n;
    return cur + delta;
  }

  /* ---------- cursor + pointer ---------- */
  let cursor: CursorState = 'default';
  function setCursor(state: CursorState) {
    if (!interactive || !finePointer() || state === cursor) return;
    cursor = state;
    bus.emit('cursor:state', { state });
  }
  const slotOf = (t: EventTarget | null) => {
    const e = (t as HTMLElement | null)?.closest?.('.sh-slot') as HTMLElement | null;
    return e ? slots.get(Number(e.dataset.k)) : undefined;
  };
  // Keep the source slot reserved. Moving a cover never shifts neighboring hit targets.
  const previews = new Map<number, { amount: number }>();
  let hovered: number | null = null;
  let pending: number | null = null;
  let timer = 0;
  let anchorX = 0;
  function previewBook(k: number | null) {
    if (k === hovered) return;
    const old = hovered;
    hovered = k;
    if (k !== null && !previews.has(k)) previews.set(k, { amount: 0 });
    for (const key of [old, k]) {
      if (key === null) continue;
      const state = previews.get(key)!;
      gsap.to(state, {
        amount: key === k ? 1 : 0, overwrite: true,
        duration: reducedMotion() ? 0 : key === k ? 0.47 : 0.34,
        ease: 'power3.inOut',
        onComplete: () => { if (key !== hovered) previews.delete(key); },
      });
    }
    showMeta(mod(k ?? selK, n));
    kick();
  }
  function clearPreview() {
    clearTimeout(timer);
    timer = 0;
    pending = null;
    previewBook(null);
  }
  stage.addEventListener('pointermove', (e) => {
    if (!active || !interactive || dragging) return;
    const s = slotOf(e.target);
    setCursor(!s ? 'default' : s.k === hovered || s.k === Math.round(target) ? 'open' : 'hover');
    if (e.pointerType !== 'mouse' || e.buttons || tween || shown !== 'shelf') return;
    // Small gaps and the trip from the source to the centered cover get a grace period.
    const key = s && s.k !== selK ? s.k : null;
    if (hovered !== null && !s && Math.abs(e.clientX - anchorX) < 10 &&
        e.clientY >= g.base - dimAt(hovered).H && e.clientY <= g.base) {
      clearTimeout(timer);
      timer = 0;
      return;
    }
    if (pending === key && timer) return;
    clearTimeout(timer);
    timer = 0;
    pending = key;
    if (key === hovered) return;
    timer = window.setTimeout(() => {
      timer = 0;
      anchorX = e.clientX;
      previewBook(key);
    }, key === null ? 130 : 85);
  });
  stage.addEventListener('pointerleave', () => {
    clearPreview();
    if (active && !dragging) setCursor('default');
  });

  let suppressClick = false;
  stage.addEventListener('click', (e) => {
    if (suppressClick || !active || !interactive || shown !== 'shelf') return;
    const s = slotOf(e.target);
    if (!s) {
      if (hovered !== null) void goTo(hovered, 'click');
      return;
    }
    if (s.k === Math.round(target)) bus.emit('tape:open', { id: itemAt(s.k).id, origin: 'shelf' });
    else void goTo(s.k, 'click');
  });

  /* ---------- list mode ---------- */
  const rowsEls: HTMLAnchorElement[] = [];
  const thumbs: HTMLElement[] = [];
  const ol = h('ol', 'bl-list');
  ol.setAttribute('aria-label', `${cfg.label}, list view`);
  items.forEach((it, i) => {
    const li = h('li', 'bl-item');
    const a = h('a', 'bl-row') as HTMLAnchorElement;
    a.href = it.route;
    a.dataset.i = String(i);
    a.setAttribute('aria-label', `${it.title} — ${TYPE_LABEL[it.type]}, ${it.summary}, ${it.year}`);
    const ar = coverAspect(it);
    const thumb = h('span', 'bl-thumb');
    thumb.style.width = `${LIST_THUMB_W}px`;
    thumb.style.height = `${(LIST_THUMB_W * ar).toFixed(1)}px`;
    const inner = h('span', 'bl-thumb__face');
    inner.style.width = `${THUMB_RENDER_W}px`;
    inner.style.height = `${(THUMB_RENDER_W * ar).toFixed(1)}px`;
    inner.style.transform = `scale(${LIST_THUMB_W / THUMB_RENDER_W})`;
    inner.append(renderCoverFace(it, { size: 'shelf' }));
    thumb.append(inner);
    thumbs.push(thumb);
    const main = h('span', 'bl-main');
    main.append(h('span', 'bl-title', it.title), h('span', 'bl-sub t-kicker', `${TYPE_LABEL[it.type]} / ${it.summary}`));
    const tags = h('span', 'bl-tags t-micro', it.tags.join(' · '));
    const year = h('span', 'bl-year t-micro', it.year);
    const arrow = h('span', 'bl-arrow');
    arrow.setAttribute('aria-hidden', 'true');
    arrow.innerHTML = ARROW_R;
    a.append(thumb, main, tags, year, arrow);
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      if (!interactive || !active) return;
      listSel = i;
      void goTo(slotFor(i), 'click', true);
      bus.emit('tape:open', { id: it.id, origin: 'list' });
    });
    a.addEventListener('focus', () => {
      listSel = i;
      syncListSel(false);
    });
    a.addEventListener('pointerenter', () => setCursor('hover'));
    a.addEventListener('pointerleave', () => setCursor('default'));
    li.append(a);
    ol.append(li);
    rowsEls.push(a);
  });
  listEl.append(ol);
  let listSel = mod(selK, n);

  function syncListSel(fromShelf = true) {
    if (fromShelf) listSel = mod(selK, n);
    rowsEls.forEach((a, i) => {
      a.tabIndex = i === listSel ? 0 : -1;
      if (i === listSel) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  }

  /**
   * Shelf ⇄ List. The list is an opaque sheet laid over the shelf (it covers the items, caption and
   * line), so switching only fades and lifts that 2D sheet: the 3D books underneath never change,
   * stay painted, and cost nothing to show again. (Fading the 3D stage itself made the browser
   * re-composite every book each frame, and hiding it threw its paint away.)
   */
  // Web Animations (opacity + transform only): they run on the compositor, so the frames never wait
  // on the main thread and the list isn't repainted while it moves. (Script-driven tweens repainted it.)
  let listAnims: Animation[] = [];
  const stopList = () => {
    listAnims.forEach((an) => an.cancel());
    listAnims = [];
  };
  const EXPO_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
  function showMode(m: Mode, instant: boolean) {
    if (m === shown) return;
    shown = m;
    el.classList.toggle('is-list', m === 'list');
    const reduced = reducedMotion();
    stopList();
    if (m === 'list') {
      listEl.classList.remove('is-off');
      stage.inert = true; // the books under the sheet are out of the tab order
      stage.setAttribute('aria-hidden', 'true');
      caption.setAttribute('aria-hidden', 'true');
      syncListSel();
      if (instant) return;
      if (reduced) {
        listAnims = [listEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: motion.fadeMs })];
        return;
      }
      // the sheet slides up over the shelf, its rows settle in just behind it
      listAnims = [
        listEl.animate([{ opacity: 0, transform: 'translateY(26px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: EXPO_OUT }),
        ...rowsEls.map((r, i) =>
          r.parentElement!.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], {
            duration: 500,
            delay: 50 + Math.min(i, 10) * 30,
            easing: EXPO_OUT,
            fill: 'backwards',
          }),
        ),
      ];
    } else {
      stage.inert = false;
      stage.removeAttribute('aria-hidden');
      caption.removeAttribute('aria-hidden');
      if (instant) return void listEl.classList.add('is-off');
      const out = listEl.animate(
        reduced ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(18px)' }],
        { duration: reduced ? motion.fadeMs : 260, easing: 'cubic-bezier(0.55, 0, 1, 0.45)', fill: 'forwards' },
      );
      listAnims = [out];
      out.onfinish = () => {
        listEl.classList.add('is-off');
        out.cancel(); // drop the fill: the next show starts clean
        listAnims = [];
      };
    }
  }

  /* ---------- API ---------- */
  const row: Row = {
    cfg,
    items,
    el,
    get loops() {
      return loops;
    },
    get mode() {
      return mode;
    },
    set mode(m: Mode) {
      mode = m;
    },
    layout(next) {
      clearPreview();
      g = next;
      el.style.setProperty('--base', g.base.toFixed(1) + 'px');
      el.style.setProperty('--Hmax', g.Hmax.toFixed(1) + 'px');
      el.style.setProperty('--list-top', g.listTop.toFixed(1) + 'px');
      el.style.setProperty('--list-bottom', g.listBottom.toFixed(1) + 'px');
      const wasLoop = loops;
      capHalf = 0;
      computeDims();
      if (wasLoop !== loops && !loops) st.pos = target = clamp(mod(Math.round(st.pos), n), 0, n - 1);
      releaseAll();
      render();
    },
    render,
    step(dir, source) {
      if (!active || !interactive || shown !== 'shelf') return;
      const next = Math.round(target) + dir;
      if (!loops && (next < 0 || next > n - 1)) {
        // a small nudge at the ends instead of a dead key
        if (!reducedMotion()) gsap.fromTo(stage, { x: -dir * 10 }, { x: 0, duration: 0.5, ease: 'expo.out' });
        return;
      }
      void goTo(next, source);
    },
    select(index, opts) {
      return goTo(slotFor(index), opts?.source ?? 'api', !!opts?.instant);
    },
    selectedIndex: () => mod(Math.round(target), n),
    selectedItem: () => items[mod(Math.round(target), n)],
    face() {
      if (shown === 'list') return thumbs[listSel] ?? null;
      return slots.get(Math.round(st.pos))?.front ?? null;
    },
    tape() {
      if (shown === 'list') return thumbs[listSel] ?? null;
      return slots.get(Math.round(st.pos))?.box ?? null;
    },
    tilt: () => (shown === 'list' || reducedMotion() ? 0 : tapeGeom.selectedTiltDeg),
    focusSelected() {
      if (shown === 'list') rowsEls[listSel]?.focus({ preventScroll: true });
      else slots.get(Math.round(st.pos))?.box.focus({ preventScroll: true });
    },
    setActive(on, instant = false) {
      clearPreview();
      active = on;
      // the selected item rotates out of (or back into) the shelf as it becomes (in)active
      gsap.killTweensOf(pr);
      if (instant || reducedMotion()) {
        pr.v = on ? 1 : 0;
        render();
      } else {
        gsap.to(pr, { v: on ? 1 : 0, duration: sec(motion.shelfMs), ease: motion.gsapOutExpo, onUpdate: render });
      }
      el.classList.toggle('is-active', on);
      el.inert = !on;
      for (const s of slots.values()) applyA11y(s);
      if (on) {
        lastEmittedId = null;
        showMode(mode, instant);
        settle();
      } else {
        if (cursor !== 'default') setCursor('default');
        showMode('shelf', instant);
      }
    },
    setInteractive(on) {
      clearPreview();
      interactive = on;
      if (!on) {
        dragging = false;
        cursor = 'default';
      }
    },
    setMode(m, instant = false) {
      clearPreview();
      mode = m;
      if (active) showMode(m, instant);
    },
    listMove(dir) {
      if (shown !== 'list') return;
      listSel = clamp(listSel + dir, 0, n - 1);
      syncListSel(false);
      rowsEls[listSel].focus();
      void goTo(slotFor(listSel), 'key', true);
    },
    dragStart() {
      clearPreview();
      dragging = true;
      dragStartPos = st.pos;
      tween?.kill();
      tween = null;
      el.classList.add('is-dragging');
      kick();
    },
    dragMove(dx) {
      if (!dragging) return;
      const next = dragStartPos - dx / pitch;
      st.pos = loops ? next : clamp(next, -1, n);
    },
    dragEnd(vx) {
      if (!dragging) return;
      dragging = false;
      el.classList.remove('is-dragging');
      suppressClick = true;
      setTimeout(() => (suppressClick = false), 0);
      const v = -vx / pitch; // items/s
      const t = Math.round(st.pos + clamp(v, -6, 6) * 0.12);
      void goTo(t, 'drag');
    },
    isDragging: () => dragging,
  };

  showMeta(mod(selK, n), true);
  syncListSel();
  return row;
}
