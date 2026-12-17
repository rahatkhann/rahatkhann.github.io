/**
 * Shared interfaces. Every agent codes against these. Change only via the main session.
 */
import type { AccentColorName, TapeColorName } from './theme/tokens';

export type ItemType = 'project' | 'vlog' | 'experience' | 'me';
export type Filter = 'all' | ItemType;
export type Layout = 'default' | 'about' | 'resume' | 'contact';
/** Shelf-level format (site.json → shelves[].format). */
export type ShelfFormat = 'vhs' | 'hardcover' | 'journal' | 'mixed';
/** The physical object an item is rendered as. */
export type ObjectFormat = 'vhs' | 'hardcover' | 'journal' | 'folio' | 'postcard';

export interface ShelfConfig {
  type: ItemType; // which items live on this shelf
  label: string; // "Projects"
  format: ShelfFormat;
  description: string; // one short line under the shelf title
}

/** Physical proportions of an item (resolved at build time, deterministic per id). */
export interface ObjectGeom {
  heightF: number; // height as a fraction of the shelf's tallest object (0..1)
  spineRatio: number; // height / thickness
  coverAspect: number; // cover height / cover width
}

export interface LinkRef {
  label: string;
  url: string;
}

export interface GalleryImage {
  src: string; // file in /content/media (raw); pipeline outputs a processed url
  alt: string;
  caption?: string;
}

export interface TimelineEntry {
  /** Resume: the section this entry sits in ("Education", "Experience", "Projects"). Optional. */
  group?: string;
  years: string;
  title: string;
  org: string;
  note?: string;
}

/** Frontmatter of /content/items/*.md (what the author writes). */
export interface ItemFrontmatter {
  id: string; // url slug, unique
  type: ItemType;
  title: string; // title case; the detail page, homepage and shelf caption show it
  /** Short spine/cover text (1–2 words, shown in caps). Default: title. */
  spineTitle?: string;
  /** One short line (under ~90 chars): homepage rows, shelf captions, list views, the TV caption. */
  summary: string;
  /** Legacy one-liner; defaults to summary. */
  subtitle: string;
  year: string;
  tags: string[];
  spineColor: TapeColorName;
  accentColor: AccentColorName | string; // token name or hex; second print color
  photo?: string; // file name inside /content/media
  /** Hand-set framing of the photo: [left, top, width, height] as fractions (0..1) of the image. */
  photoCrop?: [number, number, number, number];
  alt?: string; // alt text for the cover art
  coverLine?: string; // default: "A RAHAT KHAN BUILD|VLOG|…"
  kicker: string; // e.g. "PROJECT · HARDWARE"
  meta: string[]; // joined as "2026 / ESP32 / C++ / TEAM OF 4"
  description: string;
  credit?: string;
  primaryLink?: LinkRef;
  secondaryLinks?: LinkRef[];
  youtubeUrl?: string;
  order: number;
  /** A stand-in (e.g. the "Coming Soon" vlog): dropped by the build once any real item of its type exists. */
  placeholder?: boolean;
  /** Homepage: one of the (max 3) featured projects. Also the initially selected tape on its shelf (first wins). */
  featured?: boolean;
  /** Homepage hover preview: an image, GIF or short muted MP4/WebM in /content/media. Falls back to photo, then cover. */
  preview?: string;
  /** Homepage tables (experience): organisation, role, start/end ("2024", "Jun 2025"; empty end = Present). */
  org?: string;
  role?: string;
  start?: string;
  end?: string;
  /** Homepage "More projects" right column, e.g. "Course project" or "Hackathon". */
  context?: string;
  motif?: Motif; // placeholder illustration when there is no photo
  layout?: Layout;
  /** Only on a "mixed" shelf: hardcover (default) | folio | postcard. */
  format?: ObjectFormat;
  gallery?: GalleryImage[];
  learned?: string[];
  timeline?: TimelineEntry[]; // resume tape
  /** Resume: skill groups, e.g. { label: "Languages", items: ["C++", "Python"] }. */
  skills?: { label: string; items: string[] }[];
  interests?: string[]; // about tape
  lookingFor?: string; // about tape
}

