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
  years: string;
  title: string;
  org: string;
  note?: string;
}

/** Frontmatter of /content/items/*.md (what the author writes). */
export interface ItemFrontmatter {
  id: string; // url slug, unique
  type: ItemType;
  title: string; // title case; spines/covers render it in caps
  subtitle: string; // short tag under the selected tape
  year: string;
  tags: string[];
  spineColor: TapeColorName;
  accentColor: AccentColorName | string; // token name or hex; second print color
  photo?: string; // file name inside /content/media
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
  featured?: boolean; // initially selected tape (first featured wins)
  motif?: Motif; // placeholder illustration when there is no photo
  layout?: Layout;
  /** Only on a "mixed" shelf: hardcover (default) | folio | postcard. */
  format?: ObjectFormat;
  gallery?: GalleryImage[];
  learned?: string[];
  timeline?: TimelineEntry[]; // resume tape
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
  bio: string;
  location: string;
  currently: string;
  seoDescription: string;
  url: string; // https://rahatkhan.github.io
  year: number; // copyright year
  shelves: ShelfConfig[]; // bookcase, top to bottom
  startShelf: ItemType; // shelf shown first
}

export interface Links {
  github: string;
  email: string; // mailto:…
  linkedin: string;
  x: string;
  booking: string;
  resumePdf: string;
}

/** content/room.json: what the opening room shows. */
export interface RoomConfig {
  objects: Record<string, boolean>; // show/hide each object
  jersey: { primary: string; secondary: string; number: string }; // tape colour names or #hex
  labels: Record<string, string>; // hover tag text per object
}

export interface Content {
  site: SiteConfig;
  links: Links;
  room: RoomConfig;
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
