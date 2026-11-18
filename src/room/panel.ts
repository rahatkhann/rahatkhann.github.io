/**
 * Room panels: the terminal, the music player, the notes form, the corkboard links…
 * Desktop: a paper card (anchored beside an object, or centred). Phones: a full-width bottom sheet.
 * Accessible dialog: role=dialog, labelled by its title, focus moves in and is trapped, Esc / CLOSE /
 * a click outside closes it, focus returns to where it came from. One panel at a time.
 *
 *   const p = openPanel({ id: 'music', title: 'Record player', render: (body, close) => { … } });
 *   p.close();
 */
import './panel.css';
import { isMobile } from '../motion';

export interface PanelSpec {
  id: string;
  title: string;
  /** Fill the panel body. May return a cleanup function (called on close). */
  render: (body: HTMLElement, close: () => void) => void | (() => void);
  /** Desktop: place the card beside this element (else centred). */
  anchor?: Element;
  /** Extra class on the panel (for the feature's own styles), e.g. 'pn-terminal'. */
  className?: string;
  /** Called after the panel closed (e.g. reset the camera). */
  onClose?: () => void;
  /** Width on desktop in px (default 360). */
  width?: number;
}

export interface Panel {
  el: HTMLElement;
  close: () => void;
}

let open: Panel | null = null;

export function openPanel(spec: PanelSpec): Panel {
  open?.close();
  const back = document.activeElement as HTMLElement | null;
  const el = document.createElement('div');
  el.className = `room-pop pn${spec.className ? ' ' + spec.className : ''}`;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  const titleId = `pn-title-${spec.id}`;
  el.setAttribute('aria-labelledby', titleId);
  el.innerHTML = `<div class="pn__head"><h2 class="pn__title t-micro" id="${titleId}"></h2><button type="button" class="pn__close t-micro">Close <span aria-hidden="true">×</span></button></div><div class="pn__body"></div>`;
  el.querySelector('.pn__title')!.textContent = spec.title;
  if (spec.width && !isMobile()) el.style.width = `${spec.width}px`;
  document.body.append(el);
  const body = el.querySelector('.pn__body') as HTMLElement;

  let cleanup: void | (() => void);
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey, true);
    document.removeEventListener('pointerdown', onOutside, true);
    if (typeof cleanup === 'function') cleanup();
    el.classList.add('is-leaving');
    window.setTimeout(() => el.remove(), 180);
    if (open?.el === el) open = null;
    back?.focus?.({ preventScroll: true });
    spec.onClose?.();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      e.preventDefault();
      close();
      return;
    }
    if (e.key !== 'Tab') return;
    const f = [...el.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea, select, [tabindex]:not([tabindex="-1"])')].filter((n) => n.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };
  const onOutside = (e: PointerEvent) => {
    if (!el.contains(e.target as Node)) close();
  };
  el.querySelector('.pn__close')!.addEventListener('click', close);
  cleanup = spec.render(body, close);

  // place: beside the anchor on desktop, else centred / bottom sheet
  if (!isMobile() && spec.anchor) {
    const r = spec.anchor.getBoundingClientRect();
    const w = el.offsetWidth, h = el.offsetHeight;
    let x = r.right + 16;
    if (x + w > window.innerWidth - 16) x = r.left - w - 16;
    x = Math.max(16, Math.min(window.innerWidth - w - 16, x));
    const y = Math.max(16, Math.min(window.innerHeight - h - 16, r.top + r.height / 2 - h / 2));
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.classList.add('is-anchored');
  }
  document.addEventListener('keydown', onKey, true);
  // a click that opened the panel must not close it straight away
  window.setTimeout(() => document.addEventListener('pointerdown', onOutside, true), 0);
  const firstField = el.querySelector<HTMLElement>('input, textarea, [data-autofocus]') ?? el.querySelector<HTMLElement>('.pn__body button, .pn__body a') ?? el.querySelector<HTMLElement>('.pn__close');
  firstField?.focus({ preventScroll: true });

  open = { el, close };
  return open;
}

export const currentPanel = () => open;