export type Motif =
  | 'chip'
  | 'antenna'
  | 'waveform'
  | 'horizon'
  | 'camera'
  | 'compass'
  | 'bust'
  | 'gear'
  | 'envelope'
  | 'document';

export interface ImageSet {
  src: string; // default (800w) url
  srcset: string; // "url 400w, url 800w, url 1200w"
  width: number;
  height: number;
}

/** What the app receives (src/generated/content.json). */
export interface Item extends ItemFrontmatter {
  route: string; // e.g. /projects/artemis
  bodyHtml: string; // rendered markdown body ('' if none)
  coverLineText: string; // resolved coverLine
  badge: string; // BUILD | VLOG | WORK | ME
  spineHex: string; // resolved spine color
  onSpineHex: string; // text color on the spine
  accentHex: string; // resolved accent color
  cover: ImageSet; // treated cover art (no text baked in)
  spineArt: { src: string; width: number; height: number }; // small crop for spine top
  og: string; // absolute-path url of OG image (1200x630, text baked in)
  youtubeId?: string;
  galleryOut?: (ImageSet & { alt: string; caption?: string })[];
  object: ObjectFormat; // resolved physical format
  geom: ObjectGeom;
}

export interface SiteConfig {
  name: string;
  nameAlt: string;
  subtitle: string; // "ELECTRICAL & COMPUTER ENGINEERING · USC"
  /** Homepage bio: 2–3 short paragraphs. Inline Markdown links allowed: [text](url) or [text](links:github). */
  bio: string[];
  /** bio, rendered (build output). */
  bioHtml?: string[];
  /** The cropped portrait photo (build output; absent while there's no photo). The About page shows it. */
  portrait?: { src: string; srcset?: string; w: number; h: number; alt: string };
  /** Portrait photo in /content/media ('' = engraved placeholder). */
  photo: string;
  /** Hand-set framing of the portrait: [left, top, width, height] as fractions (0..1). Best at 4:5. */
  photoCrop?: [number, number, number, number];
  photoAlt: string;
  /** Homepage headline (default "Hello, friend. I'm <first name>."). */
  headline?: string;
  /** Homepage footer heading (default "Say hi."). */
  sayHiHeading?: string;
  /** Homepage info table (hairline rows). Values allow inline Markdown links. */
  info: { label: string; value: string }[];
  location: string;
  currently: string;
  /** Footer "Say hi" sentence (inline Markdown links allowed). */
  sayHi: string;
  seoDescription: string;
  url: string; // https://rahatkhann.github.io
  year: number; // copyright year
  shelves: ShelfConfig[]; // bookcase, top to bottom
  startShelf: ItemType; // shelf shown first
}

export interface Links {
  github: string;
  email: string; // mailto:…
  linkedin: string;
  instagram: string;
  /** Google Calendar booking page. Empty = every BOOK / calendar link is hidden until it is set. */
  booking: string;
  resumePdf: string;
}

/** content/room.json: what the opening room shows. */
export type Weather = 'clear' | 'cloudy' | 'rain' | 'storm' | 'snow' | 'fog';
export type Scenery = 'palms' | 'mountains' | 'city' | 'beach' | 'desert';
export type TvChannel = 'vlogs' | 'static' | 'test';
/** One room object: shown or not, and its hover tag text. */
export interface RoomObjectConfig {
  on: boolean;
  label: string;
  /** One sentence for the Room guide. */
  note?: string;
}
export interface RoomConfig {
  /** Every interactive/decor object by id (see content/README.md for the list). */
  objects: Record<string, RoomObjectConfig>;
  jersey: { body: string; trim: string; name: string; number: string }; // #hex or tape colour names
  window: { weather: Weather | 'live'; scenery: Scenery; live: { lat: number; lon: number } };
  tv: { channels: TvChannel[] };
  music: { tracks: Track[]; embed: string | null };
  /** Family photos: the frames on the bookcase and the album lightbox (room.json → album). */
  album: AlbumPhoto[];
  /** The room's kitten: its name ("TODO" or empty = unnamed: the tag says KITTEN) and coat. */
  kitten: { name: string; color: 'orange' | 'black' | 'grey' | 'calico' | 'cream' | 'smoky' };
}
/** One photo of the room's album. `file`, `caption`, `alt` come from room.json; the rest is build output. */
export interface AlbumPhoto {
  /** Path inside content/media, e.g. "room/family-1.jpg". */
  file: string;
  /** Handwritten caption under the photo in the album. */
  caption: string;
  /** Alt text for the photo. */
  alt: string;
  /** Build output: "photo-1"…, the duotone print for the frame, the full-colour original (+ srcset), its size. */
  id?: string;
  print?: string;
  full?: string;
  fullSrcset?: string;
  w?: number;
  h?: number;
}
export interface Track {
  title: string;
  artist?: string;
  /** URL of the audio file (served from /generated/music/...). */
  src: string;
}
/** content/notes.json: where visitor notes are sent, and the ones Rahat chose to show publicly. */
export interface NotesConfig {
  provider: 'web3forms' | 'formspree' | 'none';
  /** Web3Forms access key (public by design) or Formspree form endpoint URL. */
  key: string;
  featured: { name: string; message: string; date?: string }[];
}

