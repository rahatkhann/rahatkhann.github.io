/** Shared SVG defs for the room: hatching patterns, stipple, and the ink/colour layer styles. */
import { INK, SPOT, PAPER } from './kit';

/** Deterministic pseudo-random for stipple layouts. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function stipple(id: string, size: number, count: number, r: number, seed: number, fillColor: string = INK) {
  const rnd = rng(seed);
  let dots = '';
  for (let i = 0; i < count; i++) dots += `<circle cx="${(rnd() * size).toFixed(1)}" cy="${(rnd() * size).toFixed(1)}" r="${(r * (0.7 + rnd() * 0.6)).toFixed(2)}"/>`;
  return `<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse"><g fill="${fillColor}">${dots}</g></pattern>`;
}

/** Parallel-line hatch pattern. */
const lineP = (id: string, step: number, w: number, angle: number, op = 1) =>
  `<pattern id="${id}" width="${step}" height="${step}" patternUnits="userSpaceOnUse" patternTransform="rotate(${angle})"><line x1="0" y1="0" x2="0" y2="${step}" stroke="${INK}" stroke-width="${w}" stroke-opacity="${op}"/></pattern>`;

/** Cross-hatch (two directions). */
const crossP = (id: string, step: number, w: number) =>
  `<pattern id="${id}" width="${step}" height="${step}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V${step}M0 0H${step}" stroke="${INK}" stroke-width="${w}"/></pattern>`;

export function defs(): string {
  return `<defs>
  <style>
    .k{fill:none;stroke:${INK};stroke-linecap:round;stroke-linejoin:round}
    .c{transform:translate(1.4px,1px);mix-blend-mode:multiply}
    .t-cap{font-family:var(--font-sans);font-weight:600;letter-spacing:.14em;text-transform:uppercase;fill:${INK}}
    .t-serif{font-family:var(--font-display);fill:${INK}}
  </style>
  ${lineP('h45', 4.2, 0.6, 45)}
  ${lineP('h45d', 2.6, 0.6, 45)}
  ${lineP('h135', 4.2, 0.6, -45)}
  ${crossP('x45', 4, 0.55)}
  ${crossP('x45d', 2.7, 0.6)}
  ${lineP('hh', 4, 0.5, 90)}
  ${lineP('hhd', 2.6, 0.55, 90)}
  ${lineP('hv', 5, 0.5, 0)}
  ${lineP('wall', 11, 0.45, 0, 0.2)}
  ${stipple('stip', 22, 26, 0.55, 7)}
  ${stipple('stipd', 16, 40, 0.6, 11)}
  ${stipple('cork', 14, 34, 0.75, 23, '#5c3d15')}
  <pattern id="weave" width="12" height="8" patternUnits="userSpaceOnUse"><path d="M0 6 3 2 6 6 9 2 12 6" fill="none" stroke="${INK}" stroke-width=".7"/><path d="M0 8h12" stroke="${PAPER}" stroke-width=".8" stroke-opacity=".5"/></pattern>
  <pattern id="flecks" width="40" height="40" patternUnits="userSpaceOnUse"><g fill="${SPOT.ochre}"><circle cx="6" cy="9" r=".8"/><circle cx="27" cy="31" r=".7"/></g></pattern>
  </defs>`;
}

/** Paper grain: an SVG turbulence tile repeated as a background (never stretched), on its own
 * multiplied layer above the scene so animations underneath never re-run the filter. */
const GRAIN_TILE = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320"><filter id="g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="4" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .1  0 0 0 0 .07  0 0 0 0 .05  0 0 0 -1.2 .72"/></filter><rect width="320" height="320" filter="url(#g)"/></svg>`;
export const GRAIN_HTML = `<div class="room-grain" aria-hidden="true" style="background-image:url(&quot;data:image/svg+xml,${encodeURIComponent(GRAIN_TILE)}&quot;)"></div>`;
