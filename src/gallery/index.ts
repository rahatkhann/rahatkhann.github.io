import { byId, content, items } from '../content';
import type { HomeData, Item } from '../types';
import homeData from '../generated/home.json';
import { renderDetail } from '../detail/render';
import { parsePath } from '../routes';
import { createGlobe } from './globe';
import { mountList, paths, listPath, labels, type Section } from './list';
import { photo, shortTitle, spec } from './photos';
import { esc, icon, renderHome } from './render';
import '../detail/detail.css';
import './gallery.css';

const groups = {
  project: items.filter(i => i.type === 'project'),
  experience: items.filter(i => i.type === 'experience'),
  all: [...items].sort((a, b) => {
    const rank = { project: 0, experience: 1, me: 2, vlog: 3 };
    return rank[a.type] - rank[b.type] || a.order - b.order;
  }),
};
const selected = { all: 0, experience: 0, project: 0 };
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const pad = (n: number) => String(n).padStart(2, '0');

export function startGallery() {
  const home = document.getElementById('home')!;
  const detail = document.getElementById('detail-root')!;
  if (!home.querySelector('.orbit')) home.innerHTML = renderHome(homeData as HomeData);
  home.hidden = false;
  const q = <T extends HTMLElement = HTMLElement>(selector: string) => home.querySelector<T>(selector)!;
  const main = q('#home-main');
  const scene = q('.scene');
  const canvas = q<HTMLCanvasElement>('canvas');
  const spotlight = q('.spotlight');
  const caption = q('.caption');
  const orbit = q('.orbit');
  const browse = q('.browse');
  const hint = q('.hint');
  const index = q('.index');
  const pause = q<HTMLButtonElement>('.pause');
  const everything = q<HTMLAnchorElement>('.everything');
  const [sphereLink, listLink] = home.querySelectorAll<HTMLAnchorElement>('.mode a');
  const format = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: '2-digit' });
  const refresh = () => { q('time').textContent = format.format(new Date()); };
  refresh();
  setInterval(refresh, 15000);

  let section: Section = 'all', list = false, rendered = '';
  let playing = !reduced.matches;

  let current: Item | undefined;
  let focused: Item | undefined;
  let returnFocus: HTMLElement | null = null, scroll = 0;
  const globe = createGlobe(canvas, item => {
    hint.textContent = item ? shortTitle(item) : 'Drag to rotate';
  }, item => {
    selected[section] = groups[section].indexOf(item);
    navigate(item.route);
  });

  function setPlaying(value: boolean) {
    playing = value;
    pause.innerHTML = icon(playing ? 'pause' : 'play');
    pause.setAttribute('aria-label', playing ? 'Pause rotation' : 'Start rotation');
    globe.motion(playing, reduced.matches);
  }
  setPlaying(playing);
  reduced.addEventListener('change', () => setPlaying(!reduced.matches));
  pause.onclick = () => setPlaying(!playing);

  function preview(item?: Item) {
    if (item === focused) return;
    focused = item;
    globe.focus(item);
    scene.classList.toggle('featured', !!item);
    if (item) {
      const img = new Image();
      img.src = photo(item);
      img.alt = '';
      spotlight.replaceChildren(img);
      caption.innerHTML = `<strong>${esc(shortTitle(item))}</strong>${esc(item.summary)}`;
    }
    caption.classList.toggle('visible', !!item && section === 'all');
  }

  const directory = home.querySelectorAll<HTMLAnchorElement>('[data-feature]');
  for (const link of directory) {
    function show() {
      const id = link.dataset.feature!;
      preview(id === 'project' || id === 'experience' ? groups[id][selected[id]] : byId(id));
    }
    link.onpointerenter = e => { if (e.pointerType === 'mouse') show(); };
    link.onpointerleave = () => preview();
    link.onfocus = () => { if (link.matches(':focus-visible')) show(); };
    link.onblur = () => preview();
  }

  function browseItem(delta = 0) {
    const group = groups[section];
    selected[section] = (selected[section] + delta + group.length) % group.length;
    const i = selected[section], item = group[i];
    browse.innerHTML = `<div class="counter">
      <button aria-label="Previous item">${icon('left')}</button>
      <span>${pad(i + 1)} / ${pad(group.length)}</span>
      <button aria-label="Next item">${icon('right')}</button>
    </div>
    <a data-nav href="${item.route}"><strong>${esc(shortTitle(item))} ${icon('arrow')}</strong>${esc(spec(item))}</a>`;
    browse.querySelectorAll('button').forEach((button, j) => {
      button.onclick = () => {
        browseItem(j ? 1 : -1);
        browse.querySelectorAll('button')[j].focus({ preventScroll: true });
      };
    });
    const link = browse.querySelector('a')!;
    link.onpointerenter = e => { if (e.pointerType === 'mouse') preview(item); };
    link.onpointerleave = () => preview();
    if (delta) preview(item);
  }
  canvas.onkeydown = e => {
    if (e.key === ' ') setPlaying(!playing);
    else if (e.key === 'Enter') navigate((focused ?? groups[section][selected[section]]).route);
    else if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
      browseItem(['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : -1);
    } else return;
    e.preventDefault();
  };
  canvas.addEventListener('blur', () => preview());
  canvas.addEventListener('pointermove', () => preview());
  canvas.addEventListener('pointerdown', () => preview());

  function gallery() {
    home.inert = false;
    document.body.classList.remove('reading');
    document.documentElement.dataset.view = 'home';
    document.title = (section === 'all' && !list ? '' : labels[section] + ' — ') + content.site.name;
    const key = section + list;
    const changed = rendered !== key;
    home.classList.toggle('listing', list);
    home.classList.toggle('filtered', section !== 'all');
    orbit.hidden = list;
    index.hidden = !list;
    sphereLink.href = paths[section];
    listLink.href = listPath(section);
    for (const link of [sphereLink, listLink]) {
      if ((link === listLink) === list) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    everything.href = list && section === 'all' ? '/' : listPath('all');
    everything.innerHTML = list && section === 'all' ? `${icon('close')} Close` : `${icon('all')} Everything`;
    const group = groups[section];
    if (list) {
      globe.hide();
      if (changed) mountList(index, section, group, selected[section], i => { selected[section] = i; });
    } else {
      index.replaceChildren();
      q('h1').textContent = section === 'all' ? content.site.name + ' — Portfolio' : labels[section];
      browse.hidden = section === 'all';
      if (!browse.hidden) browseItem();
      for (const link of directory) {
        if (link.dataset.feature === section) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      }
      globe.show(group);
    }
    if (rendered && changed && !reduced.matches) {
      (list ? index : orbit).animate([{ opacity: 0 }, { opacity: 1 }],
        { duration: 360, easing: 'cubic-bezier(.2,.75,.25,1)' });
    }
    rendered = key;
  }

  function open(item: Item) {
    if (!current) {
      returnFocus = document.activeElement as HTMLElement;
      scroll = window.scrollY;
    }
    current = item;
    globe.hide();
    home.inert = true;
    document.body.classList.add('reading');
    document.documentElement.dataset.view = 'detail';
    document.title = item.title + ' — ' + content.site.name;
    const view = renderDetail(item);
    const back = document.createElement('button');
    back.className = 'back';
    back.innerHTML = `${icon('left')} Back`;
    back.onclick = close;
    detail.replaceChildren(back, view.el);
    view.title.focus({ preventScroll: true });
    if (!reduced.matches) {
      view.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 285 });
      view.figure.animate([{ transform: 'translateY(18px) scale(.93)' }, { transform: 'none' }],
        { duration: 580, easing: 'cubic-bezier(.16,.7,.16,1)' });
    }
  }
  function close() {
    if (history.state?.levels) history.go(-history.state.levels);
    else {
      history.replaceState({}, '', '/');
      sync();
    }
  }
  function sync() {
    preview();
    const route = parsePath(location.pathname);
    const item = route.name === 'item' && byId(route.id);
    if (item && route.name === 'item' && item.type === route.type) {
      open(item);
      return;
    }
    const wasDetail = !!current;
    const slug = location.pathname.replace(/\/index\.html$/, '').replace(/\/+$/, '');
    if (slug === '/shelf/me') {
      history.replaceState(history.state, '', '/me/about');
      open(byId('about')!);
      return;
    }
    section = slug === '/projects' || slug === '/shelf/projects' ? 'project'
      : slug === '/experience' || slug === '/shelf/experience' ? 'experience' : 'all';
    list = new URLSearchParams(location.search).get('view') === 'list';
    const url = list ? listPath(section) : paths[section];
    if (location.pathname !== paths[section]) history.replaceState(history.state, '', url);
    current = undefined;
    const leaving = Array.from(detail.children);
    if (leaving.length && !reduced.matches) {
      for (const el of leaving) {
        el.setAttribute('inert', '');
        el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 235, fill: 'forwards' }).onfinish = () => el.remove();
      }
    } else detail.replaceChildren();
    gallery();
    window.scrollTo(0, wasDetail ? scroll : 0);
    if (wasDetail && returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    else if (rendered && document.activeElement !== document.body) main.focus({ preventScroll: true });
  }
  function navigate(path: string) {
    if (path === location.pathname + location.search) return;
    const levels = current ? (history.state?.levels ? history.state.levels + 1 : 0) : 1;
    history.pushState({ levels: parsePath(path).name === 'item' ? levels : 0 }, '', path);
    sync();
  }
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[data-nav],a[data-next]');
    if (!a) return;
    e.preventDefault();
    navigate(a.pathname + a.search);
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    if (current) close();
    else if (focused) preview();
    else if (list || section !== 'all') navigate(list ? paths[section] : '/');
  });
  window.addEventListener('popstate', sync);
  history.scrollRestoration = 'manual';
  sync();
}
