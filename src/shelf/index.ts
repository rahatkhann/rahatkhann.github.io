/**
 * The shelf. The whole row is a pure function of a continuous float `pos`
 * (the selected index as a real number, unbounded for infinite looping).
 * See render(). Selection = GSAP tween of pos; drag/wheel move pos directly.
 */
import { gsap } from 'gsap';
import { bus } from '../bus';
import { FILTERS } from '../routes';
import { byId, featuredId, itemsFor } from '../content';
import { motion, tapeGeom } from '../theme/tokens';
import { finePointer, isMobile, onReducedMotionChange, reducedMotion, sec } from '../motion';
import { renderCoverFace, renderSpineFace } from '../tape';
import type { CursorState, Filter, Item, ItemType, ShelfAPI } from '../types';
import './shelf.css';

type Source = 'key' | 'button' | 'wheel' | 'drag' | 'click' | 'api' | 'init';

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
  jx: number; // deterministic spine variation
  jy: number;
  jr: number;
}

const TYPE_LABEL: Record<ItemType, string> = { project: 'Project', vlog: 'Vlog', experience: 'Experience', me: 'Me' };
const TYPE_ORDER: ItemType[] = ['project', 'vlog', 'experience', 'me'];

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

const ARROW_L = '<svg viewBox="0 0 28 10" width="28" height="10" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1"><path d="M27 5H1M5 1 1 5l4 4"/></svg>';
const ARROW_R = '<svg viewBox="0 0 28 10" width="28" height="10" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1"><path d="M1 5h26M23 1l4 4-4 4"/></svg>';
const PLAY = '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M3.5 2l6.5 4-6.5 4z" fill="currentColor"/></svg>';

