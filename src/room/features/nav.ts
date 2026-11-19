/**
 * Room feature: navigation. Owner: welcome + navigation workstream.
 *  - the shelves on the bookcase (whole row = hit area; a book = that shelf with the book selected)
 *  - the room ⇄ shelf zoom the router drives through RoomAPI (camera maps the bookcase row onto the
 *    shelf view's row in ~700ms expo.out, crossfading so the items land where the shelf view has them)
 *  - book wiggle on row hover (CSS, see nav.css) and the occasional book that slides out (ambient)
 *  - the Room guide panel (every registered object as a plain button)
 */
import gsap from 'gsap';
import { bus, type View } from '../../bus';
import { reducedMotion } from '../../motion';
import { motion } from '../../theme/tokens';
import type { ItemType } from '../../types';
import type { RoomCtx, ZoomImpl } from '../ctx';
import { baseRect } from '../camera';
import { listDecor, listObjects, runObject } from '../objects';
import './nav.css';

const DUR = motion.zoomMs / 1000;

export function init(ctx: RoomCtx): ZoomImpl {
  const { svg, root } = ctx;
  for (const s of ctx.content.site.shelves) {
    const el = ctx.register({
      id: `shelf-${s.type}`,
      aria: `${s.label} shelf: open it`,
      act: ({ target }) => {
        const book = target?.closest<SVGElement>('[data-book]')?.dataset.book;
        bus.emit('nav:go', { to: 'shelf', type: s.type as ItemType, select: book });
      },
    });
    // stagger the wiggle along the row
    el?.querySelectorAll<SVGElement>('.i [data-book]').forEach((b, i) => {
      el.querySelectorAll<SVGElement>(`[data-book="${b.dataset.book}"]`).forEach((x) => x.style.setProperty('--wi', String(i)));
    });
  }

  /* ---------- zoom ---------- */
  /** Where the shelf's real items sit in the room (untransformed rect), or null. */
  const roomItems = (type: ItemType) => {
    const g = svg.querySelector(`[data-obj="shelf-${type}"] .i .books`);
    return g ? baseRect(g) : null;
  };
  /** Where that shelf's items sit in the shelf view (screen rect): in-viewport boxes of its active row. */
  const shelfItems = (shelfEl: HTMLElement): DOMRect => {
    const row = shelfEl.querySelector<HTMLElement>('.bc-row.is-active') ?? shelfEl;
    const vw = window.innerWidth;
    let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
    row.querySelectorAll<HTMLElement>('.sh-box, .bl-thumb').forEach((e) => {
      const q = e.getBoundingClientRect();
      if (!q.width || q.right < 0 || q.left > vw) return;
      l = Math.min(l, q.left);
      r = Math.max(r, q.right);
      t = Math.min(t, q.top);
      b = Math.max(b, q.bottom);
    });
    if (l === Infinity) {
      const q = row.getBoundingClientRect();
      return new DOMRect(vw * 0.3, q.top, vw * 0.4, Math.max(120, q.height * 0.5));
    }
    return new DOMRect(l, t, r - l, b - t);
  };
  /** The camera pose that lands the room's item strip on the shelf view's strip (scaled by height, feet aligned). */
  const pose = (from: DOMRect, to: DOMRect) => {
    const k = Math.max(1, Math.min(14, to.height / from.height));
    const w = from.width * k, h = from.height * k;
    return new DOMRect(to.left + to.width / 2 - w / 2, to.bottom - h, w, h);
  };

  const zoomIn = async (type: ItemType, shelfEl: HTMLElement) => {
    const from = roomItems(type);
    const reduced = reducedMotion();
    gsap.killTweensOf([root, shelfEl]);
    gsap.set(root, { opacity: 1 });
    if (!from || reduced) {
      gsap.set(shelfEl, { opacity: 0 });
      await Promise.all([gsap.to(root, { opacity: 0, duration: 0.25 }), gsap.to(shelfEl, { opacity: 1, duration: 0.25 })]);
      return;
    }
    const to = pose(from, shelfItems(shelfEl));
    const move = ctx.camera.map(from, to, { duration: DUR });
    // crossfade in the last 40% of the move: on the in-out curve the rows are aligned by then, so the
    // swap from the room's books to the shelf's books never shows a jump
    gsap.to(shelfEl, { opacity: 1, duration: DUR * 0.4, delay: DUR * 0.56, ease: 'power1.inOut' });
    gsap.to(root, { opacity: 0, duration: DUR * 0.36, delay: DUR * 0.64, ease: 'power1.inOut' });
    await move;
    await ctx.camera.reset({ duration: 0 }); // the room is invisible now; park the camera
  };

  const zoomOut = async (type: ItemType, shelfEl: HTMLElement) => {
    const from = roomItems(type);
    const reduced = reducedMotion();
    gsap.killTweensOf([root, shelfEl]);
    root.classList.remove('is-offstage');
    if (!from || reduced) {
      gsap.set(root, { opacity: 0 });
      await Promise.all([gsap.to(root, { opacity: 1, duration: 0.25 }), gsap.to(shelfEl, { opacity: 0, duration: 0.25 })]);
      return;
    }
    const to = pose(from, shelfItems(shelfEl));
    gsap.set(root, { opacity: 0 });
    await ctx.camera.map(from, to, { duration: 0 }); // start zoomed onto the shelf's row
    gsap.to(shelfEl, { opacity: 0, duration: 0.3, delay: 0.05, ease: 'power1.inOut' });
    gsap.to(root, { opacity: 1, duration: 0.3, delay: 0.08, ease: 'power1.inOut' });
    await ctx.camera.reset({ duration: DUR });
  };

  /* ---------- an occasional book slides out (ambient) ---------- */
  let next = performance.now() + 12000 + Math.random() * 8000;
  ctx.ambient.every(2000, () => {
    if (reducedMotion() || performance.now() < next || ctx.camera.zoomed) return;
    next = performance.now() + 20000 + Math.random() * 10000;
    const books = [...svg.querySelectorAll<SVGElement>('[data-obj^="shelf-"] .i [data-book]')];
    if (!books.length) return;
    const id = books[Math.floor(Math.random() * books.length)].dataset.book;
    const pair = [...svg.querySelectorAll<SVGElement>(`[data-book="${id}"]`)];
    const kf: Keyframe[] = [{ translate: '0 0', scale: '1' }, { translate: '0 7px', scale: '1.05', offset: 0.35 }, { translate: '0 7px', scale: '1.05', offset: 0.7 }, { translate: '0 0', scale: '1' }];
    pair.forEach((p) => p.animate(kf, { duration: 2600, easing: 'ease-in-out' }));
  });

  /* ---------- Room guide ---------- */
  let view: View = 'room';
  bus.on('nav:state', (s) => (view = s.view));
  bus.on('guide:open', () => {
    ctx.panel({
      id: 'guide',
      title: 'Room guide',
      className: 'pn-guide',
      width: 380,
      render: (body, close) => {
        const intro = document.createElement('p');
        intro.className = 'guide-intro';
        intro.textContent = 'Everything in my room you can use, as a plain list.';
        const ul = document.createElement('ul');
        ul.className = 'guide-list';
        for (const o of listObjects()) {
          const li = document.createElement('li');
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'guide-btn';
          const name = document.createElement('span');
          name.className = 'guide-btn__name';
          name.textContent = o.label;
          b.append(name);
          if (o.note) {
            const note = document.createElement('span');
            note.className = 'guide-btn__note';
            note.textContent = o.note;
            b.append(note);
          }
          b.setAttribute('aria-label', o.note ? `${o.aria}. ${o.note}` : o.aria);
          b.addEventListener('click', () => {
            close();
            const go = () => runObject(o.id, 'guide');
            if (view === 'room') go();
            else {
              bus.emit('nav:go', { to: 'room' });
              window.setTimeout(go, 900);
            }
          });
          li.append(b);
          ul.append(li);
        }
        const scroll = document.createElement('div');
        scroll.className = 'guide-scroll';
        scroll.append(ul);
        body.append(intro, scroll);
        // decor: in the room, nothing to click, but still worth a line
        const decor = listDecor();
        if (decor.length) {
          const h = document.createElement('p');
          h.className = 'guide-sub t-micro';
          h.textContent = 'Also in the room';
          const dl = document.createElement('ul');
          dl.className = 'guide-list guide-list--decor';
          for (const d of decor) {
            const li = document.createElement('li');
            li.className = 'guide-decor';
            const name = document.createElement('span');
            name.className = 'guide-btn__name';
            name.textContent = d.label;
            const note = document.createElement('span');
            note.className = 'guide-btn__note';
            note.textContent = d.note;
            li.append(name, note);
            dl.append(li);
          }
          scroll.append(h, dl);
        }
      },
    });
  });

  return { zoomIn, zoomOut };
}
