import type { Item } from '../types';
import { photo, spec, year, shortTitle } from './photos';
import { esc, icon } from './render';

export type Section = 'all' | 'about' | 'project' | 'experience';
export const labels = { all: 'Everything', about: 'About Me', project: 'Projects', experience: 'Experience' };
export const paths = { all: '/', about: '/', project: '/projects/', experience: '/experience/' };
export const listPath = (key: Section) => key === 'about' ? '/?view=list&section=about' : paths[key] + '?view=list';

// Use a small, pre-softened copy behind the sharp face. Only their blend
// changes during the transition, never a full-resolution blur radius.
function soften(plate: HTMLElement) {
  const img = plate.querySelector('img')!;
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
      <h2>${title}<sup>${group.length}</sup></h2>
    </div>
    <div class="entries">
      <a class="stack" data-nav>
        ${group.map(item => `<span class="plate"><img src="${photo(item)}" alt="" draggable="false"></span>`).join('')}
        <span class="open-label">Open ${icon('arrow')}</span>
      </a>
      <div class="rows">${group.map(item => `<a data-nav class="row" href="${item.route}"
        aria-label="${esc(item.id === 'about' ? shortTitle(item) + ', ' + spec(item) : item.title + ', ' + item.year)}">
        <span class="row-name">${esc(shortTitle(item))}</span>
        <span class="row-meta"><span>${esc(spec(item))}</span>${item.id === 'about' ? '' : `<time>${esc(year(item))}</time>`}</span>
      </a>`).join('')}</div>
    </div>`;

  const stack = root.querySelector<HTMLAnchorElement>('.stack')!;
  const plates = root.querySelectorAll<HTMLElement>('.plate');
  const rows = root.querySelectorAll<HTMLAnchorElement>('.row');
  plates.forEach(soften);
  let current = -1;
  function activate(index: number) {
    if (current === index) return;
    current = index;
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

  rows.forEach((row, i) => {
    // The list can appear under a stationary pointer when switching views.
    // Wait for actual movement before replacing the initial portrait.
    row.onpointermove = e => { if (e.pointerType === 'mouse') activate(i); };
    row.onfocus = () => activate(i);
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
}
