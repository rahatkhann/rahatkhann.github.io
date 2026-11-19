/**
 * Frame: fixed header (RK monogram → homepage, ← HOME in the room, CLOSE on detail pages, logotype, shelf tabs) and
 * footer (copyright, "List all", links). The header follows `nav:state` from the router.
 */
import './frame.css';
import './rk.css';
import { bus } from '../bus';
import { content } from '../content';
import { shelfRoute } from '../routes';
import { RK_SVG } from './rk';
import type { ItemType } from '../types';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

export { RK_SVG } from './rk';

export function initFrame(header: HTMLElement, footer: HTMLElement): void {
  const { site, links } = content;
  let open = false;

  // ---- header: left ----
  const left = el('div', 'frame__left');
  const rk = el('a', 'rk-logo');
  rk.href = '/';
  rk.setAttribute('aria-label', `${site.name}: home`);
  rk.innerHTML = RK_SVG;
  const close = el('button', 'btn-outline frame__close', 'Close');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close and return to the shelf');
  close.tabIndex = -1;
  const back = el('button', 'btn-outline frame__back', '← Back to room');
  back.type = 'button';
  back.setAttribute('aria-label', 'Back to the room');
  back.addEventListener('click', () => bus.emit('nav:back', {}));
  // in the room: back to the homepage
  const homeBtn = el('a', 'btn-outline frame__back frame__home', '← Home') as HTMLAnchorElement;
  homeBtn.href = '/';
  homeBtn.setAttribute('aria-label', 'Back to the homepage');
  left.append(rk, close);
  // phones: the room sits below the header, so publish its height
  let lastH = 0;
  const syncH = () => {
    const hh = Math.round(header.getBoundingClientRect().height);
    if (hh === lastH) return;
    lastH = hh;
    document.documentElement.style.setProperty('--header-h', `${hh}px`);
    window.dispatchEvent(new Event('resize')); // the shelf + room re-measure against the new header
  };
  if ('ResizeObserver' in window) new ResizeObserver(syncH).observe(header);
  syncH();

  // ---- header: center ----
  const center = el('div', 'frame__center');
  if (site.nameAlt) center.append(el('span', 'frame__name-alt', site.nameAlt));
  const logo = el('a', 'frame__logo', site.name);
  logo.href = '/';
  logo.setAttribute('aria-label', `${site.name}: home`);
  center.append(logo);
  center.append(el('span', 'frame__subtitle t-micro', site.subtitle));

  // ---- header: right (shelf tabs) ----
  const right = el('nav', 'frame__right');
  right.setAttribute('aria-label', 'Shelves');
  const tabs = el('div', 'frame-tabs');
  const tabEls = new Map<ItemType, HTMLAnchorElement>();
  for (const s of site.shelves) {
    const a = el('a', 'frame-tab t-label', s.label) as HTMLAnchorElement;
    a.href = shelfRoute(s.type);
    a.dataset.type = s.type;
    tabEls.set(s.type, a);
    tabs.append(a);
  }
  // the global sound toggle (rendered by the room's media feature) sits next to the tabs
  const sound = el('div', 'frame__sound');
  sound.id = 'frame-sound';
  right.append(sound, tabs);

  header.replaceChildren(left, center, right, back, homeBtn);

  // ---- behaviour ----
  const plainClick = (e: MouseEvent) => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0);
  const toHome = (e: MouseEvent) => {
    if (!plainClick(e)) return;
    e.preventDefault();
    bus.emit('nav:go', { to: 'home' });
  };
  rk.addEventListener('click', toHome);
  logo.addEventListener('click', toHome);
  homeBtn.addEventListener('click', toHome);
  close.addEventListener('click', () => bus.emit('detail:close', { origin: 'button' }));
  tabs.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[data-type]');
    if (!a || !plainClick(e)) return;
    e.preventDefault();
    bus.emit('nav:go', { to: 'shelf', type: a.dataset.type as ItemType });
  });

  const setOpen = (v: boolean) => {
    open = v;
    document.documentElement.classList.toggle('is-detail-open', v);
    close.tabIndex = v ? 0 : -1;
    close.setAttribute('aria-hidden', String(!v));
  };
  bus.on('tape:open', () => setOpen(true));
  bus.on('detail:opened', () => setOpen(true)); // deep links open without a tape:open
  bus.on('detail:closed', () => setOpen(false));
  bus.on('nav:state', ({ view, shelf, back: backTo }) => {
    back.textContent = backTo === 'home' ? '← Back to home' : '← Back to room';
    back.setAttribute('aria-label', backTo === 'home' ? 'Back to the homepage' : 'Back to the room');
    if (view !== 'detail' && open) setOpen(false);
    for (const [type, a] of tabEls) {
      const on = (view === 'shelf' || view === 'detail') && type === shelf;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    // keep the active tab visible in the (mobile) scrolling row
    const a = shelf ? tabEls.get(shelf) : null;
    if (a && (view === 'shelf' || view === 'detail') && tabs.scrollWidth > tabs.clientWidth) {
      const l = a.offsetLeft - tabs.offsetLeft;
      if (l < tabs.scrollLeft || l + a.offsetWidth > tabs.scrollLeft + tabs.clientWidth) tabs.scrollTo({ left: Math.max(0, l - 16) });
    }
  });
  setOpen(false);

  // ---- footer ----
  const copy = el('p', 'frame__copy t-micro', `© ${site.year} ${site.name.toUpperCase()}`);
  copy.append(el('span', 'frame__copy-rest', '. All rights reserved.'));
  const nav = el('nav', 'frame__links t-micro');
  nav.setAttribute('aria-label', 'Elsewhere');
  // BOOK appears only once links.json has a booking link
  const entries = ([
    ['GH', 'GitHub (opens in a new tab)', links.github, true],
    ['IN', 'LinkedIn (opens in a new tab)', links.linkedin, true],
    ['IG', 'Instagram (opens in a new tab)', links.instagram, true],
    ['MAIL', 'Email Rahat Khan', links.email, false],
    ['BOOK', 'Book a call (opens in a new tab)', links.booking, true],
  ] as [string, string, string, boolean][]).filter(([, , href]) => !!href);
  entries.forEach(([label, aria, href, blank], i) => {
    if (i) nav.append(el('span', 'frame__sep', '/'));
    const a = el('a', 'frame__link', label);
    a.href = href;
    a.setAttribute('aria-label', aria);
    if (blank) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    nav.append(a);
  });
  const index = el('button', 'frame__index t-micro', 'List all');
  index.type = 'button';
  index.setAttribute('aria-label', 'List all items (accessible index)');
  index.addEventListener('click', () => bus.emit('index:open', {}));
  const footLeft = el('div', 'frame__foot-left');
  const guide = el('button', 'frame__index frame__guide t-micro', 'Room guide');
  guide.type = 'button';
  guide.setAttribute('aria-label', 'Room guide: list every object you can use in the room');
  guide.addEventListener('click', () => bus.emit('guide:open', {}));
  footLeft.append(copy, index, guide);
  footer.replaceChildren(footLeft, nav);
  // phones: the room sits between the header and this footer strip, so publish its height too
  let lastF = 0;
  const syncF = () => {
    const fh = Math.round(footer.getBoundingClientRect().height);
    if (fh === lastF) return;
    lastF = fh;
    document.documentElement.style.setProperty('--footer-h', `${fh}px`);
    window.dispatchEvent(new Event('resize'));
  };
  if ('ResizeObserver' in window) new ResizeObserver(syncF).observe(footer);
  syncF();
}
