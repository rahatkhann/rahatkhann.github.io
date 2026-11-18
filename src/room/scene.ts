/**
 * Composes the room illustration (one inline SVG, 1600 × 1000 scene) from the art modules and
 * content/room.json. Back to front: wall/floor → window, pendant, clock → wall decor → bookcase →
 * desk corner → media console → floor objects.
 */
import { defs } from './art/defs';
import { clock, pendant, rug, skyNow, wallAndFloor, windowAndSky } from './art/base';
import { arduino, chair, desk, drawer, envelope, iron, lamp, laptop, mug, scope } from './art/desk';
import { bookcase } from './art/bookcase';
import { ball, calendar, corkboard, plant } from './art/right';
import { console_, flag, jersey, turntable, tvSet } from './art/media';
import type { Content } from '../types';

export const SCENE = { w: 1600, h: 1000 };

export function sceneSVG(c: Content): string {
  const on = (k: string) => c.room.objects[k]?.on !== false;
  const shelves = c.site.shelves.filter((s) => c.items.some((i) => i.type === s.type));
  const parts = [
    wallAndFloor(),
    on('window') ? windowAndSky(skyNow(), on('curtain')) : '',
    on('pendant') ? pendant() : '',
    on('clock') ? clock() : '',
    on('calendar') ? calendar() : '',
    on('corkboard') ? corkboard() : '',
    on('flag') ? flag() : '',
    on('jersey') ? jersey(c.room.jersey) : '',
    bookcase(shelves, c.items, on),
    on('rug') ? rug() : '',
    desk(),
    on('drawer') ? drawer() : '',
    on('lamp') ? lamp() : '',
    on('arduino') ? arduino() : '',
    on('iron') ? iron() : '',
    on('mug') ? mug() : '',
    on('laptop') ? laptop() : '',
    on('scope') ? scope() : '',
    on('envelope') ? envelope() : '',
    on('chair') ? chair() : '',
    console_(),
    on('turntable') ? turntable() : '',
    on('tv') ? tvSet() : '',
    on('plant') ? plant() : '',
    on('ball') ? ball() : '',
  ];
  return `<svg class="room-svg" viewBox="0 0 ${SCENE.w} ${SCENE.h}" preserveAspectRatio="xMidYMax meet" role="img" aria-label="Rahat Khan's room: a desk by the window, a tall bookcase with four shelves, a TV and a jersey on the wall" focusable="false">${defs()}<g class="scene">${parts.join('')}</g></svg>`;
}
