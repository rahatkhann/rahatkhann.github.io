/**
 * Room object registry + the one interaction model every object shares.
 *
 * A feature registers an object once (`registerObject`); this module then gives it, consistently:
 *   - keyboard: tabindex 0, role=button, aria-label; Enter/Space acts; burgundy focus ring
 *   - mouse: hover lifts it 3 units, its ink outlines turn burgundy, the tag label shows, the cursor
 *     becomes the OPEN disc; click acts
 *   - touch: first tap shows the tag (and arms it), second tap acts; a tap elsewhere disarms
 *   - the Room guide: `listObjects()` (+ `runObject(id)`) lists every registered object as plain buttons
 *   - a soft click when the global sound is on (via the 'room:act' bus event)
 *
 * Rules for features:
 *   - Never animate the transform of the registered element itself (it carries the hover lift).
 *     Animate inner groups (e.g. `.record`, `.jersey-shirt`, `.flag-cloth`).
 *   - Labels/visibility come from content/room.json (objects[id]); pass `label` only for controls that
 *     are not in room.json (e.g. the weather knob).
 */
import { bus, type ActSource } from '../bus';
import { content } from '../content';
import { finePointer, reducedMotion } from '../motion';

export interface ActContext {
  source: ActSource;
  /** The element that was clicked/tapped (e.g. a specific book inside a shelf). */
  target: Element | null;
  /** The registered element. */
  el: SVGGraphicsElement;
}

export interface RoomObjectSpec {
  /** room.json object id (or a control id like 'weather-knob'). */
  id: string;
  /** Element or selector inside the room SVG. Default: `[data-obj="<id>"]`. */
  el?: SVGGraphicsElement | string;
  /** Tag text (shown in caps). Default: room.json label. */
  label?: string;
  /** aria-label. Default: the label. Make it say what happens: "Desk lamp: turn off". */
  aria?: string | (() => string);
  act: (ctx: ActContext) => void | Promise<void>;
  /** Hover cursor: the OPEN disc (default) or the plain ring. */
  cursor?: 'open' | 'default';
  /** Show the object in the Room guide (default true). */
  guide?: boolean;
  /** One sentence for the Room guide. Default: room.json objects[id].note. */
  note?: string;
  /** The room.json object this belongs to when its id differs (e.g. "photo-2" → "photos"). */
  config?: string;
}

interface Entry extends RoomObjectSpec {
  el: SVGGraphicsElement;
  label: string;
}

const entries = new Map<string, Entry>();
let svg: SVGSVGElement;
let tag: HTMLElement;
let ring: SVGRectElement;
let hot: Entry | null = null; // hovered or focused
let armed: Entry | null = null; // touch: first tap
let lastPointer: string = 'mouse';

const labelOf = (id: string) => content.room.objects[id]?.label ?? id;
const ariaOf = (e: Entry) => (typeof e.aria === 'function' ? e.aria() : e.aria) ?? e.label;
const entryFor = (t: EventTarget | null): Entry | null => {
  const el = (t as Element | null)?.closest?.('[data-rid]');
  return el ? entries.get((el as HTMLElement).dataset.rid!) ?? null : null;
};

/** An element's box in scene (root SVG) units, through any layout wrapper transforms. */
function sceneBox(el: SVGGraphicsElement): DOMRect {
  const b = el.getBBox();
  const m = (svg.getScreenCTM()?.inverse() ?? new DOMMatrix()).multiply(el.getScreenCTM() ?? new DOMMatrix());
  const pts = [new DOMPoint(b.x, b.y), new DOMPoint(b.x + b.width, b.y), new DOMPoint(b.x, b.y + b.height), new DOMPoint(b.x + b.width, b.y + b.height)].map((q) => q.matrixTransform(m));
  const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y);
  return new DOMRect(Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
}

