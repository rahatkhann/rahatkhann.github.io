import type { Item } from '../types';
import { photo, spec, year, shortTitle } from './photos';
import { esc, icon } from './render';

export type Section = 'all' | 'about' | 'project' | 'experience' | 'blog';
export const labels = { all: 'Everything', about: 'About Me', project: 'Projects', experience: 'Experience', blog: 'Blogs' };
export const paths = { all: '/', about: '/', project: '/projects/', experience: '/experience/', blog: '/blogs/' };
export const listPath = (key: Section) => key === 'blog' ? paths.blog : key === 'about' ? '/?view=list&section=about' : paths[key] + '?view=list';

// Use a small, pre-softened copy behind the sharp face. Only their blend
// changes during the transition, never a full-resolution blur radius.
function soften(plate: HTMLElement) {
  const img = plate.querySelector('img')!;
  if (img.getAttribute('src') === '/blank.svg') return;
  const back = document.createElement('canvas');
  back.width = 140;
  back.height = 168;
  const ctx = back.getContext('2d')!;
  const paint = () => {
    if (!plate.isConnected) return;
    const scale = Math.max(back.width / img.naturalWidth, back.height / img.naturalHeight);
    const w = img.naturalWidth * scale, h = img.naturalHeight * scale;
    ctx.filter = 'blur(1.35px)';
    ctx.drawImage(img, (back.width - w) / 2, (back.height - h) / 2, w, h);
    plate.prepend(back);
  };
  if (img.complete && img.naturalWidth) paint();
  else img.onload = paint;
}

export function mountList(root: HTMLElement, section: Section, group: Item[], start: number, select: (index: number) => void) {
  const title = labels[section];
  root.innerHTML = `
    <div class="index-bar">
      <h1>${title}<sup>${group.length}</sup></h1>
    </div>
    <div class="entries">
      <a class="stack" data-nav>
        ${group.map(item => `<span class="plate"><img src="${photo(item)}" alt="" draggable="false"></span>`).join('')}
        <span class="open-label">Open ${icon('arrow')}</span>
      </a>
      <div class="rows">${group.map(item => `<a data-nav class="row" href="${item.route}"
        aria-label="${esc(item.id === 'about' ? shortTitle(item) + ', ' + spec(item) : (item.type === 'blog' ? item.kicker + ', ' : '') + item.title + ', ' + item.year)}">
        <span class="row-name">${item.type === 'blog' ? `<small>${esc(item.kicker)}</small>` : ''}${esc(shortTitle(item))}</span>
        <span class="row-meta"><span>${esc(spec(item))}</span>${item.id === 'about' ? '' : `<time>${esc(year(item))}</time>`}</span>
      </a>`).join('')}</div>
    </div>`;

  const entries = root.querySelector<HTMLElement>('.entries')!;
  const stack = root.querySelector<HTMLAnchorElement>('.stack')!;
  const plates = root.querySelectorAll<HTMLElement>('.plate');
  const rows = Array.from(root.querySelectorAll<HTMLAnchorElement>('.row'));
  const band = document.createElement('span');
  band.className = 'row-band';
  band.setAttribute('aria-hidden', 'true');
  root.querySelector('.rows')!.append(band);
  plates.forEach(soften);
  let current = -1;
  function positionBand() {
    const row = rows[current];
    band.style.transform = `translateY(${row.offsetTop}px) scaleY(${row.offsetHeight})`;
  }
  const sizes = new ResizeObserver(positionBand);
  rows.forEach(row => sizes.observe(row));
  function activate(index: number) {
    if (current === index) return;
    current = index;
    positionBand();
    select(index);
    stack.href = group[index].route;
    stack.setAttribute('aria-label', 'Open ' + group[index].title);
    rows.forEach((row, i) => {
      row.classList.toggle('current', i === index);
      const layer = (i - index + rows.length) % rows.length;
      const depth = String(Math.min(4, layer));
      if (plates[i].dataset.depth !== depth) plates[i].dataset.depth = depth;
    });
  }

  // The desktop photo is a fixed link above the rows. Look through it so the
  // same row responds across the full width, including while the page scrolls.
  let pointer: { x: number; y: number } | undefined;
  let frame = 0;
  function previewAtPointer() {
    frame = 0;
    if (!pointer) return;
    const hits = document.elementsFromPoint(pointer.x, pointer.y);
    if (hits[0] === stack) {
      if (getComputedStyle(stack).position !== 'fixed') return;
    } else if (!hits[0]?.closest('.row')) return;
    const index = rows.findIndex(row => hits.includes(row));
    if (index >= 0) activate(index);
  }
  const followRow = () => {
    if (pointer && !frame) frame = requestAnimationFrame(previewAtPointer);
  };
  // Track the exposed rows too. The softened card edges extend beyond the
  // link, and a stationary mouse won't emit a new move as rows scroll by.
  entries.onpointermove = e => {
    if (e.pointerType !== 'mouse') return;
    pointer = { x: e.clientX, y: e.clientY };
    if (e.target === stack) followRow();
  };
  entries.onpointerleave = () => { pointer = undefined; };
  stack.onpointerdown = e => {
    if (e.pointerType !== 'mouse' || !frame) return;
    cancelAnimationFrame(frame);
    previewAtPointer();
  };
  window.addEventListener('scroll', followRow, { passive: true });

  // Keep native scrolling. At either end, a wheel over the photo can still
  // reach the remaining entries, even if the whole list fits on screen.
  let travel = 0, lastWheel = 0;
  stack.addEventListener('wheel', e => {
    if (e.ctrlKey || e.shiftKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    if (getComputedStyle(stack).position !== 'fixed') return;
    const down = e.deltaY > 0;
    const edge = down ? window.scrollY + innerHeight >= document.documentElement.scrollHeight - 1 : window.scrollY <= 0;
    if (!edge) {
      pointer = { x: e.clientX, y: e.clientY };
      travel = 0;
      return;
    }
    if (e.timeStamp - lastWheel > 200 || travel * e.deltaY < 0) travel = 0;
    lastWheel = e.timeStamp;
    travel += e.deltaY * (e.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? 1 : 48);
    if (Math.abs(travel) < 48) return;
    travel = 0;
    activate(Math.max(0, Math.min(rows.length - 1, current + (down ? 1 : -1))));
  }, { passive: true });

  rows.forEach((row, i) => {
    // The list can appear under a stationary pointer when switching views.
    // Wait for actual movement before replacing the initial portrait.
    row.onpointermove = e => { if (e.pointerType === 'mouse') activate(i); };
    row.onfocus = () => { pointer = undefined; activate(i); };
    row.onkeydown = e => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      rows[(i + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length].focus();
    };
    // A tap on a new row previews it. A second tap or tapping the image opens it.
    let preview = false;
    row.onpointerdown = e => {
      preview = e.pointerType === 'touch' && i !== current;
    };
    row.onpointerup = () => { if (preview) activate(i); };
    row.onpointercancel = () => { preview = false; };
    row.onclick = e => {
      if (preview && e.detail) {
        e.preventDefault();
        activate(i);
      }
      preview = false;
    };
  });
  activate(start);
  return () => {
    sizes.disconnect();
    window.removeEventListener('scroll', followRow);
    cancelAnimationFrame(frame);
  };
}
