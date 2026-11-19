/**
 * Composes the room illustration (one inline SVG, 1760 × 1000 scene) from the art modules,
 * content/room.json and the active layout (layout.ts). Back to front: wall/floor → window, pendant,
 * clock → wall decor → bookcase → desk corner → media console → floor objects.
 *
 * Placed objects are wrapped in their layout transform. A scaled object keeps the room's pen: its
 * stroke widths are divided by the scale and its hatch patterns swapped for copies pinned to the
 * same on-screen spacing (`<id>-s<scale>`), so nothing prints thicker or coarser than its neighbours.
 */
import { defs } from './art/defs';
import { ceiling, pendant, rug, skyNow, wallAndFloor, windowAndSky } from './art/base';
import { chair, desk, drawer, envelope, iron, lamp, laptop, mug, scope } from './art/desk';
import { backpack, bdFlag, pennant, rpi } from './art/decor';
import { bookcase } from './art/bookcase';
import { ball, calendar, corkboard, plant, wallShelf } from './art/right';
import { console_, turntable, tvSet } from './art/media';
import { clock, flag, jersey } from './art/wall';
import { foodBowl } from './art/kitten';
import { SCENE_H, SCENE_W, layout, placement } from './layout';
import type { Content } from '../types';

export const SCENE = { w: SCENE_W, h: SCENE_H };

const key = (s: number) => `s${String(Math.round(s * 100))}`;

/** Copies of every hatch pattern, pre-shrunk by 1/s, for objects drawn at scale s. */
function pinnedPatterns(allDefs: string, scales: Set<number>): string {
  let out = '';
  const re = /<pattern id="([\w-]+)"([^>]*)>([\s\S]*?)<\/pattern>/g;
  for (const s of scales) {
    const k = 1 / s;
    for (const m of allDefs.matchAll(re)) {
      const [, id, attrs, inner] = m;
      const rot = attrs.match(/patternTransform="([^"]*)"/)?.[1] ?? '';
      const rest = attrs.replace(/\s*patternTransform="[^"]*"/, '');
      out += `<pattern id="${id}-${key(s)}"${rest} patternTransform="scale(${k.toFixed(4)})${rot ? ' ' + rot : ''}">${inner}</pattern>`;
    }
  }
  return out ? `<defs>${out}</defs>` : '';
}

export function sceneSVG(c: Content): string {
  const on = (k: string) => c.room.objects[k]?.on !== false;
  const shelves = c.site.shelves.filter((s) => c.items.some((i) => i.type === s.type));
  const scales = new Set<number>();
  /** Wrap an object in its layout placement (pen-compensated when scaled). */
  const placed = (id: string, markup: string): string => {
    if (!markup) return '';
    const p = placement(id);
    if (!p) return markup;
    let m = markup;
    if (p.s !== 1) {
      scales.add(p.s);
      m = m
        .replace(/stroke-width="([\d.]+)"/g, (_, w) => `stroke-width="${+(+w / p.s).toFixed(3)}"`)
        .replace(/url\(#([\w-]+)\)/g, (all, pid) => (/-clip$|^lap-clip$|clip/.test(pid) ? all : `url(#${pid}-${key(p.s)})`));
    }
    return `<g class="place" data-place="${id}" transform="${p.tf}">${m}</g>`;
  };
  const parts = [
    wallAndFloor(),
    ceiling(),
    on('window') ? placed('window', windowAndSky(skyNow(), on('curtain'))) : '',
    on('pendant') ? placed('pendant', pendant()) : '',
    on('clock') ? placed('clock', clock()) : '',
    on('calendar') ? placed('calendar', calendar()) : '',
    on('corkboard') ? placed('corkboard', corkboard()) : '',
    on('flag') ? placed('flag', flag()) : '',
    on('bdflag') ? placed('bdflag', bdFlag()) : '',
    on('pennant') ? placed('pennant', pennant()) : '',
    on('plant') ? wallShelf(layout.plantShelf.x, layout.plantShelf.y, layout.plantShelf.w) + placed('plant', plant()) : '',
    on('jersey') ? placed('jersey', jersey(c.room.jersey)) : '',
    bookcase(shelves, c.items, on, c.room.album ?? []),
    on('rug') ? rug(layout.rug.cx, layout.rug.half, layout.rug.yb, layout.rug.yf) : '',
    desk(layout.desk.x, layout.desk.w),
    on('drawer') ? `<g transform="translate(${layout.desk.x - 18} 0)">${drawer()}</g>` : '',
    on('lamp') ? placed('lamp', lamp()) : '',
    on('rpi') ? placed('rpi', rpi()) : '',
    on('iron') ? placed('iron', iron()) : '',
    on('mug') ? placed('mug', mug()) : '',
    on('laptop') ? placed('laptop', laptop()) : '',
    on('scope') ? placed('scope', scope()) : '',
    on('envelope') ? placed('envelope', envelope()) : '',
    on('chair') ? placed('chair', chair()) : '',
    placed('console', console_()),
    on('turntable') ? placed('turntable', turntable()) : '',
    on('tv') ? placed('tv', tvSet()) : '',
    on('backpack') ? placed('backpack', backpack()) : '',
    on('kitten') && layout.bowl ? foodBowl(layout.bowl.x, layout.bowl.y, layout.bowl.w, c.room.kitten?.name.toUpperCase() === 'TODO' ? 'kitty' : c.room.kitten?.name) : '',
    on('ball') ? placed('ball', ball()) : '',
  ];
  const allDefs = defs();
  return `<svg class="room-svg" viewBox="0 0 ${SCENE.w} ${SCENE.h}" preserveAspectRatio="xMidYMax meet" role="group" aria-label="Rahat Khan's room. Every object you can use is a button; the Room guide in the footer lists them all.">${allDefs}${pinnedPatterns(allDefs, scales)}<g class="scene">${parts.join('')}</g></svg>`;
}
