/**
 * The homepage, as an HTML string. Pure (no DOM): the pre-renderer writes it into dist/index.html so
 * "/" paints before any JS, and the client renders the same markup when it isn't there (dev, or
 * coming back from /room after landing elsewhere). Behaviour is attached by ./index.ts.
 *
 * Links to app routes carry `data-internal` (the client routes them without a reload). Rows carry
 * `data-pv-*` (the hover preview, ./preview.ts).
 */
import type { HomeData, HomeRow } from '../types';
import { RK_SVG } from '../frame/rk';
import { ICONS, RECORD, handArrow } from './icons';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ext = (href: string) => (/^https?:/.test(href) ? ' target="_blank" rel="noopener noreferrer"' : '');

const firstName = (name: string) => name.split(/\s+/)[0];

function pvAttrs(r: HomeRow): string {
  const p = r.preview;
  if (!p) return '';
  return ` data-pv-src="${esc(p.src)}" data-pv-kind="${p.kind}" data-pv-w="${p.w}" data-pv-h="${p.h}"`;
}

const thumb = (r: HomeRow) =>
  `<span class="hm-row__thumb" aria-hidden="true">${r.thumb ? `<img src="${esc(r.thumb)}" alt="" width="48" height="48" loading="lazy" decoding="async">` : ''}</span>`;

/** One table row (a link to the item's detail page). */
function rowHTML(r: HomeRow, cols: [string, string, string]): string {
  return `<li><a class="hm-row" href="${esc(r.route)}" data-internal${pvAttrs(r)}>${thumb(r)}<span class="hm-row__a"><span class="hm-row__title">${esc(cols[0])}</span></span><span class="hm-row__b">${esc(cols[1])}</span><span class="hm-row__c">${esc(cols[2])}</span></a></li>`;
}

function table(id: string, head: [string, string, string], rows: string[], label: string): string {
  if (!rows.length) return `<p class="hm-empty">Nothing here yet.</p>`;
  return `<div class="hm-table" data-previews id="${id}">
      <div class="hm-thead" aria-hidden="true"><span>${head[0]}</span><span>${head[1]}</span><span>${head[2]}</span></div>
      <ul class="hm-rows" aria-label="${esc(label)}">${rows.join('')}</ul>
    </div>`;
}

const secHead = (id: string, title: string, href: string, more: string) =>
  `<div class="hm-sec__head"><h2 id="${id}" class="hm-h2">${title}</h2><a class="hm-more" href="${esc(href)}" data-internal>${more} <span aria-hidden="true">→</span></a></div>`;

