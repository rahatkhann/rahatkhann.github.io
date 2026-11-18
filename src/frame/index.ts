/** Frame: fixed header (ABOUT/CLOSE, logotype, tagline) and footer (copyright, links). */
import './frame.css';
import { bus } from '../bus';
import { content } from '../content';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

export function initFrame(header: HTMLElement, footer: HTMLElement): void {
  const { site, links } = content;
  let open = false;

  // ---- header ----
  const left = el('div', 'frame__left');
  const btn = el('button', 'btn-outline frame__about');
  btn.type = 'button';
  btn.append(el('span', 'frame__swap frame__swap--about', 'About'), el('span', 'frame__swap frame__swap--close', 'Close'));
  btn.setAttribute('aria-label', 'About Rahat Khan');
  left.append(btn);

  const center = el('div', 'frame__center');
  if (site.nameAlt) center.append(el('span', 'frame__name-alt', site.nameAlt));
  const logo = el('a', 'frame__logo', site.name);
  logo.href = '/';
  logo.setAttribute('aria-label', `${site.name} — home`);
  center.append(logo);
  center.append(el('span', 'frame__subtitle t-micro', site.subtitle));

  const right = el('div', 'frame__right');
  right.append(el('span', 'frame__tagline t-micro', site.tagline));

  header.replaceChildren(left, center, right);

  const setOpen = (v: boolean) => {
    open = v;
    document.documentElement.classList.toggle('is-detail-open', v);
    btn.classList.toggle('is-close', v);
    btn.setAttribute('aria-label', v ? 'Close and return to the collection' : 'About Rahat Khan');
  };

  btn.addEventListener('click', () => {
    if (open) bus.emit('detail:close', { origin: 'button' });
    else bus.emit('tape:open', { id: 'about', origin: 'about' });
  });
  logo.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    if (open) {
      e.preventDefault();
      bus.emit('detail:close', { origin: 'button' });
    }
  });
  bus.on('tape:open', () => setOpen(true));
  bus.on('detail:opened', () => setOpen(true)); // deep links open without a tape:open
  bus.on('detail:closed', () => setOpen(false));

  // ---- footer ----
  const copy = el('p', 'frame__copy t-micro', `© ${site.year} ${site.name.toUpperCase()}. All rights reserved.`);
  const nav = el('nav', 'frame__links t-micro');
  nav.setAttribute('aria-label', 'Elsewhere');
  const entries: [string, string, string, boolean][] = [
    ['GH', 'GitHub (opens in a new tab)', links.github, true],
    ['IN', 'LinkedIn (opens in a new tab)', links.linkedin, true],
    ['X', 'X (opens in a new tab)', links.x, true],
    ['MAIL', 'Email Rahat Khan', links.email, false],
    ['BOOK', 'Book a call (opens in a new tab)', links.booking, true],
  ];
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
}
