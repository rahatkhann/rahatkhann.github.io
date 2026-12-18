/**
 * Runs after `vite build`. Takes dist/index.html as a template and writes a real HTML file per route
 * (dist/<segment>/<id>/index.html) with per-route <title>/meta/OG, a <noscript> fallback, plus
 * 404.html (SPA fallback), sitemap.xml, robots.txt and .nojekyll.
 * "/" is the homepage, written out as real HTML (src/home/render.ts) so it paints before any JS.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Content, HomeData, Item } from '../src/types';
import { renderHome } from '../src/gallery/render';
import { linkAttrs } from '../src/links';
import { shelfRoute } from '../src/routes';
import { plainMd } from './content/home';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const dist = (...p: string[]) => join(ROOT, 'dist', ...p);
const content = JSON.parse(readFileSync(join(ROOT, 'src/generated/content.json'), 'utf8')) as Content;
const { site, links, items } = content;
const template = readFileSync(dist('index.html'), 'utf8');
const homeData = JSON.parse(readFileSync(join(ROOT, 'src/generated/home.json'), 'utf8')) as HomeData;

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const base = site.url.replace(/\/+$/, '');
const abs = (p: string) => (/^https?:/.test(p) ? p : base + (p.startsWith('/') ? p : '/' + p));
/**
 * "/generated/og/site.jpg" → "/generated/og/site.jpg?v=<content hash>". Link previews (iMessage, Slack, …)
 * and browsers' tab icons are cached by URL for a long time; a new picture under the same name would
 * keep showing the old one. The hash changes only when the file does.
 */
