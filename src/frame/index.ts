/**
 * Frame: fixed header (RK monogram → homepage, ← Back to home on shelves, CLOSE on detail pages, logotype, shelf tabs) and
 * footer (copyright, "List all", links). The header follows `nav:state` from the router.
 */
import './frame.css';
import './rk.css';
import { bus } from '../bus';
import { content } from '../content';
import { shelfRoute } from '../routes';
import { RK_SVG } from './rk';
import { mountSoundToggle } from '../audio/toggle';
import { reducedMotion } from '../motion';
import { motion } from '../theme/tokens';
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
  const back = el('button', 'btn-outline frame__back', '← Back to home');
  back.type = 'button';
  back.setAttribute('aria-label', 'Back to the homepage');
  back.addEventListener('click', () => bus.emit('nav:back', {}));
  left.append(rk, close);
  // phones: the shelf sits below the header, so publish its height
  publishHeight(header, '--header-h');

  // ---- header: center ----
  const center = el('div', 'frame__center');
  if (site.nameAlt) center.append(el('span', 'frame__name-alt', site.nameAlt));
  const logo = el('a', 'frame__logo', site.name);
  logo.href = '/';
  logo.setAttribute('aria-label', `${site.name}: home`);
  center.append(logo);
  const subtitle = el('span', 'frame__subtitle t-micro', site.subtitle);
  center.append(subtitle);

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
  // the global sound toggle sits next to the tabs
  const sound = el('div', 'frame__sound');
  sound.id = 'frame-sound';
  mountSoundToggle(sound);
  right.append(sound, tabs);

  header.replaceChildren(left, center, right, back);

  // ---- behaviour ----
  const plainClick = (e: MouseEvent) => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0);
  const toHome = (e: MouseEvent) => {
    if (!plainClick(e)) return;
    e.preventDefault();
    bus.emit('nav:go', { to: 'home' });
  };
  rk.addEventListener('click', toHome);
  logo.addEventListener('click', toHome);
  close.addEventListener('click', () => bus.emit('detail:close', { origin: 'button' }));
  tabs.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[data-type]');
    if (!a || !plainClick(e)) return;
    e.preventDefault();
    bus.emit('nav:go', { to: 'shelf', type: a.dataset.type as ItemType });
  });

  /**
   * The header compacts on detail pages (big name → small logotype). The new size applies at once and
   * the change is played back with transforms only (FLIP), so no frame re-lays out the header text.
   */
  const flip = (apply: () => void) => {
    const els = [left, logo, subtitle, right];
    if (reducedMotion() || header.offsetParent === null) return apply();
    const before = els.map((e) => e.getBoundingClientRect());
    apply();
    els.forEach((e, i) => {
      const b = before[i];
      const a = e.getBoundingClientRect();
      if (!a.width || !b.width) return;
      const sx = e === logo ? b.width / a.width : 1;
      const dx = b.left + b.width / 2 - (a.left + a.width / 2);
      const dy = b.top - a.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(sx - 1) < 0.01) return;
      e.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${sx})` }, { transform: 'none' }], {
        duration: motion.shelfMs,
        easing: motion.easeOutQuint,
      });
    });
  };
  const setOpen = (v: boolean, animate = true) => {
    const changed = open !== v;
    open = v;
    const html = document.documentElement;
    if (changed && animate) flip(() => html.classList.toggle('is-detail-open', v));
    else html.classList.toggle('is-detail-open', v);
    close.tabIndex = v ? 0 : -1;
    close.setAttribute('aria-hidden', String(!v));
  };
  bus.on('tape:open', () => setOpen(true));
  bus.on('detail:opened', () => setOpen(true)); // deep links open without a tape:open
  bus.on('detail:closed', () => setOpen(false));
  bus.on('nav:state', ({ view, shelf }) => {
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
  setOpen(false, false);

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
  footLeft.append(copy, index);
  footer.replaceChildren(footLeft, nav);
  // phones: the shelf sits between the header and this footer strip, so publish its height too
  publishHeight(footer, '--footer-h');
}

/**
 * Keep a CSS var in step with an element's height. The var updates at once; the window "resize" that
 * makes the shelf re-measure (a heavy layout, ~60-90ms) is sent once the size has settled, never while
 * a detail page covers the shelf (the header compacts there and comes back to the same height on
 * close), and only if the height really differs from the one the shelf last measured against.
 */
function publishHeight(node: HTMLElement, cssVar: string): () => void {
  const html = document.documentElement;
  let last = 0;
  let measured = 0; // the height the shelf last re-measured against
  let timer = 0;
  const flush = () => {
    if (html.classList.contains('is-detail-open')) return; // the close re-checks
    if (last === measured) return;
    measured = last;
    window.dispatchEvent(new Event('resize'));
  };
  const set = (h: number, now: boolean) => {
    if (h === last) return;
    last = h;
    html.style.setProperty(cssVar, `${h}px`);
    clearTimeout(timer);
    if (now) flush();
    else timer = window.setTimeout(flush, 120);
  };
  bus.on('detail:closed', () => {
    clearTimeout(timer);
    timer = window.setTimeout(flush, 120);
  });
  if ('ResizeObserver' in window)
    new ResizeObserver((es) => {
      const box = es[es.length - 1].borderBoxSize?.[0];
      set(Math.round(box ? box.blockSize : node.offsetHeight), false);
    }).observe(node);
  const measure = () => set(Math.round(node.getBoundingClientRect().height), true);
  measure();
  return measure;
}
