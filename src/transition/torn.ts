/**
 * Torn-paper reveal. A paper-colored sheet is laid over the cover; a growing, displacement-filtered
 * hole (feTurbulence + feDisplacementMap) reveals the cover through a ragged edge. A second, lighter
 * sheet under it, torn slightly behind, forms the pale fibrous fringe.
 * (SVG mask on an SVG overlay: works everywhere, unlike mask:url() on HTML elements.)
 */
import gsap from 'gsap';
import { motion } from '../theme/tokens';

let uid = 0;
const NS = 'http://www.w3.org/2000/svg';

export interface Tear {
  tween: gsap.core.Tween;
  destroy(): void;
}

export function createTear(figure: HTMLElement, opts: { mobile: boolean }): Tear {
  const id = `tear${++uid}`;
  const W0 = figure.offsetWidth;
  const H0 = figure.offsetHeight;
  const pad = opts.mobile ? 36 : 64;
  const W = W0 + pad * 2;
  const H = H0 + pad * 2;
  const cx = W / 2;
  const cy = pad + H0 * 0.42; // grows from slightly above the cover's center
  const coarse = opts.mobile ? 56 : 112;
  const fine = opts.mobile ? 10 : 22;
  const rMax = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) * 1.12 + coarse;
  const maxX = Math.max(cx, W - cx);
  const maxY = Math.max(cy, H - cy);
  const rx = Math.max(rMax * 0.62, maxX / Math.sqrt(Math.max(0.1, 0.85 - (maxY / rMax) ** 2)));
  const ring = opts.mobile ? 8 : 14; // fringe width

  const filter = (fid: string, seed: number, k: number) => `
    <filter id="${fid}" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.018 0.026" numOctaves="4" seed="${seed}" result="n1"/>
      <feDisplacementMap in="SourceGraphic" in2="n1" scale="${coarse * k}" xChannelSelector="R" yChannelSelector="G" result="d1"/>
      <feTurbulence type="fractalNoise" baseFrequency="0.42" numOctaves="2" seed="${seed + 5}" result="n2"/>
      <feDisplacementMap in="d1" in2="n2" scale="${fine * k}" xChannelSelector="G" yChannelSelector="R"/>
    </filter>`;
  const mask = (mid: string, fid: string, cls: string) => `
    <mask id="${mid}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">
      <rect width="${W}" height="${H}" fill="#fff"/>
      <g filter="url(#${fid})"><g class="${cls}"><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${rMax}" fill="#000"/></g></g>
    </mask>`;

  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'tear');
  svg.setAttribute('width', String(W));
  svg.setAttribute('height', String(H));
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.style.left = `${-pad}px`;
  svg.style.top = `${-pad}px`;
  svg.innerHTML = `
    <defs>${filter(id + 'fa', 3, 1)}${filter(id + 'fb', 11, 0.85)}${mask(id + 'ma', id + 'fa', 'ga')}${mask(id + 'mb', id + 'fb', 'gb')}</defs>
    <rect width="${W}" height="${H}" style="fill:color-mix(in srgb, var(--c-paper-light), #fff 70%)" mask="url(#${id}mb)"/>
    <rect width="${W}" height="${H}" style="fill:var(--c-paper-light)" mask="url(#${id}ma)"/>`;
  figure.append(svg);

  const ga = svg.querySelector('.ga')!;
  const gb = svg.querySelector('.gb')!;
  const set = (g: Element, s: number) => g.setAttribute('transform', `translate(${cx} ${cy}) scale(${s}) translate(${-cx} ${-cy})`);
  const state = { p: 0 };
  const apply = () => {
    const rA = state.p * rMax;
    set(ga, Math.max(0.0001, state.p));
    set(gb, Math.max(0.0001, Math.max(0, rA - ring * Math.min(1, state.p * 6)) / rMax));
  };
  apply();
  const tween = gsap.to(state, {
    p: 1,
    duration: (opts.mobile ? motion.tearMs * 0.8 : motion.tearMs) / 1000,
    ease: 'power2.out',
    onUpdate: apply,
    paused: true,
  });
  return { tween, destroy: () => svg.remove() };
}