export interface Content {
  site: SiteConfig;
  links: Links;
  room: RoomConfig;
  notes: NotesConfig;
  items: Item[]; // sorted by order
}

/** API the shelf exposes to the transition/router (src/shelf). */
export interface ShelfAPI {
  /** Front cover element of the currently selected tape (for measuring the open transition). */
  getSelectedFace(): HTMLElement | null;
  /** The 3D box element of the selected tape (so the transition can hide it while the card is up). */
  getSelectedTape(): HTMLElement | null;
  selectedId(): string | null;
  /** Select an item; switches filter to 'all' if the item is not in the current filter. */
  selectById(id: string, opts?: { instant?: boolean }): Promise<void>;
  setFilter(f: Filter): void;
  /** Make a shelf the active one (router-driven: does not emit shelf:changed). */
  showShelf(type: ItemType, opts?: { instant?: boolean }): Promise<void>;
  activeType(): ItemType;
  /** The bookcase is on stage (shelf/detail views) or hidden behind the room. */
  setStage(on: boolean): void;
  /** Tilt (deg) of the selected face: -3.5 on the shelf, 0 for a list-row thumbnail. */
  selectedTilt(): number;
  /** Move keyboard focus back to the selected item (after the detail closes). */
  focusSelected(): void;
  /** Disable/enable input handling (while detail is open). */
  setInteractive(on: boolean): void;
}

export type CursorState = 'default' | 'open' | 'hover' | 'hidden';

/* ---------------- homepage (src/generated/home.json, kept small: no room, no item bodies) ---------------- */

/** What a hover preview shows. */
export interface PreviewMedia {
  kind: 'image' | 'video';
  src: string;
  w: number;
  h: number;
}

/** One homepage row / featured entry. */
export interface HomeRow {
  id: string;
  type: ItemType;
  route: string;
  title: string;
  line: string; // one-liner (subtitle)
  org: string;
  role: string;
  when: string; // "2024 – Present" or the year
  context: string;
  /** A stand-in (the "Coming Soon" vlog): not listed as a row. */
  placeholder?: boolean;
  tags: string[];
  links: LinkRef[];
  cover: ImageSet;
  alt: string;
  preview: PreviewMedia | null;
  /** Small square thumbnail (touch devices). */
  thumb: string | null;
}

export interface HomeData {
  name: string;
  nameAlt: string;
  headline: string;
  sayHiHeading: string;
  year: number;
  portrait: { src: string; srcset?: string; w: number; h: number; alt: string; placeholder: boolean };
  /** Pre-rendered inline HTML (links already resolved). */
  bio: string[];
  info: { label: string; html: string }[];
  currently: string;
  sayHi: string;
  links: Links;
  experience: HomeRow[];
  featured: HomeRow[];
  projects: HomeRow[];
  vlogs: HomeRow[];
  resumeRoute: string | null;
  shelves: { experience: string; project: string; vlog: string };
  /** Music track titles (the room's player), for "Last played". */
  tracks: string[];
  art: { door: string };
}

/** Defaults the room state needs at boot (kept out of content.json so the homepage never loads it). */
export interface RoomDefaults {
  weather: Weather | 'live';
  scenery: Scenery;
}
