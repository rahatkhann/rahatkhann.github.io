/**
 * The print-in: the room "prints" like a two-colour riso. Cheap by design (opacity + transform CSS
 * keyframes, no stroke-dash): every object group fades its ink in, staggered by its distance from the
 * bookcase, then its colour layer stamps in from a registration offset to its resting 1.4/1. After that
 * the name, tabs and footer fade in. Reduced motion: no print, just a fade (the welcome crossfades).
 */
import { reducedMotion } from '../motion';
import { SCENE_W } from './layout';

const html = document.documentElement;
const svgEl = () => document.querySelector<SVGSVGElement>('.room-svg');

/** Hide the room art + header until `playIntro()`. Call before the first paint of the room. */
export function holdIntro(): void {
  html.classList.add('is-intro-hold');
}

const MAX_STAGGER = 480; // ms: furthest object starts this much after the bookcase

export function playIntro(): void {
  const svg = svgEl();
  if (!svg || reducedMotion()) {
    html.classList.remove('is-intro-hold');
    return;
  }
  const scene = svg.querySelector('.scene');
  const units: SVGGraphicsElement[] = [];
  scene?.querySelectorAll<SVGGraphicsElement>(':scope > g').forEach((g) => {
    if (g.classList.contains('bookcase')) g.querySelectorAll<SVGGraphicsElement>(':scope > g').forEach((c) => units.push(c));
    else units.push(g);
  });
  // stagger by distance from the bookcase centre
  const centre = { x: SCENE_W / 2, y: 480 };
  let far = 1;
  const dist = units.map((u) => {
    const b = u.getBBox();
    const d = Math.hypot(b.x + b.width / 2 - centre.x, b.y + b.height / 2 - centre.y);
    far = Math.max(far, d);
    return d;
  });
  units.forEach((u, i) => {
    u.classList.add('pu');
    u.style.setProperty('--pd', `${Math.round((dist[i] / far) * MAX_STAGGER)}ms`);
  });
  svg.classList.add('is-printing');
  html.classList.remove('is-intro-hold');
  html.classList.add('is-intro-ui'); // header/footer wait, then fade in
  window.setTimeout(() => html.classList.remove('is-intro-ui'), 800);
  window.setTimeout(() => {
    svg.classList.remove('is-printing');
    units.forEach((u) => {
      u.classList.remove('pu');
      u.style.removeProperty('--pd');
    });
  }, 1700);
}
