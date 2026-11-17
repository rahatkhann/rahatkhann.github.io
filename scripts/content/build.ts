// Content pipeline: /content → src/generated/content.json (+ images in public/generated). Run: npm run content
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import matter from 'gray-matter';
import { marked } from 'marked';
import { tape, art, onTape } from '../../src/theme/tokens.ts';
import { itemRoute, BADGE, COVER_LINE } from '../../src/routes.ts';
import type { Item, ItemFrontmatter, SiteConfig, Links, Content } from '../../src/types.ts';
import { processItemImages, generateSiteAssets } from './images.ts';
import { ROOT, CONTENT_DIR } from './paths.ts';

const TYPES = ['project', 'vlog', 'experience', 'me'];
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

function validate(fm: Partial<ItemFrontmatter>, file: string): asserts fm is ItemFrontmatter {
  const req = ['id', 'type', 'title', 'subtitle', 'year', 'spineColor', 'accentColor', 'kicker', 'description', 'order'] as const;
  for (const k of req) if (fm[k] === undefined || fm[k] === '') throw new Error(`${file}: missing required field "${k}"`);
  if (!TYPES.includes(fm.type!)) throw new Error(`${file}: type must be one of ${TYPES.join(', ')}`);
  if (!/^[a-z0-9-]+$/.test(fm.id!)) throw new Error(`${file}: id must be lowercase letters, digits and dashes`);
  if (!TAPE_NAMES.includes(fm.spineColor!)) throw new Error(`${file}: spineColor must be one of ${TAPE_NAMES.join(', ')}`);
}

export async function build() {
  const site: SiteConfig = JSON.parse(readFileSync(join(CONTENT_DIR, 'site.json'), 'utf8'));
  const links: Links = JSON.parse(readFileSync(join(CONTENT_DIR, 'links.json'), 'utf8'));
  const dir = join(CONTENT_DIR, 'items');
  const files = readdirSync(dir).filter((f) => f.endsWith('.md'));
  const items: Item[] = [];
  const seen = new Set<string>();

  for (const file of files) {
    const { data, content: body } = matter(readFileSync(join(dir, file), 'utf8'));
    const fm = { tags: [], meta: [], ...data, year: String(data.year ?? '') } as Partial<ItemFrontmatter>;
    validate(fm, file);
    if (seen.has(fm.id)) throw new Error(`${file}: duplicate id "${fm.id}"`);
    seen.add(fm.id);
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
    };
    const images = await processItemImages(base as any);
    items.push({ ...base, ...images } as Item);
  }
  items.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));

  await generateSiteAssets(items, site);
  const out: Content = { site, links, items };
  mkdirSync(join(ROOT, 'src/generated'), { recursive: true });
  writeFileSync(join(ROOT, 'src/generated/content.json'), JSON.stringify(out, null, 2));
  console.log(`content: ${items.length} tapes → src/generated/content.json`);
}

await build();
