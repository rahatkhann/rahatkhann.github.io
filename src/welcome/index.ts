/**
 * The welcome screen: cream paper, "Hello, friend.", a closed door. Enter / click / tap swings the door
 * open (CSS 3D), the camera moves through the doorway and the room prints in (room/intro.ts).
 * Shown once per session, never on deep links. Preloads the room's art while it waits.
 */
import gsap from 'gsap';
import './welcome.css';
import { GRAIN_HTML } from '../room/art/defs';
import { content } from '../content';
import { reducedMotion } from '../motion';
import { doorHTML } from './door';

const KEY = 'rk-welcomed';
export const welcomed = (): boolean => {
  try {
    return sessionStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};
export const markWelcomed = (): void => {
  try {
    sessionStorage.setItem(KEY, '1');
  } catch {
    /* private mode: it just shows again next load */
  }
};

/** Warm the caches the room and shelves need while the visitor reads the welcome. */
function preload(): void {
  void document.fonts?.ready;
  const urls = content.items.map((i) => i.cover?.src).filter(Boolean) as string[];
  const go = () => urls.forEach((u) => (new Image().src = u));
  'requestIdleCallback' in window ? (window as any).requestIdleCallback(go, { timeout: 1500 }) : setTimeout(go, 300);
}

/**
 * Mount the welcome. `onEnter` fires when the room should start printing in (door is open and the
 * camera is passing through); the returned promise resolves once the welcome is gone.
 */
export function showWelcome(onEnter: () => void): Promise<void> {
  const touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
  const root = document.createElement('section');
  root.className = 'welcome';
  root.setAttribute('aria-label', 'Welcome');
  root.innerHTML = `${doorHTML()}${GRAIN_HTML}
    <div class="wd-copy">
      <h1 class="wd-hello">Hello, friend.</h1>
      <p class="wd-sub">Welcome to my website.</p>
      <button type="button" class="wd-enter" aria-label="Come in: enter the room"><span class="wd-enter__t">${touch ? 'Tap to come in' : 'Press Enter to come in'}</span></button>
    </div>
    <button type="button" class="wd-skip">Skip</button>`;
  document.body.append(root);
  const shell = ['frame-header', 'main', 'frame-footer'].map((id) => document.getElementById(id)!);
  shell.forEach((e) => (e.inert = true));
  preload();

  const door = root.querySelector<HTMLElement>('.wd-door')!;
  const leaf = root.querySelector<HTMLElement>('.wd-leaf')!;
  const copy = root.querySelector<HTMLElement>('.wd-copy')!;
  const enter = root.querySelector<HTMLButtonElement>('.wd-enter')!;
  const skip = root.querySelector<HTMLButtonElement>('.wd-skip')!;
  enter.focus({ preventScroll: true });

  return new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      root.remove();
      shell.forEach((e) => (e.inert = false));
      markWelcomed();
      document.removeEventListener('keydown', onKey);
      resolve();
    };
    const go = (fast: boolean) => {
      if (done) return;
      done = true;
      root.classList.add('is-leaving');
      root.style.pointerEvents = 'none';
      document.removeEventListener('keydown', onKey);
      if (fast || reducedMotion()) {
        onEnter();
        gsap.to(root, { opacity: 0, duration: reducedMotion() ? 0.3 : 0.4, ease: 'power1.out', onComplete: finish });
        return;
      }
      const tl = gsap.timeline({ onComplete: finish });
      tl.to(copy, { opacity: 0, y: 14, duration: 0.35, ease: 'power2.out' }, 0)
        .to(skip, { opacity: 0, duration: 0.2 }, 0)
        // the door swings away from us on its left hinge
        .fromTo(leaf, { rotateY: 0 }, { rotateY: 78, transformPerspective: 1100, transformOrigin: '29% 50%', duration: 1.05, ease: 'power3.inOut' }, 0.1)
        // the camera moves through the doorway
        .to(door, { scale: 9, transformOrigin: '50% 50.7%', duration: 1.05, ease: 'power3.in' }, 0.95)
        .add(onEnter, 1.55)
        .to(root, { opacity: 0, duration: 0.5, ease: 'power1.out' }, 1.6);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && document.activeElement !== skip) {
        e.preventDefault();
        go(false);
      } else if (e.key === 'Escape') go(true);
    };
    document.addEventListener('keydown', onKey);
    enter.addEventListener('click', (e) => {
      e.stopPropagation();
      go(false);
    });
    root.addEventListener('click', (e) => {
      if (!(e.target as Element).closest('.wd-skip')) go(false);
    });
    skip.addEventListener('click', () => go(true));
  });
}