/** Call once with the room SVG (room/index.ts does this). */
export function initObjects(roomSvg: SVGSVGElement, layer: HTMLElement): void {
  svg = roomSvg;
  tag = document.createElement('div');
  tag.className = 'room-tag';
  tag.setAttribute('aria-hidden', 'true');
  tag.hidden = true;
  layer.append(tag);
  // focus ring: one rect in the SVG, moved onto the focused object's bounding box
  ring = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  ring.classList.add('room-ring');
  ring.setAttribute('rx', '4');
  ring.style.display = 'none';
  svg.append(ring);

  svg.addEventListener('pointerover', (e) => {
    lastPointer = e.pointerType;
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    setHot(entryFor(e.target), 'hover');
  });
  svg.addEventListener('pointerout', (e) => {
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    if (entryFor(e.relatedTarget) !== hot) setHot(entryFor(e.relatedTarget), 'hover');
  });
  svg.addEventListener('pointerdown', (e) => {
    lastPointer = e.pointerType;
  });
  svg.addEventListener('click', (e) => {
    const en = entryFor(e.target);
    if (!en) {
      disarm();
      return;
    }
    // touch: first tap shows the tag, second tap acts
    if (lastPointer === 'touch' && armed !== en) {
      armed = en;
      setHot(en, 'tap');
      return;
    }
    disarm();
    run(en, 'pointer', e.target as Element);
  });
  svg.addEventListener('keydown', (e) => {
    const en = entryFor(e.target);
    if (!en || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    run(en, 'key', e.target as Element);
  });
  svg.addEventListener('focusin', (e) => setHot(entryFor(e.target), 'focus'));
  svg.addEventListener('focusout', (e) => {
    if (!entryFor(e.relatedTarget)) setHot(null, 'focus');
  });
  // the tag follows its object; hide it while the scene pans or resizes
  const hide = () => setHot(null, 'hover');
  window.addEventListener('resize', hide);
  layer.addEventListener('scroll', hide, { capture: true, passive: true });
  document.addEventListener('pointerdown', (e) => {
    if (!svg.contains(e.target as Node)) disarm();
  });
}

function disarm() {
  if (!armed) return;
  armed = null;
  setHot(null, 'tap');
}

function setHot(en: Entry | null, why: 'hover' | 'focus' | 'tap') {
  if (en === hot && why !== 'focus') return;
  if (hot) hot.el.classList.remove('is-hot');
  hot = en;
  ring.style.display = 'none';
  if (!en) {
    tag.hidden = true;
    bus.emit('cursor:state', { state: 'default' });
    return;
  }
  en.el.classList.add('is-hot');
  tag.textContent = en.label;
  tag.hidden = false;
  placeTag(en);
  if (why === 'hover' && finePointer()) bus.emit('cursor:state', { state: en.cursor === 'default' ? 'default' : 'open' });
  if (why === 'focus' && document.activeElement === en.el && en.el.matches(':focus-visible')) {
    const b = sceneBox(en.el);
    const p = 6;
    ring.setAttribute('x', String(b.x - p));
    ring.setAttribute('y', String(b.y - p));
    ring.setAttribute('width', String(b.width + 2 * p));
    ring.setAttribute('height', String(b.height + 2 * p));
    ring.style.display = '';
  }
}

/** The tag sits centred above the object (below it if there is no room), clamped to the viewport. */
function placeTag(en: Entry) {
  const r = en.el.getBoundingClientRect();
  const tw = tag.offsetWidth, th = tag.offsetHeight;
  let x = r.left + r.width / 2 - tw / 2;
  let y = r.top - th - 10;
  if (y < 8) y = r.bottom + 10;
  x = Math.max(8, Math.min(window.innerWidth - tw - 8, x));
  tag.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
}

function run(en: Entry, source: ActSource, target: Element | null) {
  bus.emit('room:act', { id: en.id, source });
  void en.act({ source, target, el: en.el });
  // labels may change after acting (e.g. "Turn the lamp off"): refresh aria
  queueMicrotask(() => en.el.setAttribute('aria-label', ariaOf(en)));
}

/** Register an interactive object. Returns null if it is not in the room (switched off in room.json). */
export function registerObject(spec: RoomObjectSpec): SVGGraphicsElement | null {
  if (content.room.objects[spec.id]?.on === false) return null;
  const el = typeof spec.el === 'string' || !spec.el ? svg.querySelector<SVGGraphicsElement>(spec.el ?? `[data-obj="${spec.id}"]`) : spec.el;
  if (!el) return null;
  const en: Entry = { guide: true, cursor: 'open', ...spec, el, label: spec.label ?? labelOf(spec.id) };
  entries.set(spec.id, en);
  el.dataset.rid = spec.id;
  el.setAttribute('tabindex', '0');
  el.setAttribute('role', 'button');
  el.setAttribute('focusable', 'true');
  el.setAttribute('aria-label', ariaOf(en));
  el.classList.add('is-interactive');
  if (!reducedMotion()) el.classList.add('can-lift');
  return el;
}

/** Act on an object as if it was clicked (Room guide, terminal). Returns false if unknown. */
export function runObject(id: string, source: ActSource = 'guide'): boolean {
  const en = entries.get(id);
  if (!en) return false;
  run(en, source, null);
  return true;
}

/** Everything registered, in scene order (for the Room guide). */
export function listObjects(): { id: string; label: string; aria: string; note: string }[] {
  return [...entries.values()]
    .filter((e) => e.guide !== false)
    .sort((a, b) => (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
    .map((e) => ({ id: e.id, label: e.label, aria: ariaOf(e), note: e.note ?? content.room.objects[e.id]?.note ?? '' }));
}

/** Objects that are in the room (room.json, on) but only decor: nothing to click. For the Room guide. */
export function listDecor(): { id: string; label: string; note: string }[] {
  return Object.entries(content.room.objects)
    .filter(([id, o]) => o.on && o.note && !entries.has(id) && ![...entries.values()].some((e) => e.config === id))
    .map(([id, o]) => ({ id, label: o.label, note: o.note! }));
}

/** The registered element of an object (for the camera), or null. */
export function objectEl(id: string): SVGGraphicsElement | null {
  return entries.get(id)?.el ?? null;
}

/** Hide the tag (and drop hover state), e.g. while the camera moves. */
export function hideTag(): void {
  if (tag) setHot(null, 'hover');
}

/** Update an object's tag text at runtime (e.g. "Lamp: on" → "Lamp: off"). */
export function setObjectLabel(id: string, label: string): void {
  const en = entries.get(id);
  if (!en) return;
  en.label = label;
  en.el.setAttribute('aria-label', ariaOf(en));
  if (hot === en) {
    tag.textContent = label;
    placeTag(en);
  }
}