export function initShelf(root: HTMLElement): ShelfAPI {
  root.classList.add('sh-root');
  root.textContent = '';

  /* ---------- DOM ---------- */
  const filtersWrap = h('div', 'sh-filters-wrap');
  const filtersEl = h('div', 'sh-filters');
  filtersEl.setAttribute('role', 'group');
  filtersEl.setAttribute('aria-label', 'Filter the collection');
  const tabs = new Map<Filter, HTMLButtonElement>();
  for (const f of FILTERS) {
    const b = h('button', 'sh-tab t-label', f.label);
    b.type = 'button';
    b.dataset.filter = f.id;
    tabs.set(f.id as Filter, b);
    filtersEl.append(b);
  }
  const listBtn = h('button', 'sh-tab sh-tab--list t-label', 'List');
  listBtn.type = 'button';
  listBtn.setAttribute('aria-pressed', 'false');
  filtersEl.append(listBtn);
  filtersWrap.append(filtersEl);

  const stage = h('div', 'sh-stage');
  stage.setAttribute('role', 'region');
  stage.setAttribute('aria-roledescription', 'carousel');
  stage.setAttribute('aria-label', 'Tapes');

  const meta = h('div', 'sh-meta');
  const mask = h('div', 'sh-meta__mask');
  meta.append(mask);

  const prevBtn = h('button', 'sh-arrow sh-arrow--prev');
  prevBtn.type = 'button';
  prevBtn.setAttribute('aria-label', 'Previous tape');
  prevBtn.innerHTML = ARROW_L;
  const nextBtn = h('button', 'sh-arrow sh-arrow--next');
  nextBtn.type = 'button';
  nextBtn.setAttribute('aria-label', 'Next tape');
  nextBtn.innerHTML = ARROW_R;

  const listEl = h('div', 'sh-list');
  listEl.hidden = true;
  const live = h('div', 'visually-hidden');
  live.setAttribute('aria-live', 'polite');

  root.append(stage, filtersWrap, meta, prevBtn, nextBtn, listEl, live);

  /* ---------- state ---------- */
  let filter: Filter = 'all';
  let list: Item[] = itemsFor(filter);
  const startId = featuredId();
  const st = { pos: Math.max(0, list.findIndex((i) => i.id === startId)) };
  let target = st.pos;
  let tween: gsap.core.Tween | null = null;
  let interactive = true;
  let mode: 'shelf' | 'list' = 'shelf';
  let dragging = false;
  let selK = Math.round(st.pos);
  let lastEmittedId: string | null = null;
  let pendingSource: Source = 'init';
  let filterToken = 0;
  let settleResolvers: Array<() => void> = [];

  // geometry (px)
  let vw = 0, vh = 0, W = 0, H = 0, D = 0, gap = 0, base = 0;

  const slots = new Map<number, Slot>();
  const pool: Slot[] = [];

  /* wobble spring */
  let wob = 0, wobV = 0, vel = 0, lastPos = st.pos, lastT = 0, running = false;

  /* ---------- geometry ---------- */
  function measure() {
    vw = root.clientWidth || window.innerWidth;
    vh = window.innerHeight;
    if (isMobile()) {
      D = 40;
      H = D * tapeGeom.spineRatio;
    } else {
      H = Math.min(vh * 0.48, 465);
      D = H / tapeGeom.spineRatio;
    }
    W = D * tapeGeom.coverToSpine;
    gap = D * tapeGeom.gap;
    base = Math.round(vh * 0.5 + H / 2 - 8);
    const s = root.style;
    s.setProperty('--W', W.toFixed(2) + 'px');
    s.setProperty('--H', H.toFixed(2) + 'px');
    s.setProperty('--D', D.toFixed(2) + 'px');
    s.setProperty('--base', base + 'px');
  }

  const slotWidth = (o: number) => {
    const th = (Math.PI / 2) * (1 - o);
    return W * Math.cos(th) + D * Math.sin(th) + gap;
  };
  const openness = (k: number, p: number) => smooth(Math.max(0, 1 - Math.abs(k - p)));

  /* ---------- slots ---------- */
  function makeSlot(): Slot {
    const el = h('div', 'sh-slot');
    const box = h('div', 'sh-box');
    box.setAttribute('role', 'button');
    const front = h('div', 'sh-face sh-face--front');
    const spine = h('div', 'sh-face sh-face--spine');
    const back = h('div', 'sh-face sh-face--back');
    const right = h('div', 'sh-face sh-face--right');
    const top = h('div', 'sh-face sh-face--top');
    const disc = h('span', 'sh-disc');
    disc.setAttribute('aria-hidden', 'true');
    disc.innerHTML = PLAY;
    box.append(front, spine, back, right, top, disc);
    const shadow = h('div', 'sh-shadow');
    el.append(shadow, box);
    return { el, box, front, spine, shadow, disc, k: 0, item: null, cover: false, jx: 0, jy: 0, jr: 0 };
  }

  function ariaLabel(i: Item) {
    return `${i.title} — ${i.kicker}, ${i.year}`;
  }

  function bind(s: Slot, k: number) {
    const item = list[mod(k, list.length)];
    s.k = k;
    gsap.killTweensOf(s.el);
    s.el.style.opacity = '';
    s.el.dataset.k = String(k);
    s.jx = hash01(item.id + ':' + k, 1);
    s.jy = hash01(item.id + ':' + k, 2) * 2;
    s.jr = (hash01(item.id + ':' + k, 3) - 0.5) * 0.6;
    if (s.item !== item) {
      s.item = item;
      s.cover = false;
      s.front.textContent = '';
      s.spine.textContent = '';
      s.spine.append(renderSpineFace(item));
      s.el.style.setProperty('--spine', item.spineHex);
      s.box.setAttribute('aria-label', ariaLabel(item));
    }
    s.cover = s.cover && s.front.childElementCount > 0;
    applyA11y(s);
  }

  function applyA11y(s: Slot) {
    const n = list.length;
    const d = s.k - selK;
    const canonical = d >= -Math.floor((n - 1) / 2) && d <= Math.floor(n / 2);
    s.box.tabIndex = s.k === selK ? 0 : -1;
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
    if (!W) return;
    const reduced = reducedMotion();
    const p = reduced ? Math.round(st.pos) : st.pos;
    const kref = Math.floor(p);
    const fr = p - kref;
    const margin = W / 2 + D * 2;

    // cumulative centres relative to slot kref
    const c = new Map<number, number>();
    c.set(kref, 0);
    const wOf = (k: number) => slotWidth(openness(k, p));
    let k = kref + 1;
    c.set(k, (wOf(kref) + wOf(k)) / 2);
    const P = fr * c.get(kref + 1)!;
    const half = vw / 2 + margin;
    let kmax = kref + 1;
    while (c.get(kmax)! - P < half) {
      c.set(kmax + 1, c.get(kmax)! + (wOf(kmax) + wOf(kmax + 1)) / 2);
      kmax++;
    }
    let kmin = kref;
    while (P - c.get(kmin)! < half) {
      c.set(kmin - 1, c.get(kmin)! - (wOf(kmin) + wOf(kmin - 1)) / 2);
      kmin--;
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
    for (k = kmin; k <= kmax; k++) {
      let s = slots.get(k);
      if (!s) {
        s = pool.pop() ?? makeSlot();
        bind(s, k);
        slots.set(k, s);
        stage.append(s.el);
      }
      const d = k - p;
      const ad = Math.abs(d);
      const o = openness(k, p);
      if (!s.cover && ad <= 3 && s.item) {
        s.front.append(renderCoverFace(s.item, { size: 'shelf', eager: ad <= 2 }));
        s.cover = true;
      }
      const x = vw / 2 + c.get(k)! - P;
      const th = 90 * (1 - o);
      const tz = -(W / 2) * (1 - o) - (D / 2) * o;
      const lean = reduced ? 0 : wobAmp * Math.min(ad, 1) * Math.exp(-ad / 2) * (1 - o);
      const rz = (reduced ? 0 : tapeGeom.selectedTiltDeg * o) + s.jr * (1 - o) + lean;
      const sc = reduced ? 1 : 1 + (tapeGeom.selectedScale - 1) * o;
      const lift = reduced ? 0 : tapeGeom.selectedLiftPx * o;
      s.el.style.transform = `translate3d(${x.toFixed(2)}px,${(base + s.jy * (1 - o)).toFixed(2)}px,0)`;
      s.box.style.transform = `translateY(${-lift.toFixed(2)}px) translateZ(${tz.toFixed(2)}px) rotateZ(${rz.toFixed(3)}deg) rotateY(${th.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
      s.el.style.setProperty('--o', o.toFixed(3));
      s.el.style.zIndex = String(Math.max(1, Math.round(1000 - ad * 20)));
      const sw = slotWidth(o);
      s.shadow.style.transform = `translateX(-50%) scaleX(${(sw / W).toFixed(3)})`;
      s.shadow.style.opacity = (0.75 + 0.25 * o).toFixed(2);
      s.disc.style.opacity = String(Math.pow(Math.max(0, o * 1.4 - 0.4), 2).toFixed(3));
    }

    if (newSel !== selK) {
      selK = newSel;
      onSelK();
    }
  }

  function onSelK() {
    const hadFocus = stage.contains(document.activeElement);
    for (const s of slots.values()) applyA11y(s);
    if (hadFocus) slots.get(selK)?.box.focus({ preventScroll: true });
    showMeta(mod(selK, list.length));
  }

  /* ---------- meta (title block) ---------- */
  let metaEls: HTMLElement[] = [];
  let metaIdx = -1;
  function showMeta(idx: number, instant = false) {
    if (idx === metaIdx && !instant) return;
    metaIdx = idx;
    const it = list[idx];
    const el = h('div', 'sh-meta__item');
    el.append(h('h2', 'sh-title', it.title));
    el.append(h('p', 'sh-sub t-kicker', `${TYPE_LABEL[it.type]} / ${it.subtitle}`));
    el.append(h('p', 'sh-year t-micro', it.year));
    const old = metaEls;
    metaEls = [el];
    mask.append(el);
    const reduced = reducedMotion();
    old.forEach((o) => {
      gsap.killTweensOf(o);
      if (instant) return o.remove();
      gsap.to(o, reduced ? { opacity: 0, duration: sec(motion.fadeMs), onComplete: () => o.remove() } : { yPercent: -115, duration: sec(motion.textRiseMs), ease: 'expo.out', onComplete: () => o.remove() });
    });
    if (instant) return;
    gsap.fromTo(el, reduced ? { opacity: 0 } : { yPercent: 115 }, reduced ? { opacity: 1, duration: sec(motion.fadeMs) } : { yPercent: 0, duration: sec(motion.textRiseMs), ease: 'expo.out' });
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
    if (!tween && !dragging && Math.abs(wob) < 0.002 && Math.abs(wobV) < 0.02 && Math.abs(vel) < 0.02) {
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
  function settle() {
    const idx = mod(Math.round(st.pos), list.length);
    const it = list[idx];
    if (it.id !== lastEmittedId) {
      lastEmittedId = it.id;
      live.textContent = `${it.title}, ${it.kicker}. ${idx + 1} of ${list.length}.`;
      bus.emit('shelf:select', { id: it.id, index: idx, source: pendingSource });
    }
    const rs = settleResolvers;
    settleResolvers = [];
    rs.forEach((r) => r());
  }

  function goTo(k: number, source: Source, instant = false): Promise<void> {
    pendingSource = source;
    target = k;
    tween?.kill();
    tween = null;
    return new Promise<void>((resolve) => {
      settleResolvers.push(resolve);
      if (instant) {
        st.pos = k;
        render();
        kick();
        settle();
        return;
      }
      if (reducedMotion()) {
        const targetEl = stage;
        gsap.killTweensOf(targetEl);
        gsap.to(targetEl, {
          opacity: 0,
          duration: sec(motion.fadeMs) / 2,
          onComplete: () => {
            st.pos = k;
            render();
            gsap.to(targetEl, { opacity: 1, duration: sec(motion.fadeMs) / 2, onComplete: settle });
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

  const step = (dir: number, source: Source) => {
    if (!canInput()) return;
    void goTo(Math.round(target) + dir, source);
  };
  const canInput = () => interactive && mode === 'shelf';
  const openSelected = (origin: 'shelf') => {
    if (!interactive || mode !== 'shelf') return;
    bus.emit('tape:open', { id: list[mod(selK, list.length)].id, origin });
  };

  /* ---------- cursor ---------- */
  let cursor: CursorState = 'default';
  function setCursor(state: CursorState) {
    if (!interactive || !finePointer() || state === cursor) return;
    cursor = state;
    bus.emit('cursor:state', { state });
  }

  /* ---------- inputs ---------- */
  const slotOf = (t: EventTarget | null) => {
    const e = (t as HTMLElement | null)?.closest?.('.sh-slot') as HTMLElement | null;
    return e ? slots.get(Number(e.dataset.k)) : undefined;
  };

  stage.addEventListener('pointermove', (e) => {
    if (!interactive || dragging) return;
    const s = slotOf(e.target);
    setCursor(!s ? 'default' : s.k === Math.round(target) ? 'open' : 'hover');
  });
  stage.addEventListener('pointerleave', () => !dragging && setCursor('default'));

  // drag / swipe
  let pid = -1, startX = 0, startPos = 0, moved = false, suppressClick = false;
  const samples: Array<{ t: number; x: number }> = [];
  stage.addEventListener('pointerdown', (e) => {
    if (!canInput() || (e.pointerType === 'mouse' && e.button !== 0)) return;
    pid = e.pointerId;
    startX = e.clientX;
    startPos = st.pos;
    moved = false;
    samples.length = 0;
    samples.push({ t: e.timeStamp, x: e.clientX });
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pid || !canInput()) return;
    const dx = e.clientX - startX;
    if (!moved) {
      if (Math.abs(dx) < 6) return;
      moved = true;
      dragging = true;
      tween?.kill();
      tween = null;
      try { stage.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      root.classList.add('is-dragging');
      kick();
    }
    samples.push({ t: e.timeStamp, x: e.clientX });
    if (samples.length > 6) samples.shift();
    st.pos = startPos - dx / (D + gap);
  });
  const endDrag = (e: PointerEvent) => {
    if (e.pointerId !== pid) return;
    pid = -1;
    if (!moved) return;
    dragging = false;
    root.classList.remove('is-dragging');
    suppressClick = true;
    setTimeout(() => (suppressClick = false), 0);
    const a = samples[0], b = samples[samples.length - 1];
    const v = b && a && b.t > a.t ? -((b.x - a.x) / (b.t - a.t)) * 1000 / (D + gap) : 0; // tapes/s
    const t = clamp(Math.round(st.pos + clamp(v, -6, 6) * 0.12), Math.round(startPos) - 4, Math.round(startPos) + 4);
    void goTo(t, 'drag');
  };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  stage.addEventListener('click', (e) => {
    if (suppressClick || !canInput()) return;
    const s = slotOf(e.target);
    if (!s) return;
    if (s.k === Math.round(target)) openSelected('shelf');
    else void goTo(s.k, 'click');
  });

  // wheel
  let wAcc = 0, wLastT = 0, wLockUntil = 0;
  root.addEventListener(
    'wheel',
    (e) => {
      if (!canInput()) return;
      if ((e.target as HTMLElement).closest('.sh-filters-wrap')) return;
      e.preventDefault();
      const now = performance.now();
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (now - wLastT > 220 || Math.sign(d) !== Math.sign(wAcc)) wAcc = 0;
      wLastT = now;
      if (now < wLockUntil) {
        wLockUntil = Math.max(wLockUntil, now + 120); // inertia keeps the lock alive
        return;
      }
      wAcc += d * (e.deltaMode === 1 ? 33 : 1);
      if (Math.abs(wAcc) >= 60) {
        step(wAcc > 0 ? 1 : -1, 'wheel');
        wAcc = 0;
        wLockUntil = now + 380;
      }
    },
    { passive: false },
  );

  // keys
  window.addEventListener('keydown', (e) => {
    if (!canInput() || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      step(e.key === 'ArrowRight' ? 1 : -1, 'key');
    } else if ((e.key === 'Enter' || e.key === ' ') && t?.classList.contains('sh-box')) {
      const s = slotOf(t);
      if (s && s.k === Math.round(target)) {
        e.preventDefault();
        openSelected('shelf');
      }
    }
  });

  prevBtn.addEventListener('click', () => step(-1, 'button'));
  nextBtn.addEventListener('click', () => step(1, 'button'));
  [prevBtn, nextBtn, filtersEl].forEach((el) => {
    el.addEventListener('pointerenter', () => setCursor('hover'));
    el.addEventListener('pointerleave', () => setCursor('default'));
  });

  /* ---------- filters ---------- */
  function syncTabs() {
    for (const [f, b] of tabs) b.setAttribute('aria-pressed', String(f === filter));
  }

  function setFilter(f: Filter, opts: { instant?: boolean; keepId?: string | null } = {}) {
    if (f === filter) return;
    const token = ++filterToken;
    const keep = opts.keepId !== undefined ? opts.keepId : list[mod(selK, list.length)]?.id;
    filter = f;
    syncTabs();
    bus.emit('shelf:filter', { filter: f });
    const apply = () => {
      if (token !== filterToken) return;
      tween?.kill();
      tween = null;
      list = itemsFor(f);
      const idx = Math.max(0, list.findIndex((i) => i.id === keep));
      st.pos = target = idx;
      selK = idx;
      metaIdx = -1;
      releaseAll();
      render();
      showMeta(idx, true);
      kick();
      pendingSource = 'api';
      lastEmittedId = null;
      settle();
      renderList();
      if (!opts.instant && !reducedMotion() && mode === 'shelf') {
        const order = [...slots.values()].sort((a, b) => Math.abs(a.k - idx) - Math.abs(b.k - idx));
        gsap.set(stage, { opacity: 1 });
        gsap.fromTo(order.map((s) => s.el), { opacity: 0 }, { opacity: 1, duration: 0.5, ease: 'power2.out', stagger: motion.staggerMs / 1000 / 2 });
      }
    };
    if (opts.instant || reducedMotion() || mode !== 'shelf') {
      gsap.killTweensOf(stage);
      stage.style.opacity = '';
      apply();
    } else {
      gsap.to(stage, { opacity: 0, duration: sec(motion.fadeMs), ease: 'power1.out', onComplete: apply });
    }
  }

  filtersEl.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
    if (!b || !interactive) return;
    if (b === listBtn) setMode(mode === 'list' ? 'shelf' : 'list');
    else setFilter(b.dataset.filter as Filter);
  });

  /* ---------- list view ---------- */
  function renderList() {
    listEl.textContent = '';
    const inner = h('div', 'sh-list__inner');
    for (const type of TYPE_ORDER) {
      const group = list.filter((i) => i.type === type);
      if (!group.length) continue;
      const sec_ = h('section', 'sh-group');
      const hd = h('h2', 'sh-group__title t-label', { project: 'Projects', vlog: 'Vlogs', experience: 'Experience', me: 'Me' }[type]);
      const ul = h('ul', 'sh-group__list');
      for (const it of group) {
        const li = h('li');
        const a = h('a', 'sh-li') as HTMLAnchorElement;
        a.href = it.route;
        a.append(h('span', 'sh-li__year t-micro', it.year), h('span', 'sh-li__title', it.title), h('span', 'sh-li__kicker t-kicker', it.kicker));
        const arrow = h('span', 'sh-li__arrow');
        arrow.setAttribute('aria-hidden', 'true');
        arrow.innerHTML = ARROW_R;
        a.append(arrow);
        a.addEventListener('click', (e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
          e.preventDefault();
          if (!interactive) return;
          bus.emit('tape:open', { id: it.id, origin: 'list' });
        });
        li.append(a);
        ul.append(li);
      }
      sec_.append(hd, ul);
      inner.append(sec_);
    }
    listEl.append(inner);
  }

  function setMode(m: 'shelf' | 'list') {
    if (m === mode) return;
    mode = m;
    listBtn.setAttribute('aria-pressed', String(m === 'list'));
    root.classList.toggle('is-list', m === 'list');
    if (m === 'list') {
      renderList();
      listEl.hidden = false;
      stage.setAttribute('aria-hidden', 'true');
      meta.setAttribute('aria-hidden', 'true');
      gsap.fromTo(listEl, { opacity: 0 }, { opacity: 1, duration: sec(motion.fadeMs) });
    } else {
      listEl.hidden = true;
      stage.removeAttribute('aria-hidden');
      meta.removeAttribute('aria-hidden');
      render();
      kick();
    }
    bus.emit('view:mode', { mode: m });
  }

  /* ---------- API ---------- */
  const api: ShelfAPI = {
    getSelectedFace: () => slots.get(Math.round(st.pos))?.front ?? null,
    getSelectedTape: () => slots.get(Math.round(st.pos))?.box ?? null,
    selectedId: () => list[mod(Math.round(st.pos), list.length)]?.id ?? null,
    async selectById(id, opts) {
      if (!byId(id)) return;
      if (mode === 'list') setMode('shelf');
      if (!list.some((i) => i.id === id)) setFilter('all', { instant: true, keepId: id });
      const i = list.findIndex((x) => x.id === id);
      const n = list.length;
      const cur = Math.round(target);
      let delta = mod(i - mod(cur, n), n);
      if (delta > n / 2) delta -= n;
      if (delta === 0 && Math.abs(st.pos - cur) < 1e-3) return;
      await goTo(cur + delta, 'api', !!opts?.instant);
    },
    setFilter: (f) => setFilter(f),
    setInteractive(on) {
      interactive = on;
      root.classList.toggle('is-inactive', !on);
      if (!on) {
        dragging = false;
        pid = -1;
        root.classList.remove('is-dragging');
        cursor = 'default';
      } else {
        cursor = 'default';
      }
    },
  };

  /* ---------- boot ---------- */
  syncTabs();
  measure();
  render();
  showMeta(mod(selK, list.length), true);
  renderList();
  pendingSource = 'init';
  settle();
  window.addEventListener('resize', () => {
    measure();
    render();
  });
  onReducedMotionChange(() => {
    st.pos = target = Math.round(st.pos);
    render();
  });
  document.fonts?.ready.then(() => render());
  kick();

  return api;
}
