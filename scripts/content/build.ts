// Content pipeline: /content → src/generated/content.json (+ images in public/generated). Run: npm run content
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import matter from 'gray-matter';
import { marked } from 'marked';
import { tape, art, onTape } from '../../src/theme/tokens.ts';
import { itemRoute, BADGE, COVER_LINE } from '../../src/routes.ts';
import type { Item, ItemFrontmatter, SiteConfig, Links, Content, ObjectFormat, ObjectGeom, ShelfConfig } from '../../src/types.ts';
import { processItemImages, generateOgImages, renderGallery } from './images.ts';
import { photoFile } from './og.ts';
import { ROOT, CONTENT_DIR } from './paths.ts';
import { generateIcons } from './icons.ts';
import { readNotes, readRoom } from './room.ts';
import { buildHome, inlineMd } from './home.ts';
import { buildAlbum } from './album.ts';

const TYPES = ['project', 'blog', 'vlog', 'experience', 'me'];
const TAPE_NAMES = Object.keys(tape);

function resolveColor(v: string, field: string, id: string): string {
  if (/^#[0-9a-f]{6}$/i.test(v)) return v;
  const c = (tape as Record<string, string>)[v] ?? (art as Record<string, string>)[v];
  if (!c) throw new Error(`[${id}] ${field}: unknown color "${v}". Use one of ${[...TAPE_NAMES, ...Object.keys(art)].join(', ')} or a #hex.`);
  return c;
}

export function youtubeId(url?: string): string | undefined {
  if (!url) return undefined;
  const m = url.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
  return m?.[1];
}

/** Deterministic 0..1 per id + salt (so proportions never change between builds). */
function u01(id: string, salt: string): number {
  let h = 2166136261;
  for (const ch of id + '|' + salt) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

const OBJECTS: ObjectFormat[] = ['vhs', 'hardcover', 'journal', 'folio', 'postcard'];

/** Which physical object an item is, from its shelf's format (and the item's own `format` on a mixed shelf). */
function resolveObject(fm: ItemFrontmatter, shelves: ShelfConfig[], file: string): ObjectFormat {
  const shelf = shelves.find((s) => s.type === fm.type);
  if (!shelf) throw new Error(`${file}: no shelf in site.json shelves[] for type "${fm.type}"`);
  if (shelf.format !== 'mixed') return shelf.format;
  const f = fm.format ?? 'hardcover';
  if (!OBJECTS.includes(f)) throw new Error(`${file}: format must be one of ${OBJECTS.join(', ')}`);
  return f;
}

/** Real-object proportions. Heights/thicknesses vary a little per item so a row reads as real books. */
function resolveGeom(object: ObjectFormat, id: string): ObjectGeom {
  const r = (s: string) => u01(id, s);
  switch (object) {
    case 'vhs':
      return { heightF: 1, spineRatio: 6, coverAspect: 1.85 };
    case 'hardcover':
      return { heightF: 0.88 + 0.12 * r('h'), spineRatio: 5 + 3 * r('t'), coverAspect: 1.5 };
    case 'journal':
      return { heightF: 0.9 + 0.012 * r('h'), spineRatio: 7.4 + 0.6 * r('t'), coverAspect: 1.55 };
    case 'folio':
      return { heightF: 0.93, spineRatio: 15, coverAspect: 1.41 };
    case 'postcard':
      return { heightF: 0.6, spineRatio: 2.7, coverAspect: 1.48 };
  }
}

function validate(fm: Partial<ItemFrontmatter>, file: string): asserts fm is ItemFrontmatter {
  // summary is the one-liner; older files used subtitle for it
  if (!fm.summary && fm.subtitle) fm.summary = fm.subtitle;
  if (!fm.subtitle && fm.summary) fm.subtitle = fm.summary;
  const req = ['id', 'type', 'title', 'summary', 'year', 'spineColor', 'accentColor', 'kicker', 'description', 'order'] as const;
  for (const k of req) if (fm[k] === undefined || fm[k] === '') throw new Error(`${file}: missing required field "${k}"`);
  if (!TYPES.includes(fm.type!)) throw new Error(`${file}: type must be one of ${TYPES.join(', ')}`);
  if (!/^[a-z0-9-]+$/.test(fm.id!)) throw new Error(`${file}: id must be lowercase letters, digits and dashes`);
  if (!TAPE_NAMES.includes(fm.spineColor!)) throw new Error(`${file}: spineColor must be one of ${TAPE_NAMES.join(', ')}`);
}

export async function build() {
  const site: SiteConfig = JSON.parse(readFileSync(join(CONTENT_DIR, 'site.json'), 'utf8'));
  if (!Array.isArray(site.shelves) || !site.shelves.length) throw new Error('site.json: shelves[] is required');
  for (const s of site.shelves) if (!TYPES.includes(s.type)) throw new Error(`site.json shelves: unknown type "${s.type}"`);
  if (!site.shelves.some((s) => s.type === site.startShelf)) site.startShelf = site.shelves[0].type;
  const links: Links = JSON.parse(readFileSync(join(CONTENT_DIR, 'links.json'), 'utf8'));
  links.instagram ??= '';
  links.booking = (links.booking ?? '').trim();
  if (/TODO/.test(links.booking)) links.booking = ''; // a placeholder booking link stays hidden
  // homepage fields (older site.json files: bio was one string)
  if (typeof (site.bio as unknown) === 'string') site.bio = [site.bio as unknown as string];
  site.bio ??= [];
  site.info ??= [];
  site.photo ??= '';
  site.photoAlt ??= '';
  site.sayHi ??= '';
  site.bioHtml = site.bio.map((b) => inlineMd(b, links));
  const room = readRoom();
  room.album = await buildAlbum(room.album);
  const notes = readNotes();
  const dir = join(CONTENT_DIR, 'items');
  const files = readdirSync(dir).filter((f) => f.endsWith('.md'));
  const items: Item[] = [];
  const seen = new Set<string>();

  const parsed = files.map((file) => ({ file, ...matter(readFileSync(join(dir, file), 'utf8')) }));
  // a placeholder (e.g. the "Coming Soon" vlog) steps aside as soon as a real item of its type exists
  const hasReal = new Set(parsed.filter((p) => !p.data.placeholder).map((p) => p.data.type));
  for (const { file, data, content: body } of parsed) {
    if (data.placeholder && hasReal.has(data.type)) {
      console.log(`  · ${file}: placeholder hidden (a real ${data.type} exists)`);
      continue;
    }
    const fm = { tags: [], meta: [], ...data, year: String(data.year ?? '') } as Partial<ItemFrontmatter>;
    validate(fm, file);
    if (seen.has(fm.id)) throw new Error(`${file}: duplicate id "${fm.id}"`);
    seen.add(fm.id);
    const object = resolveObject(fm, site.shelves, file);
    const accentHex = resolveColor(String(fm.accentColor), 'accentColor', fm.id);
    const base = {
      ...fm,
      photo: fm.photo || undefined,
      youtubeUrl: fm.youtubeUrl || undefined,
      route: itemRoute(fm.type, fm.id),
      bodyHtml: body.trim() ? await marked.parse(body) : '',
      coverLineText: fm.coverLine || COVER_LINE[fm.type],
      badge: BADGE[fm.type],
      spineHex: tape[fm.spineColor],
      onSpineHex: onTape[fm.spineColor],
      accentHex,
      youtubeId: youtubeId(fm.youtubeUrl),
      object,
      geom: resolveGeom(object, fm.id),
    };
    // Leave unpublished artwork blank. A gallery image named after the slug
    // can replace the shared empty frame without changing the Markdown.
    const images = fm.type === 'blog' && !fm.photo ? {
      cover: { src: '/blank.svg', srcset: '', width: 400, height: 500 },
      spineArt: { src: '/blank.svg', width: 400, height: 500 },
      og: photoFile(base) ? `/generated/og/${fm.id}.jpg` : '/generated/og/site.jpg',
      galleryOut: await renderGallery(base),
    } : await processItemImages(base);
    items.push({ ...base, ...images } as Item);
  }
  items.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));

  await generateIcons();
  const portrait = await buildHome(site, links, items, room);
  if (!portrait.placeholder) site.portrait = { src: portrait.src, srcset: portrait.srcset, w: portrait.w, h: portrait.h, alt: portrait.alt };
  // link previews last: About's uses the cropped portrait
  const portraitFile = portrait.placeholder ? null : join(ROOT, 'public', portrait.src.replace(/^\//, ''));
  await generateOgImages(items.filter(i => i.type !== 'blog' || photoFile(i)), site, portraitFile);
  const out: Content = { site, links, room, notes, items };
  mkdirSync(join(ROOT, 'src/generated'), { recursive: true });
  writeFileSync(join(ROOT, 'src/generated/content.json'), JSON.stringify(out, null, 2));
  console.log(`content: ${items.length} tapes → src/generated/content.json`);
}

await build();
