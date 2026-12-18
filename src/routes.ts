/** Route names. Shared by app, pre-render script and content pipeline. */
import type { ItemType } from './types';

export const typeToSegment: Record<ItemType, string> = {
  project: 'projects',
  blog: 'blogs',
  vlog: 'vlogs',
  experience: 'experience',
  me: 'me',
};

export const segmentToType: Record<string, ItemType> = Object.fromEntries(
  Object.entries(typeToSegment).map(([t, s]) => [s, t as ItemType]),
);

export const itemRoute = (type: ItemType, id: string) => `/${typeToSegment[type]}/${id}`;

export type Route =
  | { name: 'home' }
  | { name: 'shelf'; type: ItemType }
  | { name: 'item'; type: ItemType; id: string }
  | { name: 'notfound' };


/** /shelf/projects, /shelf/vlogs, … */
export const shelfRoute = (type: ItemType) => `/shelf/${typeToSegment[type]}`;

export function parsePath(pathname: string): Route {
  const clean = pathname.replace(/\/index\.html$/, '').replace(/\/+$/, '') || '/';
  if (clean === '/') return { name: 'home' };
  const sh = clean.match(/^\/shelf\/([a-z]+)$/);
  if (sh) return segmentToType[sh[1]] ? { name: 'shelf', type: segmentToType[sh[1]] } : { name: 'notfound' };
  const m = clean.match(/^\/([a-z]+)\/([a-z0-9-]+)$/);
  if (m && segmentToType[m[1]]) return { name: 'item', type: segmentToType[m[1]], id: m[2] };
  return { name: 'notfound' };
}

export const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'project', label: 'Projects' },
  { id: 'experience', label: 'Experience' },
  { id: 'me', label: 'Me' },
] as const;

export const BADGE: Record<ItemType, string> = { project: 'BUILD', blog: 'BLOG', vlog: 'VLOG', experience: 'WORK', me: 'ME' };
export const COVER_LINE: Record<ItemType, string> = {
  project: 'A RAHAT KHAN BUILD',
  blog: 'BY RAHAT KHAN',
  vlog: 'A RAHAT KHAN VLOG',
  experience: 'A RAHAT KHAN ORIGINAL',
  me: 'A RAHAT KHAN ORIGINAL',
};