function featured(r: HomeRow): string {
  const links = r.links
    .map((l) => `<a href="${esc(l.url)}"${ext(l.url)}>${esc(l.label.replace(/^TODO:?\s*/, '') || 'Link')}${ext(l.url) ? ' <span aria-hidden="true">↗</span>' : ''}</a>`)
    .concat(`<a href="${esc(r.route)}" data-internal>Read more <span aria-hidden="true">→</span></a>`)
    .join('<span class="hm-dotsep" aria-hidden="true">·</span>');
  return `<article class="hm-feat">
        <a class="hm-feat__media" href="${esc(r.route)}" data-internal tabindex="-1" aria-hidden="true"><img src="${esc(r.cover.src)}" srcset="${esc(r.cover.srcset)}" sizes="(max-width: 719px) 92vw, 380px" width="${r.cover.width}" height="${r.cover.height}" alt="" loading="lazy" decoding="async"></a>
        <div class="hm-feat__body">
          <p class="hm-feat__when t-micro">${esc([r.context, r.when].filter(Boolean).join(' · '))}</p>
          <h3 class="hm-feat__title"><a href="${esc(r.route)}" data-internal>${esc(r.title)}</a></h3>
          <p class="hm-feat__line">${esc(r.line)}</p>
          ${r.tags.length ? `<ul class="hm-tags" aria-label="Tech used">${r.tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
          <p class="hm-feat__links">${links}</p>
        </div>
      </article>`;
}

/** Newest vlog: highest numeric year, else the first on the shelf. */
function latestVlog(v: HomeRow[]): HomeRow | null {
  if (!v.length) return null;
  const yr = (r: HomeRow) => parseInt(r.when, 10) || 0;
  return [...v].sort((a, b) => yr(b) - yr(a))[0];
}

const note = (cls: string, text: string, arrowCls: string) =>
  `<div class="hm-note ${cls}" aria-hidden="true"><span class="hm-note__t">${esc(text)}</span>${handArrow(arrowCls)}</div>`;

export function renderHome(d: HomeData): string {
  const nav: [string, string, boolean][] = [
    ['Projects', '#projects', false],
    ['Experience', '#experience', false],
    ['Vlogs', '#vlogs', false],
    ['Resume', d.resumeRoute ?? d.links.resumePdf, !!d.resumeRoute],
    ['Contact', '#contact', false],
  ];
  const navHTML = nav.map(([l, h, internal]) => `<li><a class="hm-nav__link" href="${esc(h)}"${internal ? ' data-internal' : ''}>${l}</a></li>`).join('');
  const p = d.portrait;
  const vlog = latestVlog(d.vlogs.filter((v) => !v.placeholder));
  // the calendar icon appears only once links.json has a booking link
  const icons = ([
    ['email', 'Email', d.links.email, 'Email Rahat'],
    ['linkedin', 'LinkedIn', d.links.linkedin, 'LinkedIn (opens in a new tab)'],
    ['github', 'GitHub', d.links.github, 'GitHub (opens in a new tab)'],
    ['instagram', 'Instagram', d.links.instagram, 'Instagram (opens in a new tab)'],
    ['calendar', 'Book a call', d.links.booking, 'Book a call on Google Calendar (opens in a new tab)'],
  ] as [keyof typeof ICONS, string, string, string][]).filter(([, , href]) => !!href);
  const realVlogs = d.vlogs.filter((v) => !v.placeholder);

  return `<header class="hm-head">
    <div class="hm-wrap hm-head__in">
      <a class="rk-logo" href="/" aria-label="${esc(d.name)}: home" aria-current="page">${RK_SVG}</a>
      <button type="button" class="hm-menu t-label" aria-expanded="false" aria-controls="hm-nav"><span class="hm-menu__bars" aria-hidden="true"></span>Menu</button>
      <div class="hm-nav" id="hm-nav">
        <nav aria-label="Homepage"><ul class="hm-nav__list t-label">${navHTML}</ul></nav>
        <div class="hm-sound" data-sound></div>
        <a class="hm-enterbtn t-label" href="/room" data-enter>Enter my room <span aria-hidden="true">→</span></a>
      </div>
    </div>
  </header>

  <main id="home-main" class="hm-main" tabindex="-1">
    <section class="hm-wrap hm-hero" aria-labelledby="hm-hello">
      <figure class="hm-portrait">
        <div class="hm-photo${p.placeholder ? ' is-placeholder' : ''}"><img src="${esc(p.src)}"${p.srcset ? ` srcset="${esc(p.srcset)}" sizes="(max-width: 719px) 70vw, 340px"` : ''} width="${p.w}" height="${p.h}" alt="${esc(p.alt)}" fetchpriority="high" decoding="async"></div>
        <figcaption class="hm-portrait__cap t-micro"><span>${esc(d.name)}</span>${d.nameAlt ? `<span lang="bn">${esc(d.nameAlt)}</span>` : ''}</figcaption>
      </figure>
      <div class="hm-intro">
        <p class="hm-kicker t-kicker"><span class="hm-dot" aria-hidden="true"></span><span data-greet>Hello, friend</span></p>
        <h1 id="hm-hello" class="hm-h1">${esc(d.headline || `Hello, friend. I’m ${firstName(d.name)}.`)}</h1>
        <div class="hm-bio">${d.bio.map((b) => `<p>${b}</p>`).join('')}</div>
        <dl class="hm-info">${d.info.map((r) => `<div class="hm-info__row"><dt>${esc(r.label)}</dt><dd>${r.html}</dd></div>`).join('')}</dl>
      </div>
    </section>

    <section class="hm-wrap hm-doorsec" aria-labelledby="hm-door-t">
      <a class="hm-doorcard" href="/room" data-enter>
        <span class="hm-doorcard__art"><img src="${esc(d.art.door)}" width="360" height="300" alt="" decoding="async"></span>
        <span class="hm-doorcard__text">
          <span id="hm-door-t" class="hm-doorcard__title">Step into my room</span>
          <span class="hm-doorcard__cap t-micro">an interactive corner of the internet</span>
        </span>
        <span class="hm-doorcard__go t-label" aria-hidden="true">Enter <span>→</span></span>
      </a>
      ${note('hm-note--door', 'come say hi', 'hm-arrow--door')}
    </section>

    <section class="hm-wrap hm-sec" id="projects" aria-labelledby="hm-proj-h">
      ${secHead('hm-proj-h', 'Things I’ve built', d.shelves.project, 'See all projects')}
      ${d.featured.length ? `<div class="hm-feats">${d.featured.map(featured).join('')}</div>` : ''}
      ${
        d.projects.length
          ? `<h3 class="hm-h3 t-label">More projects</h3>${table('hm-proj', ['Name', 'What', 'When'], d.projects.map((r) => rowHTML(r, [r.title, r.line, [r.context, r.when].filter(Boolean).join(' · ')])), 'More projects')}`
          : ''
      }
    </section>

    <section class="hm-wrap hm-sec" id="experience" aria-labelledby="hm-exp-h">
      ${secHead('hm-exp-h', 'Where I’ve worked', d.shelves.experience, 'View the shelf')}
      ${table('hm-exp', ['Where', 'Role', 'When'], d.experience.map((r) => rowHTML(r, [r.org, r.role, r.when])), 'Experience')}
    </section>

    <section class="hm-wrap hm-sec" id="vlogs" aria-labelledby="hm-vlog-h">
      ${secHead('hm-vlog-h', 'Vlogs', d.shelves.vlog, 'Watch on the shelf')}
      ${realVlogs.length ? table('hm-vlog', ['Title', 'About', 'Date'], realVlogs.map((r) => rowHTML(r, [r.title, r.line, r.when])), 'Vlogs') : '<p class="hm-empty">First vlogs coming soon. Stay tuned.</p>'}
    </section>

    <section class="hm-wrap hm-widgets" aria-label="Little things">
      <div class="hm-widget hm-widget--music">
        <p class="hm-label t-kicker"><span class="hm-dot" aria-hidden="true"></span><span data-music-label>Last played</span></p>
        <button type="button" class="hm-record" data-record aria-pressed="false" aria-label="Play music: ${esc(d.tracks[0] ?? '')}">
          ${RECORD}
          <span class="hm-record__text"><span class="hm-record__title" data-track>${esc(d.tracks[0] ?? '')}</span><span class="hm-record__hint t-micro" data-record-hint>Play</span></span>
        </button>
        ${note('hm-note--record', 'give it a spin', 'hm-arrow--record')}
      </div>
      <div class="hm-widget">
        <p class="hm-label t-kicker"><span class="hm-dot" aria-hidden="true"></span>Latest vlog</p>
        ${vlog ? `<a class="hm-widget__title" href="${esc(vlog.route)}" data-internal>${esc(vlog.title)}</a><p class="hm-widget__meta">${esc(vlog.when)}</p>` : '<p class="hm-widget__meta">Coming soon.</p>'}
      </div>
      <div class="hm-widget">
        <p class="hm-label t-kicker"><span class="hm-dot" aria-hidden="true"></span>Currently</p>
        <p class="hm-widget__text">${d.currently}</p>
      </div>
    </section>
  </main>

  <footer class="hm-foot" id="contact" aria-labelledby="hm-hi">
    <div class="hm-wrap">
      <h2 id="hm-hi" class="hm-h2 hm-foot__hi">${esc(d.sayHiHeading || 'Say hi.')}</h2>
      <p class="hm-foot__line">${d.sayHi}</p>
      <ul class="hm-icons">${icons
        .map(([k, tip, href, aria]) => `<li><a class="hm-iconlink" href="${esc(href)}"${ext(href)} aria-label="${esc(aria)}" data-tip="${esc(tip)}">${ICONS[k]}</a></li>`)
        .join('')}</ul>
      <div class="hm-foot__bottom">
        <p class="t-micro">© ${d.year} ${esc(d.name)}</p>
        <div class="hm-foot__links">
          <button type="button" class="hm-textbtn t-micro" data-guide>Room guide</button>
          <button type="button" class="hm-textbtn t-micro" data-listall>List all</button>
          <span class="hm-sound" data-sound></span>
        </div>
      </div>
    </div>
  </footer>`;
}
