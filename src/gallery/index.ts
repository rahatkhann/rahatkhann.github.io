import { byId, content, items } from '../content';
import type { HomeData, Item } from '../types';
import homeData from '../generated/home.json';
import { renderDetail } from '../detail/render';
import { parsePath } from '../routes';
import { createGlobe } from './globe';
import { enterSite } from './flight';
import { transitions } from './motion';
import { mountList, paths, listPath, labels, type Section } from './list';
import { photo, shortTitle, spec } from './photos';
import { esc, icon, renderHome } from './render';
import { bindPalette } from './palette';
import '../detail/detail.css';
import '../frame/rk.css';
import './gallery.css';
import './palette.css';

// Open Everything on the portrait. Keep résumé and contact after the work.
const priority = (item: Item) => item.id === 'about' ? 0 : item.type === 'project' ? 1 : item.type === 'experience' ? 2 : item.type === 'blog' ? 3 : 4;
const groups = {
  about: items.filter(i => i.type === 'me').sort((a,b) => a.order - b.order),
  project: items.filter(i => i.type === 'project'),
  experience: items.filter(i => i.type === 'experience'),
  blog: items.filter(i => i.type === 'blog'),
  all: [...items].sort((a,b) => priority(a) - priority(b) || a.order - b.order),
};
// The list can include posts awaiting a photo. Only show real photos in orbit.
const orbitItems = groups.all.filter(i => photo(i) !== '/blank.svg');
const selected = { all: 0, blog: 0, about: 0, experience: 0, project: 0 };
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const pad = (n: number) => String(n).padStart(2, '0');

// Each panel has one highlight. Read geometry on target changes and resize
// only. Offset coordinates stay local even when the footer becomes fixed.
function bindPanel(panel: HTMLElement) {
  const links = panel.querySelectorAll('a');
  let hovered: HTMLAnchorElement | undefined;

  function position() {
    const target = hovered ?? panel.querySelector<HTMLAnchorElement>('a:focus-visible')
      ?? panel.querySelector<HTMLAnchorElement>('a[aria-current]');
    const slide = panel.hasAttribute('data-highlight');
    panel.toggleAttribute('data-highlight', !!target);
    if (!target) return;
    const x = target.offsetLeft, width = target.offsetWidth;
    panel.style.setProperty('--slide', slide ? '.32s' : '0s');
    panel.style.setProperty('--bubble-x', x + 'px');
    panel.style.setProperty('--bubble-width', width + 'px');
  }

  for (const link of links) {
    link.addEventListener('pointerenter', event => {
      if (event.pointerType === 'touch') return;
      hovered = link;
      position();
    });
    link.addEventListener('focus', () => {
      if (link.matches(':focus-visible')) hovered = undefined;
      position();
    });
    link.addEventListener('blur', event => {
      if (!(event.relatedTarget instanceof Node && panel.contains(event.relatedTarget))) position();
    });
  }
  panel.addEventListener('pointerleave', () => {
    hovered = undefined;
    position();
  });
  const resize = new ResizeObserver(position);
  resize.observe(panel);
  links.forEach(link => resize.observe(link));
  return () => {
    if (hovered?.hidden || !hovered?.matches(':hover')) hovered = undefined;
    position();
  };
}