const versioned = (p: string) => {
  const f = join(ROOT, 'public', p.replace(/^\//, ''));
  if (!existsSync(f)) return p;
  return `${p}?v=${createHash('sha1').update(readFileSync(f)).digest('hex').slice(0, 10)}`;
};
const SITE_OG = '/generated/og/site.jpg';
const trim = (s: string, n = 200) => {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : t;
};

interface Page {
  path: string; // '/' or '/projects/artemis'
  title: string;
  description: string;
  image: string;
  type: 'website' | 'article';
  jsonLd?: object;
}

const homeDesc = trim(site.seoDescription || plainMd(site.bio.join(' ')), 260);
const pages: Page[] = [
  {
    path: '/',
    title: site.name,
    description: homeDesc,
    image: abs(versioned(SITE_OG)),
    type: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Person',
      name: site.name,
      url: base + '/',
      description: homeDesc,
      jobTitle: 'Student, Electrical & Computer Engineering',
      alumniOf: { '@type': 'CollegeOrUniversity', name: 'University of Southern California' },
      address: site.location,
      sameAs: [links.github, links.linkedin, links.instagram].filter((u) => u && !/TODO/.test(u)),
    },
  },
  ...site.shelves.filter(s => s.type === 'project' || s.type === 'experience').map((s): Page => ({
    path: s.type === 'project' ? '/projects/' : '/experience/',
    title: `${s.label} — ${site.name}`,
    description: trim(s.description),
    image: abs(versioned(SITE_OG)),
    type: 'website',
  })),
  ...site.shelves.map(
    (s): Page => ({
      path: shelfRoute(s.type),
      title: `${s.label} — ${site.name}`,
      description: trim(`${s.label}: ${items.filter((i) => i.type === s.type).map((i) => i.title).join(', ')}. ${s.description}`),
      image: abs(versioned(SITE_OG)),
      type: 'website',
    }),
  ),
  ...items.map(
    (it: Item): Page => ({
      path: it.route,
      title: `${it.title} — ${site.name}`,
      description: trim(it.description || it.subtitle),
      image: abs(versioned(it.og || SITE_OG)),
      type: 'article',
    }),
  ),
];

function metaBlock(p: Page): string {
  const url = abs(p.path === '/' ? '/' : p.path);
  const lines = [
    `<title>${esc(p.title)}</title>`,
    `<meta name="description" content="${esc(p.description)}" />`,
    `<link rel="canonical" href="${esc(url)}" />`,
    `<meta property="og:site_name" content="${esc(site.name)}" />`,
    `<meta property="og:title" content="${esc(p.title)}" />`,
    `<meta property="og:description" content="${esc(p.description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:type" content="${p.type}" />`,
    `<meta property="og:image" content="${esc(p.image)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${esc(p.title)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ];
  if (p.jsonLd) lines.push(`<script type="application/ld+json">${JSON.stringify(p.jsonLd).replace(/</g, '\\u003c')}</script>`);
  return lines.join('\n    ');
}

function noscript(p: Page): string {
  const shelvesList = site.shelves.map((s) => `<li><a href="${esc(shelfRoute(s.type))}">${esc(s.label)}</a></li>`).join('');
  const list = items.map((i) => `<li><a href="${esc(i.route)}">${esc(i.title)}</a> — ${esc(i.summary)}</li>`).join('');
  const ext = [
    ['GitHub', links.github],
    ['LinkedIn', links.linkedin],
    ['Instagram', links.instagram],
    ['Email', links.email],
    ['Book a call', links.booking],
    ['Resume (PDF)', links.resumePdf],
  ]
    .filter(([, u]) => !!u)
    .map(([l, u]) => `<a href="${esc(u)}"${linkAttrs(u)}>${l}</a>`)
    .join(' · ');
  return `<noscript>
      <div style="max-width:40rem;margin:6rem auto 2rem;padding:0 1rem;font-family:Georgia,serif;line-height:1.5;color:#f1effb;position:relative;z-index:50;background:#090a13">
        <h1>${esc(p.path === '/' ? site.name : p.title)}</h1>
        <p>${esc(p.description)}</p>
        <p>${ext}</p>
        <h2>Sections</h2>
        <ul>${shelvesList}</ul>
        <h2>The collection</h2>
        <ul>${list}</ul>
        <p>This site is best viewed with JavaScript enabled.</p>
      </div>
    </noscript>`;
}

/** The page shell with versioned icon URLs (see versioned()). */
const shell = template.replace(/(href=")(\/generated\/icons\/[^"?]+)(")/g, (_m, a: string, href: string, b: string) => a + versioned(href) + b);

function render(p: Page, opts: { home?: boolean } = {}): string {
  let html = shell.replace(/<!-- meta:start[\s\S]*?<!-- meta:end -->/, `<!-- meta:start -->\n    ${metaBlock(p)}\n    <!-- meta:end -->`);
  for (const marker of ['<!-- prerender:noscript -->', '<!-- prerender:home -->', '<div id="home" class="home" hidden>', '<html lang="en">'])
    if (!html.includes(marker)) throw new Error(`prerender: "${marker}" missing from dist/index.html`);
  if (opts.home) {
    // the homepage is real HTML (no noscript fallback needed); the app shell stays hidden until used
    html = html
      .replace('<html lang="en">', '<html lang="en" data-view="home">')
      .replace('<div id="home" class="home" hidden>', '<div id="home" class="home">')
      .replace('<!-- prerender:home -->', () => renderHome(homeData))
      .replace('<!-- prerender:noscript -->', () => noscript(p));
  } else html = html.replace('<!-- prerender:home -->', '').replace('<!-- prerender:noscript -->', () => noscript(p));
  return html;
}

function write(rel: string, data: string) {
  const f = dist(rel);
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, data);
}

for (const p of pages) {
  write(p.path === '/' ? 'index.html' : `${p.path.replace(/^\/|\/$/g, '')}/index.html`, render(p, { home: p.path === '/' }));
}
// SPA fallback: the empty shell; the client resolves the real path (unknown paths land on the homepage).
write('404.html', render(pages[0]));

const today = new Date().toISOString().slice(0, 10);
write(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    pages
      .filter((p) => !p.path.startsWith('/shelf/')) // keep legacy shelf links available without indexing them
      .map((p) => `  <url><loc>${esc(abs(p.path))}</loc><lastmod>${today}</lastmod></url>`).join('\n') +
    `\n</urlset>\n`,
);
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${base}/sitemap.xml\n`);
write('.nojekyll', '');
console.log(`prerender: ${pages.length} pages + 404.html, sitemap.xml, robots.txt, .nojekyll`);
