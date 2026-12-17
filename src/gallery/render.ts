import type { HomeData } from '../types';
import { ICONS } from '../home/icons';

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const symbols = {
  all: '<path fill="currentColor" stroke="none" d="M2 2h8v8H2zM14 2h8v8h-8zM2 14h8v8H2zM14 14h8v8h-8z"/>',
  globe: '<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.8" ry="10"/><path d="M2 12h20M4 6.5q8 3 16 0M4 17.5q8-3 16 0"/>',
  list: '<path d="M3 5h18M3 12h18M3 19h18"/>',
  pause: '<path stroke-width="3" d="M8 4v16m8-16v16"/>',
  play: '<path fill="currentColor" d="M6 4l14 8-14 8z"/>',
  left: '<path d="M21 12H3m8-8-8 8 8 8"/>',
  right: '<path d="M3 12h18m-8-8 8 8-8 8"/>',
  arrow: '<path d="M5 19 19 5M6 5h13v13"/>',
  close: '<path d="m4 4 16 16M20 4 4 20"/>',
};
export const icon = (name: keyof typeof symbols) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.65">${symbols[name]}</svg>`;

export function renderHome(d: HomeData) {
  const names = { github: 'GitHub', linkedin: 'LinkedIn', instagram: 'Instagram', email: 'Email' };
  const socials = (Object.keys(names) as Array<keyof typeof names>).map(key =>
    `<a href="${esc(d.links[key])}" aria-label="${names[key]}" title="${names[key]}">${ICONS[key]}</a>`
  ).join('');
  return `<header class="mast">
    <div class="identity">
      <a class="wordmark" href="/" data-nav>${esc(d.name)}</a>
      <p>Electrical &amp; Computer Engineering<br>University of Southern California</p>
    </div>
    <div class="quick">
      <nav class="socials" aria-label="Social links">${socials}</nav>
      <a class="everything" data-nav href="/?view=list">${icon('all')}Everything</a>
    </div>
  </header>
  <main id="home-main" tabindex="-1">
    <section class="orbit" aria-label="Interactive portfolio">
      <div class="scene">
        <canvas tabindex="0" aria-label="Photo globe. Drag to rotate, use arrows to browse, Enter to open." role="group"></canvas>
        <div class="spotlight" aria-hidden="true"></div>
      </div>
      <h1 class="visually-hidden">${esc(d.name)} — Portfolio</h1>
      <div class="caption"></div>
      <nav class="directory" aria-label="Portfolio">
        <a href="/projects/" data-nav data-feature="project">Projects</a>
        <a href="/experience/" data-nav data-feature="experience">Experience</a>
        <a href="/me/about" data-nav data-feature="about">About me</a>
        <a href="/me/resume" data-nav data-feature="resume">Resume ${icon('arrow')}</a>
      </nav>
      <div class="browse" hidden></div>
      <div class="orbit-foot">
        <div class="place"><span>Los Angeles, CA</span><time></time></div>
        <div class="controls">
          <button type="button" class="pause" aria-label="Pause rotation">${icon('pause')}</button>
          <span class="hint">Drag to rotate</span>
        </div>
      </div>
    </section>
    <section class="index" hidden></section>
    <nav class="mode" aria-label="View">
      <a data-nav href="/">${icon('globe')}Globe</a>
      <a data-nav href="/?view=list">${icon('list')}List</a>
    </nav>
  </main>`;
}
