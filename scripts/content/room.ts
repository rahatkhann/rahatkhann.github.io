// Room config: content/room.json, content/notes.json, content/music/ → normalised RoomConfig + NotesConfig.
// Accepts the older room.json shape too ({objects: {id: true|false}, labels: {id: text}}).
import { readFileSync, existsSync, readdirSync, mkdirSync, copyFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import type { AlbumPhoto, NotesConfig, RoomConfig, RoomObjectConfig, Scenery, Track, TvChannel, Weather } from '../../src/types.ts';
import { CONTENT_DIR, ROOT } from './paths.ts';

/** Every object in the room, with its default hover tag. Order = the Room guide order. */
export const ROOM_OBJECTS: Record<string, string> = {
  'shelf-me': 'Me',
  'shelf-project': 'Projects',
  'shelf-experience': 'Experience',
  'shelf-vlog': 'Vlogs',
  pendant: 'Main light',
  window: 'Weather',
  curtain: 'Curtains',
  clock: 'Clock',
  lamp: 'Desk lamp',
  laptop: 'Terminal',
  envelope: 'Email me',
  drawer: 'Resume',
  rpi: 'Raspberry Pi',
  iron: 'Soldering iron',
  mug: 'Chai',
  scope: 'Oscilloscope',
  chair: 'Chair',
  calendar: 'Calendar',
  corkboard: 'Corkboard',
  flag: 'My crew',
  bdflag: 'Bangladesh',
  pennant: 'USC',
  jersey: 'Jersey',
  tv: 'Vlogs TV',
  turntable: 'Music',
  frame: 'About Rahat',
  photos: 'Photo',
  radio: 'Radio',
  plant: 'Plant',
  ball: 'Soccer ball',
  kitten: 'Kitten',
  backpack: 'Backpack',
  rug: 'Rug',
};

const WEATHER: (Weather | 'live')[] = ['clear', 'cloudy', 'rain', 'storm', 'snow', 'fog', 'live'];
const SCENERY: Scenery[] = ['palms', 'mountains', 'city', 'beach', 'desert'];
const CHANNELS: TvChannel[] = ['vlogs', 'static', 'test'];
const KITTEN_COLORS = ['orange', 'black', 'grey', 'calico', 'cream', 'smoky'];
const AUDIO = ['.mp3', '.ogg', '.m4a', '.wav', '.opus', '.webm'];

const readJson = (f: string) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {});

export function readRoom(): RoomConfig {
  const raw = readJson(join(CONTENT_DIR, 'room.json'));
  const objects: Record<string, RoomObjectConfig> = {};
  for (const [id, label] of Object.entries(ROOM_OBJECTS)) {
    const v = raw.objects?.[id];
    const legacyLabel = raw.labels?.[id];
    if (v && typeof v === 'object') objects[id] = { on: v.on !== false, label: String(v.label ?? legacyLabel ?? label), ...(v.note ? { note: String(v.note) } : {}) };
    else objects[id] = { on: v !== false, label: String(legacyLabel ?? label) };
  }
  for (const id of Object.keys(raw.objects ?? {})) if (!(id in ROOM_OBJECTS)) console.warn(`room.json: unknown object "${id}" (ignored). Known: ${Object.keys(ROOM_OBJECTS).join(', ')}`);
  if (raw.objects?.schematic !== undefined) console.warn('room.json: "schematic" was replaced by "flag"');

  const j = raw.jersey ?? {};
  const w = raw.window ?? {};
  const weather = WEATHER.includes(w.weather) ? w.weather : 'clear';
  const scenery = SCENERY.includes(w.scenery) ? w.scenery : 'palms';
  const channels = (Array.isArray(raw.tv?.channels) ? raw.tv.channels : CHANNELS).filter((c: TvChannel) => CHANNELS.includes(c));
  return {
    objects,
    jersey: { body: j.body ?? '#C8102E', trim: j.trim ?? '#FFFFFF', name: String(j.name ?? 'KHAN'), number: String(j.number ?? '10') },
    window: { weather, scenery, live: { lat: Number(w.live?.lat ?? 34.05), lon: Number(w.live?.lon ?? -118.24) } },
    tv: { channels: channels.length ? channels : CHANNELS },
    music: { tracks: readMusic(), embed: raw.music?.embed || null },
    album: readAlbum(raw.album),
    kitten: {
      name: String(raw.kitten?.name ?? 'TODO').trim(),
      color: KITTEN_COLORS.includes(raw.kitten?.color) ? raw.kitten.color : 'orange',
    },
  };
}

/** The family album (room.json → album): file, caption, alt. Missing → the three defaults. */
const ALBUM_DEFAULT: AlbumPhoto[] = [
  { file: 'room/family-1.jpg', caption: 'Family', alt: 'Family on a leather sofa: a woman in an ochre sari, a young boy holding up two balloons, and an older man in a grey sweater.' },
  { file: 'room/family-2.jpg', caption: 'The cousins', alt: 'The cousins grouped together in a living room, smiling at the camera in front of a small bookcase.' },
  { file: 'room/family-3.jpg', caption: 'A night to remember', alt: 'A family at night in front of a floodlit field, two in dark suits and one wearing a gold paper crown, all smiling.' },
];
function readAlbum(raw: unknown): AlbumPhoto[] {
  if (!Array.isArray(raw)) return ALBUM_DEFAULT;
  return raw
    .filter((p) => p && typeof p.file === 'string')
    .slice(0, 3) // three frames on the bookcase
    .map((p, i) => ({ file: String(p.file), caption: String(p.caption ?? ALBUM_DEFAULT[i]?.caption ?? ''), alt: String(p.alt ?? p.caption ?? '') }));
}

/** content/music/playlist.json lists tracks; the audio files next to it are copied to public/generated/music. */
function readMusic(): Track[] {
  const dir = join(CONTENT_DIR, 'music');
  if (!existsSync(dir)) return [];
  const list = readJson(join(dir, 'playlist.json'));
  const out = join(ROOT, 'public/generated/music');
  mkdirSync(out, { recursive: true });
  for (const f of readdirSync(dir)) if (AUDIO.includes(extname(f).toLowerCase())) copyFileSync(join(dir, f), join(out, f));
  const tracks: Track[] = [];
  for (const t of list.tracks ?? []) {
    if (!t?.file || !existsSync(join(dir, t.file))) {
      console.warn(`music/playlist.json: missing file "${t?.file}" (skipped)`);
      continue;
    }
    tracks.push({ title: String(t.title ?? t.file), artist: t.artist ? String(t.artist) : undefined, src: `/generated/music/${encodeURIComponent(t.file)}` });
  }
  return tracks;
}

export function readNotes(): NotesConfig {
  const raw = readJson(join(CONTENT_DIR, 'notes.json'));
  const provider = ['web3forms', 'formspree'].includes(raw.provider) && raw.key && !String(raw.key).includes('TODO') ? raw.provider : 'none';
  const featured = (Array.isArray(raw.featured) ? raw.featured : []).map((n: any) => ({ name: String(n.name ?? ''), message: String(n.message ?? '').slice(0, 280), date: n.date ? String(n.date) : undefined }));
  return { provider, key: provider === 'none' ? '' : String(raw.key), featured };
}
