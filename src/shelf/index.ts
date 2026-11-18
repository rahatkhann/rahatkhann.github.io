/**
 * The bookcase: one shelf level per category (order + start shelf from site.json).
 * The active shelf is full size and centered under a big shelf title row; the shelves above and
 * below stay partly visible, smaller and dimmed. Moving between shelves glides the bookcase
 * vertically with the same easing/timing as the horizontal shelf motion (a continuous float
 * `level`, tweened like the rows' `pos`). Each shelf remembers its selection and its Shelf/List mode.
 */
import { gsap } from 'gsap';
import { bus } from '../bus';
import { content, featuredId } from '../content';
import { motion, tapeGeom } from '../theme/tokens';
import { finePointer, isMobile, onReducedMotionChange, reducedMotion, sec } from '../motion';
import type { CursorState, Filter, Item, ShelfAPI, ShelfConfig } from '../types';
import { ARROW_R, createRow, TYPE_LABEL, type Mode, type Row } from './row';
import './shelf.css';

const ARROW_L = '<svg viewBox="0 0 28 10" width="28" height="10" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1"><path d="M27 5H1M5 1 1 5l4 4"/></svg>';
const NEIGHBOR_SCALE = 0.76;
const NEIGHBOR_OPACITY = 0.42;
const MODE_KEY = 'rk-shelf-modes';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const pad2 = (n: number) => String(n).padStart(2, '0');
function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function loadModes(): Record<string, Mode> {
  try {
    return JSON.parse(localStorage.getItem(MODE_KEY) ?? '{}');
  } catch {
    return {};
  }
}
function saveModes(m: Record<string, Mode>) {
  try {
    localStorage.setItem(MODE_KEY, JSON.stringify(m));
  } catch {
    /* private mode etc. — the choice just isn't remembered across visits */
  }
}

