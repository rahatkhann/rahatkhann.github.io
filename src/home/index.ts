/**
 * The homepage ("/"): a plain, readable portfolio page in the site's print style. It lives in the
 * entry chunk: anything that leaves it (the bookshelf card, a row, a shelf link) loads
 * the app chunk on demand, prefetched on hover/focus intent.
 *
 * Markup: pre-rendered into #home by scripts/prerender.ts (or rendered here from home.json when it
 * isn't there). This module only attaches behaviour, and shows/hides #home for the router.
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
import { initPreviews } from './preview';
import '../frame/rk.css';
import './home.css';

const d = data as unknown as HomeData;
const html = document.documentElement;
let root: HTMLElement | null = null;
let savedY = 0;
const skip = () => document.querySelector<HTMLAnchorElement>('.skip-link');

/* ---------------- navigation out of the homepage ---------------- */
let leaving = false;
async function go(t: NavTarget): Promise<void> {
  if (leaving) return;
  leaving = true;
  html.classList.add('is-loading');
  try {
    const app = await loadApp();
    // a short fade so the swap isn't a jump cut
    if (root && !reducedMotion()) await root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: 'ease-out', fill: 'forwards' }).finished;
    await app.go(t);
  } finally {
    leaving = false;
    html.classList.remove('is-loading');
    root?.getAnimations().forEach((a) => a.cancel());
  }
}
const prefetch = () => void loadApp();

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

  // prefetch the app on intent: the bookshelf links, and any section with links into it
  el.querySelectorAll<HTMLElement>('.hm-enterbtn, .hm-doorcard, .hm-table, .hm-feats, .hm-widgets, .hm-more').forEach((n) => {
    n.addEventListener('pointerenter', prefetch, { once: true });
    n.addEventListener('focusin', prefetch, { once: true });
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

  // footer: "List all" is the app's index dialog
  el.querySelector('[data-listall]')?.addEventListener('click', async () => {
    html.classList.add('is-loading');
    const app = await loadApp();
    html.classList.remove('is-loading');
    app.openOverlay('index:open');
  });

  initNotes(el);
  initPreviews(el);
}

/** Handwritten notes draw their arrows in when they scroll into view. */
function initNotes(el: HTMLElement): void {
  const notes = el.querySelectorAll<HTMLElement>('.hm-note');
  if (!('IntersectionObserver' in window) || reducedMotion()) return notes.forEach((n) => n.classList.add('is-drawn'));
  const io = new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-drawn');
        io.unobserve(e.target);
      }),
    { threshold: 0.6 },
  );
  notes.forEach((n) => io.observe(n));
}

function mount(): HTMLElement {
  if (root) return root;
  root = document.getElementById('home')!;
  if (!root.querySelector('.hm-head')) root.innerHTML = renderHome(d);
  attach(root);
  return root;
}

/** The router (once the app is loaded) shows/hides the homepage through this. */
export const home = {
  show(opts: { fade?: boolean } = {}): void {
    const el = mount();
    el.hidden = false;
    el.inert = false;
    html.dataset.view = 'home';
    const s = skip();
    if (s) {
      s.href = '#home-main';
      s.textContent = 'Skip to content';
    }
    window.scrollTo(0, savedY);
    if (opts.fade && !reducedMotion()) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' });
  },
  hide(): void {
    const el = root ?? document.getElementById('home');
    if (!el || el.hidden) return;
    if (root) savedY = window.scrollY;
    el.hidden = true;
    el.inert = true;
    window.scrollTo(0, 0);
    const s = skip();
    if (s) {
      s.href = '#main';
      s.textContent = 'Skip to the collection';
    }
  },
};

/** Landing on "/": mount and show. */
export function initHome(): void {
  home.show();
}