export function startGallery() {
  const home = document.getElementById('home')!;
  const detail = document.getElementById('detail-root')!;
  if (!home.querySelector('.orbit')) home.innerHTML = renderHome(homeData as HomeData);
  home.hidden = false;
  const q = <T extends HTMLElement = HTMLElement>(selector: string) => home.querySelector<T>(selector)!;
  const closePalette = bindPalette(q('.palette'), () => playIntro(true));
  const main = q('#home-main');
  const scene = q('.scene');
  const canvas = q<HTMLCanvasElement>('canvas');
  const spotlight = q('.spotlight');
  const orbit = q('.orbit');
  const browse = q('.browse');
  const hint = q('.hint');
  const index = q('.index');
  const motion = transitions(reduced);
  const front = () => index.querySelector<HTMLElement>('.plate[data-depth="0"]')?.getBoundingClientRect();
  let origin: DOMRect | undefined;
  let pressed: DOMRect | undefined;
  const [sphereLink, listLink] = home.querySelectorAll<HTMLAnchorElement>('.mode a');
  const format = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: '2-digit' });
  const refresh = () => { q('time').textContent = format.format(new Date()); };
  refresh();
  setInterval(refresh, 15000);

  let section: Section = 'all', list = false, rendered = '';
  let unmountList: (() => void) | undefined;
  let playing = !reduced.matches;

  let current: Item | undefined;
  let focused: Item | undefined;
  let returnFocus: HTMLElement | null = null, scroll = 0;
  const activeGroup = () => section === 'all' && !list ? orbitItems : groups[section];
  const globe = createGlobe(canvas, item => {
    hint.textContent = item ? shortTitle(item) : '';
  }, (item, rect) => {
    pressed = rect ?? pressed;
    selected[section] = activeGroup().indexOf(item);
    navigate(item.route);
  });

  function setPlaying(value: boolean) {
    playing = value;
    globe.motion(playing, reduced.matches);
  }
  setPlaying(playing);
  reduced.addEventListener('change', () => {
    setPlaying(!reduced.matches);
    if (!current) detail.replaceChildren();
  });

  function preview(item?: Item) {
    if (section === 'all' && item) return;
    if (item === focused) return;
    focused = item;
    globe.focus(item);
    scene.classList.toggle('featured', !!item);
    if (item) {
      const img = new Image();
      img.src = photo(item);
      img.alt = '';
      spotlight.replaceChildren(img);
    }
  }

  const directory = home.querySelectorAll<HTMLAnchorElement>('[data-feature]');
  const panels = Array.from(home.querySelectorAll<HTMLElement>('.glass-panel'), bindPanel);

  function browseItem(delta = 0) {
    const group = activeGroup();
    selected[section] = (selected[section] + delta + group.length) % group.length;
    const i = selected[section], item = group[i];
    if (section === 'all') {
      hint.textContent = shortTitle(item);
      return;
    }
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
    if (e.key === ' ') {
      setPlaying(!playing);
      hint.textContent = playing ? '' : 'Rotation paused';
    }
    else if (e.key === 'Enter') navigate((focused ?? activeGroup()[selected[section]]).route);
    else if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
      browseItem(['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : -1);
    } else return;
    e.preventDefault();
  };
  canvas.addEventListener('blur', () => { preview(); hint.textContent = ''; });
  canvas.addEventListener('pointermove', () => preview());
  canvas.addEventListener('pointerdown', () => {
    pressed = focused ? spotlight.querySelector('img')?.getBoundingClientRect() : undefined;
    preview();
  });

  function gallery() {
    home.inert = false;
    document.body.classList.remove('reading');
    document.documentElement.dataset.view = 'home';
    document.title = (section === 'all' && !list ? '' : labels[section] + ' — ') + content.site.name;
    const key = section + list;
    const changed = rendered !== key;
    const animate = rendered && changed && !reduced.matches;
    const folding = animate && list && !orbit.hidden ? canvas.getBoundingClientRect() : undefined;
    const unfolding = animate && !list && !index.hidden ? front() : undefined;
    if (unfolding) motion.unfold(index, unfolding);
    const oldName = animate ? q('.wordmark').getBoundingClientRect() : undefined;
    if (changed) {
      unmountList?.();
      unmountList = undefined;
    }
    home.classList.toggle('listing', list);
    home.classList.toggle('filtered', section !== 'all');
    orbit.hidden = list;
    index.hidden = !list;
    sphereLink.href = section === 'blog' ? '/' : paths[section];
    listLink.href = listPath(section);
    for (const link of [sphereLink, listLink]) {
      if ((link === listLink) === list) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    for (const link of directory) {
      const key = link.dataset.feature as Section;
      link.hidden = key === 'all' && !list;
      link.href = list ? listPath(key) : key === 'about' ? '/me/about' : paths[key];
      if (key === section && !link.hidden) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    panels.forEach(refreshPanel => refreshPanel());
    const group = activeGroup();
    if (!list && selected[section] >= group.length) selected[section] = 0;
    if (list) {
      globe.hide();
      if (changed && (section === 'all' || section === 'about')) selected[section] = 0;
      if (changed) unmountList = mountList(index, section, group, selected[section], i => { selected[section] = i; });
      if (animate) {
        if (folding) globe.fold(folding, front()!);
        motion.list(index, !!folding);
      }
    } else {
      index.replaceChildren();
      q('h1').textContent = section === 'all' ? content.site.name + ' — Portfolio' : labels[section];
      browse.hidden = section === 'all';
      if (!browse.hidden) browseItem();
      hint.textContent = '';
      globe.show(group, section !== 'all', unfolding);
      if (animate && !browse.hidden) motion.rise(browse.querySelector('a')!, 40);
    }
    if (oldName && (folding || unfolding)) {
      const name = q('.wordmark');
      const box = name.getBoundingClientRect();
      if (box.width && oldName.width) motion.play(name, [
        {transform:`translateY(${oldName.y-box.y+(oldName.height-box.height)/2}px) scale(${oldName.width/box.width})`},
        {transform:'none'}
      ],460);
      if (unfolding) {
        motion.rise(q('.identity p'),70);
        if (!box.width || !oldName.width) motion.rise(name);
      }
    }
    rendered = key;
  }

  function open(item: Item) {
    const first = !current;
    if (!current) {
      returnFocus = document.activeElement as HTMLElement;
      scroll = window.scrollY;
      const sceneBox = scene.getBoundingClientRect();
      origin = list ? front() : pressed ?? (focused && spotlight.querySelector('img')?.getBoundingClientRect());
      if (!origin && sceneBox.width) {
        const w = sceneBox.width;
        origin = new DOMRect(sceneBox.left+w*.40,sceneBox.top+w*.375,w*.2,w*.25);
      }
    }
    pressed = undefined;
    preview();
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
    view.el.setAttribute('role', 'main'); // the gallery's own main is inert behind it
    detail.replaceChildren(back, view.el);
    view.title.focus({ preventScroll: true });
    motion.play(view.el, [{opacity:0}, {opacity:1}], 340);
    motion.detail(view.el, first ? origin : undefined, false);
  }
  function close() {
    if (history.state?.levels) history.go(-history.state.levels);
    else {
      history.replaceState({}, '', current?.type === 'blog' ? paths.blog : '/');
      sync();
    }
  }
  function sync() {
    closePalette();
    motion.reset();
    globe.stopFold();
    const route = parsePath(location.pathname);
    const item = route.name === 'item' && byId(route.id);
    if (item && route.name === 'item' && item.type === route.type) {
      open(item);
      return;
    }
    preview();
    const wasDetail = !!current;
    const slug = location.pathname.replace(/\/index\.html$/, '').replace(/\/+$/, '');
    if (slug === '/shelf/me') {
      history.replaceState(history.state, '', '/me/about');
      open(byId('about')!);
      return;
    }
    const category = slug.replace(/^\/shelf\//, '/');
    section = category === '/projects' ? 'project'
      : category === '/experience' ? 'experience'
      : category === '/blogs' ? 'blog' : 'all';
    const query = new URLSearchParams(location.search);
    list = section === 'blog' || query.get('view') === 'list';
    if (list && section === 'all' && query.get('section') === 'about') section = 'about';
    const url = list ? listPath(section) : paths[section];
    if (location.pathname !== paths[section]) history.replaceState(history.state, '', url);
    current = undefined;
    const leaving = Array.from(detail.children);
    if (wasDetail && !reduced.matches) {
      const view = detail.querySelector<HTMLElement>('.detail')!;
      if (view.dataset.id === groups[section][selected[section]]?.id || !list) {
        motion.detail(view, list ? front() : origin, true);
      }
      for (const el of leaving) {
        el.setAttribute('inert', '');
        motion.play(el, [{ opacity: 1 }, { opacity: 0 }], 330)!.addEventListener('finish', () => el.remove());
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
    else if (list || section !== 'all') navigate(list ? sphereLink.getAttribute('href')! : '/');
  });
  window.addEventListener('popstate', sync);
  history.scrollRestoration = 'manual';
  sync();
  if (!current && !list && section === 'all') playIntro(false);

  function playIntro(replay: boolean) {
    enterSite(home, reduced, skip => {
      if (current || list) return;
      globe.show(activeGroup(), section !== 'all');
      if (!skip) {
        globe.expand();
        motion.entrance(home);
      }
    }, replay);
    if (home.inert) globe.hide();
  }
}