export function initShelf(root: HTMLElement): ShelfAPI {
  root.classList.add('sh-root');
  root.textContent = '';
  const { site, items } = content;
  const shelves: ShelfConfig[] = site.shelves.filter((s) => items.some((i) => i.type === s.type));
  const shelfItems = shelves.map((s) => items.filter((i) => i.type === s.type));
  const header = document.getElementById('frame-header');
  const footer = document.getElementById('frame-footer');

  /* ---------- title row ---------- */
  const head = h('div', 'bc-head');
  const headLeft = h('div', 'bc-head__left');
  const nameMask = h('div', 'bc-name-mask');
  const descMask = h('div', 'bc-desc-mask');
  headLeft.append(nameMask, descMask);
  const headRight = h('div', 'bc-head__right');
  const tabsEl = h('div', 'bc-tabs');
  tabsEl.setAttribute('role', 'group');
  tabsEl.setAttribute('aria-label', 'Shelves');
  const tabs = shelves.map((s, i) => {
    const b = h('button', 'bc-tab t-label', s.label);
    b.type = 'button';
    b.dataset.i = String(i);
    tabsEl.append(b);
    return b;
  });
  const modesEl = h('div', 'bc-tabs bc-modes');
  modesEl.setAttribute('role', 'group');
  modesEl.setAttribute('aria-label', 'View');
  const modeBtns: Record<Mode, HTMLButtonElement> = {
    shelf: h('button', 'bc-tab t-label', 'Shelf'),
    list: h('button', 'bc-tab t-label', 'List'),
  };
  for (const m of ['shelf', 'list'] as Mode[]) {
    modeBtns[m].type = 'button';
    modeBtns[m].dataset.mode = m;
    modesEl.append(modeBtns[m]);
  }
  headRight.append(tabsEl, modesEl);
  head.append(headLeft, headRight);

  /* ---------- bookcase ---------- */
  const caseEl = h('div', 'bc-case');
  const modes = loadModes();
  const featured = featuredId();
  const rows: Row[] = shelves.map((s, i) => {
    const list = shelfItems[i];
    const start = Math.max(0, list.findIndex((it) => it.id === featured));
    const r = createRow(s, list, start);
    r.mode = modes[s.type] === 'list' ? 'list' : 'shelf';
    caseEl.append(r.el);
    return r;
  });

  const prevBtn = h('button', 'sh-arrow sh-arrow--prev');
  prevBtn.type = 'button';
  prevBtn.setAttribute('aria-label', 'Previous item');
  prevBtn.innerHTML = ARROW_L;
  const nextBtn = h('button', 'sh-arrow sh-arrow--next');
  nextBtn.type = 'button';
  nextBtn.setAttribute('aria-label', 'Next item');
  nextBtn.innerHTML = ARROW_R;

  const live = h('div', 'visually-hidden');
  live.setAttribute('aria-live', 'polite');

  /* ---------- global index ("List all", from the footer) ---------- */
  const index = h('div', 'bc-index');
  index.hidden = true;
  index.setAttribute('role', 'dialog');
  index.setAttribute('aria-modal', 'true');
  index.setAttribute('aria-labelledby', 'bc-index-title');
  {
    const inner = h('div', 'bc-index__inner');
    const top = h('div', 'bc-index__top');
    const title = h('h2', 'bc-index__title', 'Everything on the shelves');
    title.id = 'bc-index-title';
    const close = h('button', 'btn-outline bc-index__close', 'Close');
    close.type = 'button';
    close.addEventListener('click', () => closeIndex());
    top.append(title, close);
    inner.append(top);
    shelves.forEach((s, si) => {
      const sec_ = h('section', 'bc-index__group');
      sec_.append(h('h3', 'bc-index__shelf t-label', `${s.label} · ${pad2(shelfItems[si].length)}`));
      const ul = h('ul', 'bc-index__list');
      for (const it of shelfItems[si]) {
        const li = h('li');
        const a = h('a', 'bc-index__link') as HTMLAnchorElement;
        a.href = it.route;
        a.append(h('span', 'bc-index__name', it.title), h('span', 'bc-index__sub t-kicker', `${TYPE_LABEL[it.type]} / ${it.subtitle}`), h('span', 'bc-index__year t-micro', it.year));
        a.addEventListener('click', (e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
          e.preventDefault();
          closeIndex(false);
          bus.emit('tape:open', { id: it.id, origin: 'list' });
        });
        li.append(a);
        ul.append(li);
      }
      sec_.append(ul);
      inner.append(sec_);
    });
    index.append(inner);
  }

  root.append(caseEl, head, prevBtn, nextBtn, live);
  document.body.append(index); // above the header: it is a full-page dialog

  /* ---------- state ---------- */
  const lv = { level: Math.max(0, shelves.findIndex((s) => s.type === site.startShelf)) };
  let activeIdx = lv.level;
  let levelTween: gsap.core.Tween | null = null;
  let interactive = true;
  const active = () => rows[activeIdx];

  /* layout (px) */
  let vw = 0, vh = 0, mobile = false, base = 0, titleTop = 0, captionBottom = 0, Hmax = 0;
  let yAbove = 0, yBelow = 0;
  let lastKey = '';

  function measure(force = false) {
    vw = root.clientWidth || window.innerWidth;
    vh = window.innerHeight;
    mobile = isMobile();
    const hb = header?.getBoundingClientRect().bottom ?? 120;
    const ft = footer?.getBoundingClientRect().top ?? vh - 48;
    const headH = head.offsetHeight;
    const key = [vw, vh, Math.round(hb), Math.round(ft), headH, mobile, reducedMotion()].join('|');
    if (!force && key === lastKey) return; // nothing moved: keep the slots (no rebuild, no image reloads)
    lastKey = key;
    const capH = mobile ? 74 : 80; // title + subtitle + year under the selected item
    const lift = tapeGeom.selectedLiftPx;
    const sc = tapeGeom.selectedScale;
    const g1 = mobile ? 16 : 26; // header → title row
    const g2 = mobile ? 14 : 20; // title row → item tops
    const g3 = mobile ? 10 : 14; // caption → footer
    const capGap = mobile ? 16 : 20;
    const peek = mobile ? 40 : 56; // room kept for the neighbouring shelves
    const fixed = g1 + headH + g2 + lift + capGap + capH + g3;
    const avail = ft - hb - fixed - peek;
    Hmax = clamp(avail / sc, mobile ? 190 : 230, mobile ? 260 : 465);
    const block = headH + g2 + lift + Hmax * sc + capGap + capH;
    const free = ft - g3 - hb - block;
    titleTop = hb + Math.max(g1, g1 + (free - g1) * 0.42);
    base = titleTop + headH + g2 + lift + Hmax * sc;
    const capTop = base + capGap;
    captionBottom = capTop + capH;
    yAbove = titleTop - (mobile ? 8 : 12); // shelf line of the shelf above
    yBelow = captionBottom + (mobile ? 14 : 18) + Hmax * NEIGHBOR_SCALE; // shelf line of the shelf below

    root.style.setProperty('--title-top', titleTop.toFixed(1) + 'px');
    root.style.setProperty('--cap-top', capTop.toFixed(1) + 'px');
    root.style.setProperty('--fade-top-0', Math.max(0, hb - 24).toFixed(1) + 'px');
    root.style.setProperty('--fade-top-1', (titleTop + 4).toFixed(1) + 'px');
    root.style.setProperty('--fade-bot-0', (ft - (mobile ? 64 : 44)).toFixed(1) + 'px');
    root.style.setProperty('--fade-bot-1', (ft - 2).toFixed(1) + 'px');
    const listTop = titleTop + headH + g2;
    for (const r of rows) r.layout({ vw, Hmax, base, listTop, listBottom: ft - g3, mobile });
    placeRows();
  }

  /** Vertical placement of every shelf from the continuous `level`. */
  function placeRows() {
    rows.forEach((r, i) => {
      const d = i - lv.level;
      const ad = Math.abs(d);
      let y: number;
      if (d <= 0) y = d >= -1 ? lerp(base, yAbove, -d) : yAbove - (-d - 1) * (base - yAbove);
      else y = d <= 1 ? lerp(base, yBelow, d) : yBelow + (d - 1) * (yBelow - base);
      const s = lerp(1, NEIGHBOR_SCALE, Math.min(1, ad));
      const o = ad <= 1 ? lerp(1, NEIGHBOR_OPACITY, ad) : Math.max(0, NEIGHBOR_OPACITY * (2 - ad));
      r.el.style.transform = `translate3d(0, ${(y - base).toFixed(2)}px, 0) scale(${s.toFixed(4)})`;
      r.el.style.opacity = o.toFixed(3);
      r.el.style.visibility = o < 0.01 ? 'hidden' : '';
      r.el.style.zIndex = String(10 - Math.round(ad * 2));
      r.el.classList.toggle('is-dim', ad > 0.5);
    });
  }

  /* ---------- title row content ---------- */
  let nameEls: HTMLElement[] = [];
  function showTitle(i: number, dir: number, instant: boolean) {
    const s = shelves[i];
    const name = h('div', 'bc-name-item');
    const hd = h('h2', 'bc-name', s.label);
    hd.append(h('span', 'bc-count', pad2(shelfItems[i].length)));
    name.append(hd);
    const desc = h('p', 'bc-desc', s.description);
    const old = nameEls;
    nameEls = [name, desc];
    nameMask.append(name);
    descMask.append(desc);
    const reduced = reducedMotion();
    old.forEach((o) => {
      gsap.killTweensOf(o);
      if (instant) return o.remove();
      gsap.to(o, reduced ? { opacity: 0, duration: sec(motion.fadeMs), onComplete: () => o.remove() } : { yPercent: -110 * dir, duration: sec(motion.shelfMs), ease: motion.gsapOutExpo, onComplete: () => o.remove() });
    });
    if (instant) return;
    for (const e of nameEls)
      gsap.fromTo(e, reduced ? { opacity: 0 } : { yPercent: 110 * dir }, reduced ? { opacity: 1, duration: sec(motion.fadeMs) } : { yPercent: 0, duration: sec(motion.shelfMs), ease: motion.gsapOutExpo });
  }

  function syncTabs() {
    tabs.forEach((b, i) => b.setAttribute('aria-pressed', String(i === activeIdx)));
    // keep the active tab visible in the (mobile) scrolling tab row
    const row = headRight;
    const t = tabs[activeIdx];
    if (row.scrollWidth > row.clientWidth && t) {
      const l = t.offsetLeft - row.offsetLeft;
      const r = l + t.offsetWidth;
      const pad = 16;
      let to = row.scrollLeft;
      if (l - pad < row.scrollLeft) to = l - pad;
      else if (r + pad > row.scrollLeft + row.clientWidth) to = r + pad - row.clientWidth;
      if (to !== row.scrollLeft) row.scrollTo({ left: Math.max(0, to), behavior: reducedMotion() ? 'auto' : 'smooth' });
    }
    const m = active().mode;
    modeBtns.shelf.setAttribute('aria-pressed', String(m === 'shelf'));
    modeBtns.list.setAttribute('aria-pressed', String(m === 'list'));
    root.classList.toggle('is-list', m === 'list');
  }

  function announce() {
    const r = active();
    const n = r.items.length;
    live.textContent = `${r.cfg.label} shelf, ${n} item${n === 1 ? '' : 's'}, ${r.mode} view.`;
  }

  /* ---------- moving between shelves ---------- */
  let settleLevel: Array<() => void> = [];
  function activate(i: number, opts: { instant?: boolean } = {}): Promise<void> {
    i = clamp(i, 0, rows.length - 1);
    return new Promise<void>((resolve) => {
      if (i === activeIdx && Math.abs(lv.level - i) < 1e-3) return resolve();
      const dir = i > activeIdx ? 1 : -1;
      const prev = active();
      activeIdx = i;
      prev.setActive(false, !!opts.instant);
      const next = active();
      next.setActive(true, !!opts.instant);
      syncTabs();
      showTitle(i, dir, !!opts.instant);
      announce();
      setCursor('default');
      levelTween?.kill();
      settleLevel.push(resolve);
      const done = () => {
        levelTween = null;
        lv.level = i;
        placeRows();
        const rs = settleLevel;
        settleLevel = [];
        rs.forEach((r) => r());
      };
      if (opts.instant) return done();
      if (reducedMotion()) {
        gsap.to(caseEl, {
          opacity: 0,
          duration: sec(motion.fadeMs) / 2,
          onComplete: () => {
            done();
            gsap.to(caseEl, { opacity: 1, duration: sec(motion.fadeMs) / 2 });
          },
        });
        return;
      }
      levelTween = gsap.to(lv, { level: i, duration: sec(motion.shelfMs), ease: motion.gsapOutExpo, onUpdate: placeRows, onComplete: done });
    });
  }
  const shelfStep = (dir: number) => {
    if (!interactive) return;
    const next = activeIdx + dir;
    if (next < 0 || next >= rows.length) return;
    void activate(next);
  };

  function setMode(m: Mode, instant = false) {
    const r = active();
    if (r.mode === m) return;
    r.setMode(m, instant);
    modes[r.cfg.type] = m;
    saveModes(modes);
    syncTabs();
    announce();
    bus.emit('view:mode', { mode: m });
    if (m === 'list') requestAnimationFrame(() => r.focusSelected());
  }

  /* ---------- cursor ---------- */
  let cursor: CursorState = 'default';
  function setCursor(state: CursorState) {
    if (!interactive || !finePointer() || state === cursor) return;
    cursor = state;
    bus.emit('cursor:state', { state });
  }
  [prevBtn, nextBtn, head].forEach((e) => {
    e.addEventListener('pointerenter', () => setCursor('hover'));
    e.addEventListener('pointerleave', () => setCursor('default'));
  });

  /* ---------- inputs ---------- */
  tabsEl.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-i]');
    if (b && interactive) void activate(Number(b.dataset.i));
  });
  modesEl.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-mode]');
    if (b && interactive) setMode(b.dataset.mode as Mode);
  });
  prevBtn.addEventListener('click', () => active().step(-1, 'button'));
  nextBtn.addEventListener('click', () => active().step(1, 'button'));

  // clicking a dimmed shelf brings it forward
  caseEl.addEventListener('click', (e) => {
    if (!interactive || dragAxis) return;
    const rowEl = (e.target as HTMLElement).closest<HTMLElement>('.bc-row');
    const i = rows.findIndex((r) => r.el === rowEl);
    if (i >= 0 && i !== activeIdx) void activate(i);
  });
  caseEl.addEventListener('pointermove', (e) => {
    if (!interactive || dragAxis) return;
    const rowEl = (e.target as HTMLElement).closest<HTMLElement>('.bc-row');
    if (rowEl && rowEl !== active().el) setCursor('hover');
  });

  // wheel: vertical → shelves; horizontal or shift+wheel → items
  let wAcc = 0, wAxis: 'x' | 'y' | null = null, wLastT = 0, wLockUntil = 0;
  root.addEventListener(
    'wheel',
    (e) => {
      if (!interactive || !index.hidden) return;
      const t = e.target as HTMLElement;
      if (t.closest('.bc-head')) return;
      const list = t.closest<HTMLElement>('.bl');
      const horizontal = e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY);
      const raw = horizontal ? (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) : e.deltaY;
      // let an overflowing list scroll natively until it hits its end
      if (list && !horizontal && list.scrollHeight > list.clientHeight + 1) {
        const atTop = list.scrollTop <= 0 && raw < 0;
        const atEnd = list.scrollTop + list.clientHeight >= list.scrollHeight - 1 && raw > 0;
        if (!atTop && !atEnd) return;
      }
      e.preventDefault();
      const now = performance.now();
      const axis = horizontal ? 'x' : 'y';
      if (now - wLastT > 220 || axis !== wAxis || Math.sign(raw) !== Math.sign(wAcc)) wAcc = 0;
      wAxis = axis;
      wLastT = now;
      if (now < wLockUntil) {
        wLockUntil = Math.max(wLockUntil, now + 120); // trackpad inertia keeps the lock alive
        return;
      }
      wAcc += raw * (e.deltaMode === 1 ? 33 : 1);
      if (Math.abs(wAcc) >= 60) {
        const dir = wAcc > 0 ? 1 : -1;
        if (axis === 'x') {
          active().step(dir, 'wheel');
          wLockUntil = now + 380;
        } else {
          shelfStep(dir);
          wLockUntil = now + motion.shelfMs * 0.8;
        }
        wAcc = 0;
      }
    },
    { passive: false },
  );

  // pointer: axis-locked drag. Horizontal → items, vertical → shelves.
  let pid = -1, sx = 0, sy = 0, dragAxis: 'x' | 'y' | null = null, startLevel = 0;
  const samples: Array<{ t: number; x: number; y: number }> = [];
  caseEl.addEventListener('pointerdown', (e) => {
    if (!interactive || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if ((e.target as HTMLElement).closest('.bl')) return; // lists scroll natively
    pid = e.pointerId;
    sx = e.clientX;
    sy = e.clientY;
    dragAxis = null;
    samples.length = 0;
    samples.push({ t: e.timeStamp, x: e.clientX, y: e.clientY });
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pid || !interactive) return;
    const dx = e.clientX - sx;
    const dy = e.clientY - sy;
    if (!dragAxis) {
      if (Math.hypot(dx, dy) < 8) return;
      // a clear axis lock: horizontal only if the gesture is mostly horizontal, and vice versa
      if (Math.abs(dx) > Math.abs(dy) * 1.2 && active().mode === 'shelf') dragAxis = 'x';
      else if (Math.abs(dy) > Math.abs(dx) * 1.2) dragAxis = 'y';
      else return;
      try { caseEl.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      if (dragAxis === 'x') active().dragStart();
      else {
        levelTween?.kill();
        levelTween = null;
        startLevel = lv.level;
      }
      root.classList.add('is-dragging');
    }
    samples.push({ t: e.timeStamp, x: e.clientX, y: e.clientY });
    if (samples.length > 6) samples.shift();
    if (dragAxis === 'x') active().dragMove(dx);
    else {
      const pitch = Math.max(120, base - yAbove);
      lv.level = clamp(startLevel - dy / pitch, -0.25, rows.length - 0.75);
      placeRows();
    }
  });
  const endDrag = (e: PointerEvent) => {
    if (e.pointerId !== pid) return;
    pid = -1;
    const axis = dragAxis;
    root.classList.remove('is-dragging');
    if (!axis) return;
    const a = samples[0], b = samples[samples.length - 1];
    const dt = b && a && b.t > a.t ? (b.t - a.t) / 1000 : 0;
    if (axis === 'x') active().dragEnd(dt ? (b.x - a.x) / dt : 0);
    else {
      const vy = dt ? (b.y - a.y) / dt : 0;
      const dy = e.clientY - sy;
      let dir = 0;
      if (Math.abs(dy) > 48 || Math.abs(vy) > 500) dir = dy < 0 ? 1 : -1;
      const target = clamp(Math.round(startLevel) + dir, 0, rows.length - 1);
      if (target !== activeIdx) void activate(target);
      else levelTween = gsap.to(lv, { level: target, duration: sec(motion.shelfMs), ease: motion.gsapOutExpo, onUpdate: placeRows });
    }
    setTimeout(() => (dragAxis = null), 0);
  };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  // keys
  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!index.hidden) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeIndex();
      }
      return;
    }
    if (!interactive) return;
    const t = e.target as HTMLElement | null;
    if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
    if (t?.closest('.bc-head') && (e.key === 'Enter' || e.key === ' ')) return; // buttons handle themselves
    const r = active();
    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowLeft':
        if (r.mode !== 'shelf') return;
        e.preventDefault();
        r.step(e.key === 'ArrowRight' ? 1 : -1, 'key');
        break;
      case 'ArrowDown':
      case 'ArrowUp': {
        e.preventDefault();
        const dir = e.key === 'ArrowDown' ? 1 : -1;
        if (r.mode === 'list') r.listMove(dir);
        else shelfStep(dir);
        break;
      }
      case 'PageDown':
      case 'PageUp':
        e.preventDefault();
        shelfStep(e.key === 'PageDown' ? 1 : -1);
        break;
      case 'Enter':
      case ' ':
        if (r.mode === 'shelf' && t?.classList.contains('sh-box') && t.getAttribute('aria-current') === 'true') {
          e.preventDefault();
          bus.emit('tape:open', { id: r.selectedItem().id, origin: 'shelf' });
        }
        break;
    }
  });

  /* ---------- index overlay ---------- */
  let indexReturn: HTMLElement | null = null;
  function openIndex() {
    indexReturn = document.activeElement as HTMLElement | null;
    index.hidden = false;
    caseEl.inert = head.inert = true;
    gsap.fromTo(index, { opacity: 0 }, { opacity: 1, duration: sec(motion.fadeMs) });
    index.querySelector<HTMLElement>('.bc-index__close')?.focus();
  }
  function closeIndex(restoreFocus = true) {
    if (index.hidden) return;
    index.hidden = true;
    caseEl.inert = head.inert = false;
    if (restoreFocus) indexReturn?.focus?.();
  }
  bus.on('index:open', () => {
    if (interactive) openIndex();
  });

  /* ---------- API ---------- */
  const rowOf = (id: string) => rows.findIndex((r) => r.items.some((i) => i.id === id));
  const api: ShelfAPI = {
    getSelectedFace: () => active().face(),
    getSelectedTape: () => active().tape(),
    selectedId: () => active().selectedItem()?.id ?? null,
    selectedTilt: () => active().tilt(),
    focusSelected: () => active().focusSelected(),
    async selectById(id, opts) {
      const ri = rowOf(id);
      if (ri < 0) return;
      const instant = !!opts?.instant;
      if (ri !== activeIdx) await activate(ri, { instant });
      const r = rows[ri];
      const idx = r.items.findIndex((i) => i.id === id);
      if (r.selectedIndex() !== idx) await r.select(idx, { instant });
    },
    setFilter(f: Filter) {
      if (f === 'all') return;
      const i = shelves.findIndex((s) => s.type === f);
      if (i >= 0) void activate(i);
    },
    setInteractive(on) {
      interactive = on;
      root.classList.toggle('is-inactive', !on);
      for (const r of rows) r.setInteractive(on);
      cursor = 'default';
      if (!on) {
        pid = -1;
        dragAxis = null;
        root.classList.remove('is-dragging');
      }
    },
  };

  /* ---------- boot ---------- */
  rows.forEach((r, i) => r.setActive(i === activeIdx, true));
  syncTabs();
  showTitle(activeIdx, 1, true);
  measure();
  announce();
  window.addEventListener('resize', () => measure());
  // the header is compact while a detail page is open; re-measure once it has grown back
  bus.on('detail:closed', () => setTimeout(() => measure(), motion.shelfMs + 60));
  onReducedMotionChange(() => measure(true));
  document.fonts?.ready.then(() => measure()); // title row + header heights depend on the fonts

  return api;
}

export type { Item };
