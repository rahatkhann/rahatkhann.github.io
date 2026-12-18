import type { Item } from '../types';
import { content } from '../content';

// Keep new projects usable even before a photograph has been supplied.
const photos = import.meta.glob<string>('./images/*.webp', { query: '?url', eager: true, import: 'default' });
export const imageFor = (id: string) => photos[`./images/${id}.webp`];
export function photo(item: Item): string {
  if (item.id === 'about' && content.site.portrait) return content.site.portrait.src;
  return imageFor(item.id) ?? item.cover.src;
}
export function spec(item: Item) {
  if (item.type === 'blog') return item.org ?? '';
  if (item.type === 'project') return (item.meta ?? []).slice(1, 4).join(', ') || item.tags.slice(0, 3).join(', ');
  if (item.type === 'experience') return item.role || item.meta?.at(-1) || '';
  return item.layout === 'resume' ? 'Education & skills' : item.layout === 'about' ? 'About Me' : 'Contact';
}
export const shortTitle = (item: Item) => item.id === 'about' ? content.site.name : item.title.split(':')[0];
export const year = (item: Item) => item.type === 'blog' ? item.year : (item.year.match(/\d{4}|Present/g) ?? [item.year]).join('–');
