/**
 * The homepage intro ("/"): header, portrait, bio and facts in the site's print style. The bookcase
 * follows it as a full-screen section (#main, the app chunk). The intro lives in the entry chunk and
 * paints first; the app loads right after (main.ts) and the nav links route through it.
 *
 * Markup: pre-rendered into #home by scripts/prerender.ts (or rendered here from home.json when it
 * isn't there). This module only attaches behaviour.
 */
import data from '../generated/home.json';
import type { HomeData } from '../types';
import { parsePath } from '../routes';
import type { NavTarget } from '../bus';
import { reducedMotion } from '../motion';
import { loadApp } from '../app-loader';
import { mountSoundToggle } from '../audio/toggle';
import { renderHome } from './render';
import { greeting } from './greeting';
import '../frame/rk.css';
import './home.css';

const d = data as unknown as HomeData;
const html = document.documentElement;
let root: HTMLElement | null = null;

/* ---------------- navigation (through the app's router) ---------------- */
async function go(t: NavTarget): Promise<void> {
  html.classList.add('is-loading');
  try {
    const app = await loadApp();
    await app.go(t);
  } finally {
    html.classList.remove('is-loading');
  }
}

/** An app path → a navigation request (null = not an app route). */
function targetOf(path: string): NavTarget | null {
  const r = parsePath(path);
  if (r.name === 'shelf') return { to: 'shelf', type: r.type };
  if (r.name === 'item') return { to: 'item', id: r.id };
  return null;
}

const plain = (e: MouseEvent) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

/* ---------------- behaviour ---------------- */
function attach(el: HTMLElement): void {
  // greeting (visitor's clock + "welcome back")
  const greet = el.querySelector<HTMLElement>('[data-greet]');
  if (greet) greet.textContent = greeting();

  // links: app routes without a reload; in-page anchors scroll (and close the phone menu)
  el.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[href]');
    if (!a || !plain(e)) return;
    const href = a.getAttribute('href')!;
    if (href.startsWith('#')) {
      const target = document.getElementById(href.slice(1));
      if (!target) return;
      e.preventDefault();
      setMenu(false);
      target.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
      history.replaceState({}, '', href);
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
      return;
    }
    if (!a.hasAttribute('data-internal')) return;
    const t = targetOf(new URL(a.href).pathname);
    if (!t) return;
    e.preventDefault();
    setMenu(false);
    void go(t);
  });

  el.querySelectorAll<HTMLElement>('[data-sound]').forEach((h, i) => mountSoundToggle(h, { text: i === 0 }));

  // phone menu
  const head = el.querySelector<HTMLElement>('.hm-head')!;
  const menuBtn = el.querySelector<HTMLButtonElement>('.hm-menu')!;
  function setMenu(open: boolean) {
    head.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
  }
  menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && head.classList.contains('is-open')) {
      setMenu(false);
      menuBtn.focus();
    }
  });

}

function mount(): HTMLElement {
  if (root) return root;
  root = document.getElementById('home')!;
  if (!root.querySelector('.hm-head')) root.innerHTML = renderHome(d);
  attach(root);
  return root;
}

/** The intro is always on the page; the router makes sure it is mounted (deep links, dev). */
export const home = {
  show(): void {
    const el = mount();
    el.hidden = false;
  },
};

/** Landing on "/": mount and show. */
export function initHome(): void {
  home.show();
}
