import { bindJournal } from './journal';
/** Builds the detail layer DOM for an item. Pure DOM; no animation here. */
import { content, items } from '../content';
import type { Item, ImageSet } from '../types';
import { photo } from '../gallery/photos';
import { opensNewTab } from '../links';

export interface DetailView {
  item: Item;
  el: HTMLElement;
  hero: HTMLElement;
  kicker: HTMLElement;
  title: HTMLElement;
  meta: HTMLElement | null;
  desc: HTMLElement;
  credit: HTMLElement | null;
  extra: HTMLElement | null;
  actions: HTMLElement;
  figure: HTMLElement;
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Keep hyphenated words whole (the big title would otherwise break "Aim-" / "Assist"). */
const nobr = (html: string) => html.replace(/([^\s<>]+-[^\s<>]+)/g, '<span class="nobr">$1</span>');

function section(label: string, inner: string, cls = ''): string {
  return `<section class="dsec ${cls}"><h2 class="dsec__label t-micro">${esc(label)}</h2><div class="dsec__body">${inner}</div></section>`;
}

function imgTag(set: ImageSet, alt: string, sizes: string, lazy = true): string {
  if (!set.src) return '';
  return `<img src="${esc(set.src)}"${set.srcset ? ` srcset="${esc(set.srcset)}" sizes="${sizes}"` : ''} width="${set.width}" height="${set.height}" alt="${esc(alt)}"${lazy ? ' loading="lazy"' : ''} decoding="async">`;
}

function primary(item: Item): { label: string; url: string } | null {
  const { links } = content;
  if (item.layout === 'resume') return { label: 'Download resume', url: links.resumePdf };
  if (item.layout === 'contact') return { label: 'Email me', url: links.email };
  if (item.type === 'vlog') {
    const url = item.youtubeUrl ?? item.primaryLink?.url;
    return url ? { label: 'Watch the vlog', url } : null;
  }
  return item.primaryLink ?? null;
}

function embed(item: Item): string {
  if (!item.youtubeId) return '';
  const poster = item.cover?.src
    ? imgTag(item.cover, item.alt ?? item.title, '(min-width: 720px) 34rem, 90vw')
    : `<img src="https://i.ytimg.com/vi/${esc(item.youtubeId)}/hqdefault.jpg" alt="" loading="lazy" decoding="async">`;
  return section(
    'Watch',
    `<div class="yt" data-yt="${esc(item.youtubeId)}"><button class="yt__btn" type="button" aria-label="Play video: ${esc(item.title)}">${poster}<span class="yt__play" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg></span></button></div>`,
    'dsec--embed',
  );
}

function list(label: string, entries: string[], cls = ''): string {
  if (!entries.length) return '';
  return section(label, `<ul class="rule-list">${entries.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>`, cls);
}

/** The Markdown body as editorial sections: each `## Heading` becomes a section labelled with it. */
function bodySections(html: string): string {
  if (!html.trim()) return '';
  const parts = html.split(/<h2[^>]*>([\s\S]*?)<\/h2>/);
  const out: string[] = [];
  const lead = parts[0].trim();
  if (lead) out.push(section('Notes', `<div class="prose">${lead}</div>`));
  for (let i = 1; i < parts.length; i += 2) {
    const label = parts[i].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim();
    const inner = (parts[i + 1] ?? '').trim();
    if (inner) out.push(section(label, `<div class="prose">${inner}</div>`));
  }
  return out.join('');
}

function timeline(entries: NonNullable<Item['timeline']>): string {
  return `<ol class="timeline">${entries
    .map(
      (t) =>
        `<li><span class="t-micro timeline__years">${esc(t.years)}</span><span class="timeline__title">${esc(t.title)}</span>${t.org ? `<span class="timeline__org">${esc(t.org)}</span>` : ''}${t.note ? `<span class="timeline__note">${esc(t.note)}</span>` : ''}</li>`,
    )
    .join('')}</ol>`;
}

function gallery(item: Item): string {
  if (!item.galleryOut?.length) return '';
  const figures = item.galleryOut.map(
    (g) => `<figure>${imgTag(g, g.alt, '(min-width: 720px) 60vw, 90vw')}${g.caption ? `<figcaption>${esc(g.caption)}</figcaption>` : ''}</figure>`,
  );
  return section('Photos', `<div class="gallery">${figures.join('')}</div>`);
}

function sections(item: Item): string {
  if (item.type === 'blog') return gallery(item);
  const out: string[] = [];
  const body = bodySections(item.bodyHtml);
  if (item.type === 'vlog') out.push(embed(item));
  switch (item.layout) {
    case 'about':
      {
        out.push(section('Bio', `<div class="prose">${(content.site.bioHtml ?? []).map((p) => `<p>${p}</p>`).join('')}</div>`));
      }
      if (content.site.currently) out.push(section('Currently', `<p class="detail__plain">${esc(content.site.currently)}</p>`));
      out.push(list("What I'm into", item.interests ?? []));
      if (item.lookingFor) out.push(section("What I'm looking for", `<p class="detail__plain">${esc(item.lookingFor)}</p>`));
      out.push(body);
      break;
    case 'resume':
      if (item.timeline?.length) {
        // one section per group (Education, Experience, Projects), in the order they first appear
        const groups = [...new Set(item.timeline.map((t) => t.group || 'Timeline'))];
        for (const g of groups) out.push(section(g, timeline(item.timeline.filter((t) => (t.group || 'Timeline') === g))));
      }
      if (item.skills?.length)
        out.push(
          section(
            'Skills',
            `<dl class="skills">${item.skills.map((k) => `<div class="skills__row"><dt class="t-micro">${esc(k.label)}</dt><dd>${k.items.map(esc).join('<span class="skills__dot" aria-hidden="true"> · </span>')}</dd></div>`).join('')}</dl>`,
          ),
        );
      out.push(body);
      break;
    case 'contact':
      out.push(body);
      break;
    default:
      out.push(body);
      out.push(list('Tech used', item.tags, 'dsec--tags'));
      out.push(list('What I learned', item.learned ?? []));
      out.push(gallery(item));
  }
  return out.join('');
}

/** Bookcase order: shelf by shelf (site.json shelves), then each shelf's own order. */
const shelfOrder = (): Item[] => {
  const rank = new Map(content.site.shelves.map((s, i) => [s.type, i]));
  return [...items].sort((a, b) => (rank.get(a.type) ?? 9) - (rank.get(b.type) ?? 9) || a.order - b.order || a.id.localeCompare(b.id));
};

/** The next tape: along its own shelf, then on to the next shelf (wrapping round the bookcase). */
export function nextItem(item: Item): Item {
  const list = shelfOrder();
  const i = list.findIndex((x) => x.id === item.id);
  return list[(i + 1) % list.length];
}

export function renderDetail(item: Item): DetailView {
  const el = document.createElement('article');
  el.className = `detail detail--${item.layout ?? 'default'}`;
  el.dataset.id = item.id;
  if (item.type === 'blog') el.classList.add('blog');
  const p = primary(item);
  const { links } = content;
  const contactLinks =
    item.layout === 'contact'
      ? `<ul class="bigLinks">${[
          ['Email', links.email.replace(/^mailto:/, ''), links.email],
          ['LinkedIn', 'LinkedIn', links.linkedin],
          ['GitHub', 'GitHub', links.github],
          ['Instagram', 'Instagram', links.instagram],
        ]
          .filter(([, , url]) => !!url)
          .map(([l, text, url]) => `<li><a href="${esc(url)}" aria-label="${esc(l)}">${esc(text)}</a></li>`)
          .join('')}</ul>`
      : '';
  const secondary = (item.secondaryLinks ?? [])
    .map((l) => `<li><a href="${esc(l.url)}">${esc(l.label)}</a></li>`)
    .join('');
  const next = nextItem(item);

  el.innerHTML = `
  <div class="detail__hero">
    <div class="detail__text">
      <p class="t-kicker detail__kicker">${esc(item.kicker)}</p>
      <h1 class="detail__title" tabindex="-1">${nobr(esc(item.title))}</h1>
      ${item.meta?.length ? `<p class="t-micro detail__meta">${nobr(esc(item.meta.join(' / ')))}</p>` : ''}
      <p class="detail__desc">${esc(item.description)}</p>
      ${item.type === 'blog' ? `<div class="prose">${item.bodyHtml}</div>` : ''}
      ${item.credit ? `<p class="detail__credit">${esc(item.credit)}</p>` : ''}
      ${contactLinks ? `<div class="detail__extra">${contactLinks}</div>` : ''}
      <div class="detail__actions">
        ${p ? `<a class="btn-outline btn-outline--accent" href="${esc(p.url)}">${esc(p.label)}</a>` : ''}
        ${item.layout === 'contact' && links.booking ? `<a class="btn-outline" href="${esc(links.booking)}">Book a meeting</a>` : ''}
        ${secondary ? `<ul class="detail__links">${secondary}</ul>` : ''}
      </div>
    </div>
    <figure class="detail__figure"><img src="${photo(item)}" alt="${item.id === 'about' ? esc(content.site.portrait?.alt ?? item.title) : item.type === 'blog' ? esc(item.alt ?? '') : ''}">
      ${item.id === 'artemis' ? `<figcaption class="photo-credit">Archery study · <a href="https://commons.wikimedia.org/wiki/File:Archery_Arrows_in_Paper_Target.jpg">Jack Soley</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a> · cropped</figcaption>` : ''}
    </figure>
  </div>
  <div class="detail__rest">
    ${sections(item)}
    <a class="detail__next" href="${esc(next.route)}" data-next="${esc(next.id)}"><span class="t-micro">${next.type === 'blog' ? esc(next.kicker) : 'Up next'}</span><span class="detail__nextTitle">${esc(next.title)} <span aria-hidden="true">&rarr;</span></span></a>
  </div>`;

  // Include links from Markdown and photo credits as well as the action buttons.
  for (const link of el.querySelectorAll<HTMLAnchorElement>('a[href]')) {
    if (item.type === 'blog' && link.getAttribute('href')?.startsWith('/projects/')) link.dataset.nav = '';
    if (!opensNewTab(link.getAttribute('href')!)) continue;
    link.target = '_blank';
    link.relList.add('noopener', 'noreferrer');
  }
  if (item.type === 'project') bindJournal(el, item.id);

  // lite YouTube: no third-party JS until click
  el.querySelector<HTMLElement>('.yt')?.addEventListener('click', (e) => {
    const box = e.currentTarget as HTMLElement;
    if (box.querySelector('iframe')) return;
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(box.dataset.yt!)}?autoplay=1&rel=0`;
    f.title = item.title;
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    box.replaceChildren(f);
    f.focus();
  });

  const q = <T extends HTMLElement>(s: string) => el.querySelector<T>(s);
  return {
    item,
    el,
    hero: q('.detail__hero')!,
    kicker: q('.detail__kicker')!,
    title: q('.detail__title')!,
    meta: q('.detail__meta'),
    desc: q('.detail__desc')!,
    credit: q('.detail__credit'),
    extra: q('.detail__extra'),
    actions: q('.detail__actions')!,
    figure: q('.detail__figure')!,
  };
}
