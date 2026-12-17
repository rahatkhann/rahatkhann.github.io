import { ICONS } from './icons';
/**
 * The homepage intro, as an HTML string. Pure (no DOM): the pre-renderer writes it into
 * dist/index.html so "/" paints before any JS, and the client renders the same markup when it isn't
 * there (dev). Behaviour is attached by ./index.ts. The bookcase follows as its own full-screen
 * section (#main, src/shelf).
 *
 * Links to app routes carry `data-internal` (the client routes them without a reload).
 */
import type { HomeData } from '../types';
import { RK_SVG } from '../frame/rk';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const firstName = (name: string) => name.split(/\s+/)[0];

export function renderHome(d: HomeData): string {
  const nav: [string, string, boolean][] = [
    ['Projects', d.shelves.project, true],
    ['Experience', d.shelves.experience, true],
    ['Resume', d.resumeRoute ?? d.links.resumePdf, !!d.resumeRoute],
    ['Contact', d.contactRoute ?? d.links.email, !!d.contactRoute],
  ];
  const navHTML = nav.map(([l, h, internal]) => `<li><a class="hm-nav__link" href="${esc(h)}"${internal ? ' data-internal' : ''}>${l}</a></li>`).join('');
  const p = d.portrait;
  const names = { github: 'GitHub', linkedin: 'LinkedIn', instagram: 'Instagram', email: 'Email' };
  const socials = (Object.keys(names) as Array<keyof typeof names>).map(key =>
    `<a href="${esc(d.links[key])}" aria-label="${names[key]}" title="${names[key]}">${ICONS[key]}</a>`
  ).join('');

  return `<header class="hm-head">
    <div class="hm-wrap hm-head__in">
      <a class="rk-logo" href="/" aria-label="${esc(d.name)}: home" aria-current="page">${RK_SVG}</a>
      <button type="button" class="hm-menu t-label" aria-expanded="false" aria-controls="hm-nav"><span class="hm-menu__bars" aria-hidden="true"></span>Menu</button>
      <div class="hm-nav" id="hm-nav">
        <nav aria-label="Homepage"><ul class="hm-nav__list t-label">${navHTML}</ul></nav>
      </div>
      <nav class="hm-socials" aria-label="Social links">${socials}</nav>
    </div>
  </header>

  <main id="home-main" class="hm-main" tabindex="-1">
    <section class="hm-wrap hm-hero" aria-labelledby="hm-hello">
      <figure class="hm-portrait">
        <div class="hm-photo${p.placeholder ? ' is-placeholder' : ''}"><img src="${esc(p.src)}"${p.srcset ? ` srcset="${esc(p.srcset)}" sizes="(max-width: 719px) 70vw, 340px"` : ''} width="${p.w}" height="${p.h}" alt="${esc(p.alt)}" fetchpriority="high" decoding="async"></div>
        <figcaption class="hm-portrait__cap t-micro"><span>${esc(d.name)}</span>${d.nameAlt ? `<span lang="bn">${esc(d.nameAlt)}</span>` : ''}</figcaption>
      </figure>
      <div class="hm-intro">
        <h1 id="hm-hello" class="hm-h1">${esc(d.headline || `Hi, I’m ${firstName(d.name)}.`)}</h1>
        <div class="hm-bio">${d.bio.map((b) => `<p>${b}</p>`).join('')}</div>
      </div>
    </section>
    <a class="hm-down t-label" href="${esc(d.shelves.start)}" data-internal>The bookshelf <span aria-hidden="true">↓</span></a>
  </main>`;
}
