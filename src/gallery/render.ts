import type { HomeData } from '../types';
import { RK_SVG } from '../frame/rk';
import { ICONS } from '../home/icons';
import { linkAttrs } from '../links';

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const symbols = {
  globe: '<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.8" ry="10"/><path d="M2 12h20M4 6.5q8 3 16 0M4 17.5q8-3 16 0"/>',
  list: '<path d="M3 5h18M3 12h18M3 19h18"/>',
  left: '<path d="M21 12H3m8-8-8 8 8 8"/>',
  right: '<path d="M3 12h18m-8-8 8 8-8 8"/>',
  arrow: '<path d="M5 19 19 5M6 5h13v13"/>',
};
export const icon = (name: keyof typeof symbols) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.65">${symbols[name]}</svg>`;

export function renderHome(d: HomeData) {
  const names = { github: 'GitHub', linkedin: 'LinkedIn', instagram: 'Instagram', email: 'Email' };
  const socials = (Object.keys(names) as Array<keyof typeof names>).map(key =>
    `<a href="${esc(d.links[key])}"${linkAttrs(d.links[key])} aria-label="${names[key]}" title="${names[key]}">${ICONS[key]}</a>`
  ).join('');
  return `<header class="mast">
    <a class="rk-logo" href="/" data-nav aria-label="Rahat Khan home">${RK_SVG}</a>
    <div class="identity">
      <a class="wordmark" href="/" data-nav>${esc(d.name).replace(/ (\S+)$/, ' <em>$1</em>')}</a>
      <p>Electrical &amp; Computer Engineering<span aria-hidden="true"> · </span><br>University of Southern California</p>
    </div>
    <nav class="directory glass-panel" aria-label="Portfolio">
      <a href="/?view=list" data-nav data-feature="all" hidden>Everything</a>
      <a href="/me/about" data-nav data-feature="about">About Me</a>
      <a href="/projects/" data-nav data-feature="project">Projects</a>
      <a href="/experience/" data-nav data-feature="experience">Experience</a>
      <a href="/blogs/" data-nav data-feature="blog">Blogs</a>
    </nav>
  </header>
  <main id="home-main" tabindex="-1">
    <section class="orbit" aria-label="Interactive portfolio">
      <div class="scene">
        <canvas tabindex="0" aria-label="Photo globe. Drag to rotate. Space pauses or resumes. Use arrows to browse and Enter to open." role="group"></canvas>
        <div class="spotlight" aria-hidden="true"></div>
      </div>
      <h1 class="visually-hidden">${esc(d.name)} — Portfolio</h1>
      <div class="browse" hidden></div>
      <div class="orbit-foot">
        <div class="place"><span>Los Angeles, CA</span><time></time></div>
        <span class="hint" aria-live="polite"></span>
      </div>
    </section>
    <section class="index" hidden></section>
    <nav class="mode" aria-label="View">
      <span class="glass-panel">
        <a data-nav href="/" aria-label="Globe" title="Globe">${icon('globe')}<span>Globe</span></a>
        <a data-nav href="/?view=list" aria-label="List" title="List">${icon('list')}<span>List</span></a>
      </span>
    </nav>
  </main>
  <div class="palette" hidden>
    <button class="palette-toggle" type="button" aria-label="Change color theme" title="Change color theme"
      aria-expanded="false" aria-controls="theme-options">
      <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <path d="M6 12h12M12 6v12"/>
      </svg>
    </button>
    <div id="theme-options" role="group" aria-label="Color theme" inert>
      <button type="button" data-color="red" title="Red" aria-label="Red"></button>
      <button type="button" data-color="blue" title="Blue" aria-label="Blue"></button>
      <button type="button" data-color="purple" title="Purple" aria-label="Purple"></button>
    </div>
  </div>
  <nav class="socials" aria-label="Social links">${socials}</nav>`;
}
