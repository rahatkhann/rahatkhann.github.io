/** Route names. Shared by app, pre-render script and content pipeline. */
import type { ItemType } from './types';

export const typeToSegment: Record<ItemType, string> = {
  project: 'projects',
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
  | { name: 'room' }
  | { name: 'shelf'; type: ItemType }
  | { name: 'item'; type: ItemType; id: string }
  | { name: 'notfound' };

/** The illustrated room (the homepage is "/"). */
export const ROOM_PATH = '/room';

/** /shelf/projects, /shelf/vlogs, … */
export const shelfRoute = (type: ItemType) => `/shelf/${typeToSegment[type]}`;

export function parsePath(pathname: string): Route {
  const clean = pathname.replace(/\/index\.html$/, '').replace(/\/+$/, '') || '/';
  if (clean === '/') return { name: 'home' };
  if (clean === ROOM_PATH) return { name: 'room' };
  const sh = clean.match(/^\/shelf\/([a-z]+)$/);
  if (sh) return segmentToType[sh[1]] ? { name: 'shelf', type: segmentToType[sh[1]] } : { name: 'notfound' };
  const m = clean.match(/^\/([a-z]+)\/([a-z0-9-]+)$/);
  if (m && segmentToType[m[1]]) return { name: 'item', type: segmentToType[m[1]], id: m[2] };
  return { name: 'notfound' };
}

export const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'project', label: 'Projects' },
  { id: 'vlog', label: 'Vlogs' },
  { id: 'experience', label: 'Experience' },
  { id: 'me', label: 'Me' },
] as const;

export const BADGE: Record<ItemType, string> = { project: 'BUILD', vlog: 'VLOG', experience: 'WORK', me: 'ME' };
export const COVER_LINE: Record<ItemType, string> = {
  project: 'A RAHAT KHAN BUILD',
  vlog: 'A RAHAT KHAN VLOG',
  experience: 'A RAHAT KHAN ORIGINAL',
  me: 'A RAHAT KHAN ORIGINAL',
};
