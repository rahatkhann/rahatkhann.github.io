/** Builds the detail layer DOM for an item. Pure DOM; no animation here. */
import { content, items } from '../content';
import type { Item, ImageSet } from '../types';
import { renderCoverFace, coverAspect } from '../tape';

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

const isExternal = (url: string) => /^https?:\/\//i.test(url);
const linkAttrs = (url: string) => (isExternal(url) ? ' target="_blank" rel="noopener noreferrer"' : '');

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
  if (item.layout === 'contact') return { label: 'Book a meeting', url: links.booking };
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

function sections(item: Item): string {
  const out: string[] = [];
  const body = item.bodyHtml ? section('Notes', `<div class="prose">${item.bodyHtml}</div>`) : '';
  if (item.type === 'vlog') out.push(embed(item));
  switch (item.layout) {
    case 'about':
      out.push(section('Bio', `<div class="prose">${(content.site.bioHtml ?? []).map((p) => `<p>${p}</p>`).join('')}</div>`));
      if (content.site.currently) out.push(section('Currently', `<p class="detail__plain">${esc(content.site.currently)}</p>`));
      out.push(list('Interests', item.interests ?? []));
      if (item.lookingFor) out.push(section("What I'm looking for", `<p class="detail__plain">${esc(item.lookingFor)}</p>`));
      out.push(body);
      break;
    case 'resume':
      if (item.timeline?.length)
        out.push(
          section(
            'Timeline',
            `<ol class="timeline">${item.timeline
              .map(
                (t) =>
                  `<li><span class="t-micro timeline__years">${esc(t.years)}</span><span class="timeline__title">${esc(t.title)}</span><span class="timeline__org">${esc(t.org)}</span>${t.note ? `<span class="timeline__note">${esc(t.note)}</span>` : ''}</li>`,
              )
              .join('')}</ol>`,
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
      if (item.galleryOut?.length)
        out.push(
          section(
            'Gallery',
            `<div class="gallery">${item.galleryOut
              .map(
                (g) =>
                  `<figure>${imgTag(g, g.alt, '(min-width: 720px) 40vw, 90vw')}${g.caption ? `<figcaption>${esc(g.caption)}</figcaption>` : ''}</figure>`,
              )
              .join('')}</div>`,
          ),
        );
  }
  return out.join('');
}

export function nextItem(item: Item): Item {
  const i = items.findIndex((x) => x.id === item.id);
  return items[(i + 1) % items.length];
}

export function renderDetail(item: Item): DetailView {
  const el = document.createElement('article');
  el.className = `detail detail--${item.layout ?? 'default'}`;
  el.dataset.id = item.id;
  const p = primary(item);
  const { links } = content;
  const contactLinks =
    item.layout === 'contact'
      ? `<ul class="bigLinks">${[
          ['Email', links.email.replace(/^mailto:/, ''), links.email],
          ['LinkedIn', 'LinkedIn', links.linkedin],
          ['GitHub', 'GitHub', links.github],
          ['X', 'X', links.x],
        ]
          .map(([l, text, url]) => `<li><a href="${esc(url)}"${linkAttrs(url)} aria-label="${esc(l)}">${esc(text)}</a></li>`)
          .join('')}</ul>`
      : '';
  const secondary = (item.secondaryLinks ?? [])
    .map((l) => `<li><a href="${esc(l.url)}"${linkAttrs(l.url)}>${esc(l.label)}</a></li>`)
    .join('');
  const next = nextItem(item);

  el.innerHTML = `
  <div class="detail__hero">
    <div class="detail__text">
      <p class="t-kicker detail__kicker">${esc(item.kicker)}</p>
      <h1 class="detail__title" tabindex="-1">${esc(item.title)}</h1>
      ${item.meta?.length ? `<p class="t-micro detail__meta">${esc(item.meta.join(' / '))}</p>` : ''}
      <p class="detail__desc">${esc(item.description)}</p>
      ${item.credit ? `<p class="detail__credit">${esc(item.credit)}</p>` : ''}
      ${contactLinks ? `<div class="detail__extra">${contactLinks}</div>` : ''}
      <div class="detail__actions">
        ${p ? `<a class="btn-outline btn-outline--accent" href="${esc(p.url)}"${linkAttrs(p.url)}>${esc(p.label)}</a>` : ''}
        ${secondary ? `<ul class="detail__links">${secondary}</ul>` : ''}
      </div>
    </div>
    <figure class="detail__figure"><div class="detail__cover" role="img" aria-label="${esc(item.alt ?? item.title)}"></div></figure>
  </div>
  <div class="detail__rest">
    ${sections(item)}
    <a class="detail__next" href="${esc(next.route)}" data-next="${esc(next.id)}"><span class="t-micro">Next tape</span><span class="detail__nextTitle">${esc(next.title)} <span aria-hidden="true">&rarr;</span></span></a>
  </div>`;

  const cover = el.querySelector<HTMLElement>('.detail__cover')!;
  cover.append(renderCoverFace(item, { size: 'detail', eager: true }));
  cover.parentElement?.style.setProperty('--aspect', String(coverAspect(item)));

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
