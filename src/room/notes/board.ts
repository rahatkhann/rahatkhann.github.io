/**
 * The corkboard's pinned notes: Rahat's featured notes (content/notes.json) and the visitor's own
 * note (localStorage, with its "sent to Rahat" stamp), drawn as paper cards on the cork in the same
 * marks as the rest of the board. Small and static: the form that sends notes is lazy-loaded
 * (./index.ts) and uses this module to pin the new card.
 */
import gsap from 'gsap';
import { reducedMotion } from '../../motion';
import type { RoomCtx } from '../ctx';

export interface OwnNote {
  name: string;
  message: string;
  date: string;
}

const OWN_KEY = 'rk-notes-own';
const LAST_KEY = 'rk-notes-last';
export const NOTE_MAX = 280;
export const NAME_MAX = 40;
export const RATE_MS = 60_000;

export function loadOwn(): OwnNote[] {
  try {
    const raw = JSON.parse(localStorage.getItem(OWN_KEY) || '[]');
    return Array.isArray(raw) ? raw.filter((n) => n && typeof n.message === 'string').slice(0, 5) : [];
  } catch {
    return [];
  }
}
export function saveOwn(notes: OwnNote[]): void {
  try {
    localStorage.setItem(OWN_KEY, JSON.stringify(notes.slice(0, 5)));
  } catch {
    /* blocked storage: the note is still pinned for this visit */
  }
}
export const lastSentAt = (): number => {
  try {
    return Number(localStorage.getItem(LAST_KEY)) || 0;
  } catch {
    return 0;
  }
};
export function markSent(): void {
  try {
    localStorage.setItem(LAST_KEY, String(Date.now()));
  } catch {
    /* ignore */
  }
}

/** Placeholder entries (still saying TODO) are not shown on the board. */
export const featuredOf = (ctx: RoomCtx) => ctx.content.notes.featured.filter((n) => !/^\s*TODO/i.test(n.message));

const NS = 'http://www.w3.org/2000/svg';
const INK = '#1A1412';
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function wrap(text: string, max: number, lines: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const out: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max && cur) {
      out.push(cur);
      cur = w;
    } else cur = (cur + ' ' + w).trim();
    if (out.length === lines) break;
  }
  if (out.length < lines && cur) out.push(cur);
  if (out.length === lines && words.join(' ').length > out.join(' ').length + 1) out[lines - 1] = out[lines - 1].slice(0, Math.max(1, max - 1)) + '…';
  return out.slice(0, lines);
}

interface Slot {
  cx: number;
  cy: number;
  w: number;
  h: number;
  rot: number;
  chars: number;
  rows: number;
}
// they sit over the board's decorative cards (the photo, the ochre note, MATCH DAY)
const FEATURED_SLOTS: Slot[] = [
  { cx: 1460, cy: 256, w: 46, h: 56, rot: 3, chars: 13, rows: 6 },
  { cx: 1518, cy: 236, w: 40, h: 44, rot: -6, chars: 11, rows: 4 },
];
const OWN_SLOT: Slot = { cx: 1410, cy: 311, w: 78, h: 36, rot: 2, chars: 27, rows: 2 };

function card(s: Slot, note: { name: string; message: string }, opts: { fill: string; pin: string; stamp?: boolean; cls: string }): string {
  const x = s.cx - s.w / 2, y = s.cy - s.h / 2;
  const lines = wrap(note.message, s.chars, s.rows);
  const text = lines.map((l, i) => `<text x="${x + 4}" y="${y + 13 + i * 5.6}" class="t-serif" font-size="5.2">${esc(l)}</text>`).join('');
  const who = note.name ? `<text x="${x + 4}" y="${y + 7}" class="t-cap" font-size="3.6">${esc(note.name.slice(0, 18))}</text>` : '';
  const stamp = opts.stamp
    ? `<g transform="rotate(-5 ${s.cx + s.w / 2 - 22} ${s.cy + s.h / 2 - 5})"><rect x="${s.cx + s.w / 2 - 44}" y="${s.cy + s.h / 2 - 9}" width="40" height="7" fill="none" stroke="#6E1A2D" stroke-width=".6"/><text x="${s.cx + s.w / 2 - 24}" y="${s.cy + s.h / 2 - 4.2}" text-anchor="middle" class="t-cap" font-size="3.4" style="fill:#6E1A2D" letter-spacing=".08em">SENT TO RAHAT ✓</text></g>`
    : '';
  return `<g class="board-note ${opts.cls}"><g transform="rotate(${s.rot} ${s.cx} ${s.cy})"><rect x="${x}" y="${y}" width="${s.w}" height="${s.h}" fill="${opts.fill}" stroke="${INK}" stroke-width=".8"/>${who}${text}${stamp}<g class="note-pin"><circle cx="${s.cx}" cy="${y + 3.5}" r="3" fill="${opts.pin}" stroke="${INK}" stroke-width=".7"/></g></g></g>`;
}

export interface Board {
  /** Redraw the cards from storage + content. `animate` = drop a pushpin on the newest own note. */
  render(animate?: boolean): void;
}

export function initBoard(ctx: RoomCtx): Board | null {
  const host = ctx.svg.querySelector<SVGGElement>('[data-obj="corkboard"] > .i');
  if (!host) return null;
  const layer = document.createElementNS(NS, 'g');
  layer.setAttribute('class', 'board-notes');
  host.append(layer);

  const render = (animate = false) => {
    const own = loadOwn()[0];
    const feat = featuredOf(ctx).slice(0, FEATURED_SLOTS.length);
    let svg = feat.map((n, i) => card(FEATURED_SLOTS[i], n, { fill: i ? '#F0DFB4' : '#FAF6EC', pin: i ? '#6E1A2D' : '#D9482E', cls: 'is-featured' })).join('');
    if (own) svg += card(OWN_SLOT, own, { fill: '#FAF6EC', pin: '#6E1A2D', stamp: true, cls: 'is-own' });
    layer.innerHTML = svg;
    if (animate && own && !reducedMotion()) {
      const c = layer.querySelector('.is-own');
      const pin = layer.querySelector('.is-own .note-pin');
      if (c && pin) {
        gsap.fromTo(c, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out' });
        gsap.fromTo(pin, { y: -26, opacity: 0, scale: 1.5, svgOrigin: `${OWN_SLOT.cx} ${OWN_SLOT.cy - OWN_SLOT.h / 2 + 3.5}` }, { y: 0, opacity: 1, scale: 1, duration: 0.5, delay: 0.1, ease: 'bounce.out' });
      }
    }
  };
  render();
  return { render };
}
