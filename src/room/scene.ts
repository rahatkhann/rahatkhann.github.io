/**
 * Composes the room illustration (one inline SVG, 1600 × 1000 scene) from the art modules and
 * content/room.json. Back to front: wall/floor → window, pendant → bookcase → desk corner →
 * right wall objects → floor objects.
 */
import { defs } from './art/defs';
import { pendant, rug, skyNow, wallAndFloor, windowAndSky } from './art/base';
import { arduino, chair, desk, envelope, iron, lamp, laptop, mug, scope } from './art/desk';
import { bookcase } from './art/bookcase';
import { ball, calendar, corkboard, jersey, plant, schematic, tvSet } from './art/right';
import type { Content } from '../types';

export const SCENE = { w: 1600, h: 1000 };

export function sceneSVG(c: Content): string {
  const on = (k: string) => c.room.objects[k] !== false;
  const shelves = c.site.shelves.filter((s) => c.items.some((i) => i.type === s.type));
  const parts = [
    wallAndFloor(),
    on('window') ? windowAndSky(skyNow(), on('curtain')) : '',
    on('pendant') ? pendant() : '',
    on('calendar') ? calendar() : '',
    on('corkboard') ? corkboard() : '',
    on('jersey') ? jersey(c.room.jersey) : '',
    on('schematic') ? schematic() : '',
    bookcase(shelves, c.items),
    on('rug') ? rug() : '',
    on('desk') ? desk() : '',
    on('lamp') ? lamp() : '',
    on('arduino') ? arduino() : '',
    on('iron') ? iron() : '',
    on('mug') ? mug() : '',
    on('laptop') ? laptop() : '',
    on('scope') ? scope() : '',
    on('envelope') ? envelope() : '',
    on('chair') ? chair() : '',
    on('tv') ? tvSet() : '',
    on('plant') ? plant() : '',
    on('ball') ? ball() : '',
  ];
  return `<svg class="room-svg" viewBox="0 0 ${SCENE.w} ${SCENE.h}" preserveAspectRatio="xMidYMax meet" role="img" aria-label="Rahat Khan's room: a desk by the window, a tall bookcase with four shelves, a TV and a jersey on the wall" focusable="false">${defs()}<g class="scene">${parts.join('')}</g></svg>`;
}
