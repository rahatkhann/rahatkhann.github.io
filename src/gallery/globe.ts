import type { Item } from '../types';
import { imageFor, photo } from './photos';

type Tile = {
  x: number; y: number; z: number; radius: number; size: number; pick: number; lift: number; alpha: number;
  px: number; py: number; depth: number; width: number; height: number; src: number; previous: number;
};

function constellation(count: number): Tile[] {
  // Fibonacci spacing keeps the silhouette round even near the poles. Seeded
  // jitter and slightly different radii break up the latitude bands in motion.
  let seed = 7021;
  const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  return Array.from({ length: count }, (_, i) => {
    const y = 1 - 2 * (i + random()) / count;
    const angle = i * 2.39996323 + random() * .105;
    const ring = Math.sqrt(1 - y * y);
    return {
      x: ring * Math.cos(angle), y, z: ring * Math.sin(angle),
      radius: .88 + random() * .12, size: .52 + random() * .67, pick: random(), lift: 0, alpha: 1,
      px: 0, py: 0, depth: 0, width: 0, height: 0, src: 0, previous: 0,
    };
  });
}

export function createGlobe(canvas: HTMLCanvasElement, onHover: (item?: Item) => void, onOpen: (item: Item, origin?: DOMRect) => void) {
  const ctx = canvas.getContext('2d')!;
  const atlas = document.createElement('canvas');
  const sheet = atlas.getContext('2d')!;
  const tw = 92, th = 114;
  const thumbs = new Map<string, number>();
  let interactiveHover = false, active = false, auto = true, reduced = false;
  let tiles = constellation(425), items: Item[] = [], owners: Item[] = [];
  let hovered: Tile | undefined, feature: Item | undefined;
  let size = 0, last = 0, frame = 0, zoom = 1, intro = 0;
  let yaw = .47, pitch = -.19, vx = 0, vy = 0;
  let pointer = -1, startX = 0, startY = 0, x = 0, y = 0, stamp = 0, moved = false;
  let pressed: Item | undefined;
  let pressedRect: DOMRect | undefined;
  let blend = 1, startXOffset = 0, startYOffset = 0;
  let cancelFold: (() => void) | undefined;

  function schedule() {
    if (active && !document.hidden && !frame) frame = requestAnimationFrame(paint);
  }

  // One small texture sheet, downsampled once. No full-size image resizing in the loop.
  const capacity = 8;
  atlas.width = capacity * tw;
  atlas.height = capacity * th;
  function add(item: Item, url: string) {
    if (thumbs.has(url)) return thumbs.get(url)!;
    const i = thumbs.size;
    thumbs.set(url, i);
    owners.push(item);
    if (i >= capacity * (atlas.height / th)) {
      const copy = document.createElement('canvas');
      copy.width = atlas.width;
      copy.height = atlas.height;
      copy.getContext('2d')!.drawImage(atlas, 0, 0);
      atlas.height *= 2;
      sheet.drawImage(copy, 0, 0);
    }
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      const scale = Math.min(img.width / tw, img.height / th);
      sheet.imageSmoothingQuality = 'high';
      sheet.drawImage(img, (img.width - tw * scale) / 2, (img.height - th * scale) / 2,
        tw * scale, th * scale, i % capacity * tw, Math.floor(i / capacity) * th, tw, th);
      schedule();
    };
    img.src = url;
    return i;
  }

  function assign() {
    const indices: number[] = [];
    for (const item of items) {
      indices.push(add(item, photo(item)));
      for (let i = 1; imageFor(item.id + '-' + i); i++) indices.push(add(item, imageFor(item.id + '-' + i)));
    }
    for (const [name, id] of [['la', 'about'], ['scope', 'makers']]) {
      const owner = items.find(i => i.id === id);
      if (owner) indices.push(add(owner, imageFor(name)));
    }
    // Keep repeat photographs on different parts of the sphere. Distances
    // on its surface are stable even after the visitor rotates the globe.
    const previous = new Map<number, Tile[]>();
    for (const t of tiles) {
      const first = Math.floor(t.pick * indices.length);
      let best = Infinity;
      for (let j = 0; j < indices.length; j++) {
        const src = indices[(first + j) % indices.length];
        let nearest = -1;
        for (const other of previous.get(src) ?? []) {
          nearest = Math.max(nearest, t.x * other.x + t.y * other.y + t.z * other.z);
        }
        if (nearest < best) { best = nearest; t.src = src; }
        if (best < .89) break;
      }
      if (!previous.has(t.src)) previous.set(t.src, []);
      previous.get(t.src)!.push(t);
    }
  }

  function resize() {
    const width = canvas.clientWidth;
    if (!width) return;
    size = width;
    const resolution = Math.min(1480, Math.round(width * devicePixelRatio));
    canvas.width = canvas.height = resolution;
    ctx.setTransform(resolution / width, 0, 0, resolution / width, 0, 0);
    const count = width < 520 ? 245 : 425;
    if (tiles.length !== count) {
      tiles = constellation(count);
      yaw = .47; pitch = -.19;
      if (items.length) assign();
    }
    schedule();
  }
  new ResizeObserver(resize).observe(canvas);

  function draw(t: Tile, emphasis = 1) {
    const w = t.width * emphasis, h = t.height * emphasis;
    if (blend < 1 && t.previous !== t.src) {
      const alpha = ctx.globalAlpha;
      const mix = Math.max(0, Math.min(1, blend * 1.6 - t.pick * .6));
      ctx.globalAlpha = alpha * (1 - mix);
      ctx.drawImage(atlas, t.previous % capacity * tw, Math.floor(t.previous / capacity) * th, tw, th,
        t.px - w / 2, t.py - h / 2, w, h);
      ctx.globalAlpha = alpha * mix;
    }
    ctx.drawImage(atlas, t.src % capacity * tw, Math.floor(t.src / capacity) * th, tw, th,
      t.px - w / 2, t.py - h / 2, w, h);
  }

  function paint(now: number) {
    frame = 0;
    if (!size || !active || !items.length) return;
    const dt = last ? Math.min(.045, (now - last) / 1000) : 1 / 60;
    last = now;
    const spinning = auto && pointer === -1 && !hovered;
    if (pointer === -1) {
      const damping = Math.exp(-dt * (hovered ? 17 : 4.5));
      vx *= damping;
      vy *= damping;
      yaw += (vx + (spinning ? .112 : 0)) * dt;
      pitch += (vy + (spinning ? .024 : 0)) * dt;
    }
    const target = feature ? 1.055 : 1;
    zoom += (target - zoom) * (reduced ? 1 : 1 - Math.exp(-dt * 8));
    intro = reduced ? 1 : Math.min(1, intro + dt * 1.5);
    blend = reduced ? 1 : Math.min(1, blend + dt * 2.2);
    const half = size * .5, radius = half * .79 * zoom;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    // Compose each drag in camera space. After a vertical half turn, dragging
    // right must still move the front surface to the right.
    yaw = pitch = 0;
    let settling = false;
    const ease = reduced ? 1 : 1 - Math.exp(-dt * 18);
    const unit = radius * (tiles.length < 300 ? .096 : .073);
    ctx.clearRect(0, 0, size, size);
    for (const t of tiles) {
      const a = cy * t.x + sy * t.z;
      const b = cy * t.z - sy * t.x;
      t.x = a;
      t.z = sp * t.y + cp * b;
      t.y = cp * t.y - sp * b;
      t.depth = t.z * t.radius;
      // Weak perspective keeps distant pictures readable and edges circular.
      const scale = 1 / (1 - .17 * t.depth);
      const fold = intro === 1 ? 0 : (1 - intro) ** (2.1 + 1.45 * t.pick);
      const spread = radius * scale * t.radius * (1 - .91 * fold);
      t.px = half + startXOffset * fold + a * spread;
      t.py = half + startYOffset * fold + t.y * spread;
      t.width = unit * t.size * scale * (1 + .23 * t.depth) * (1 - .48 * fold);
      t.height = t.width * th / tw;
    }
    tiles.sort((a, b) => a.depth - b.depth);
    const fade = Math.min(1, intro * 2.8);
    for (const t of tiles) {
      const targetAlpha = feature && owners[t.src] !== feature ? .17 : 1;
      const lift = t === hovered && !feature ? 1 : 0;
      t.alpha += (targetAlpha - t.alpha) * ease;
      t.lift += (lift - t.lift) * ease;
      if (Math.abs(t.alpha - targetAlpha) + Math.abs(t.lift - lift) > .004) settling = true;
      ctx.globalAlpha = Math.min(1, .84 + .48 * t.depth) * fade * t.alpha;
      if (t !== hovered || feature) draw(t, 1 + .9 * t.lift);
    }
    ctx.globalAlpha = 1;
    if (hovered && !feature) draw(hovered, 1 + .9 * hovered.lift);
    if (spinning || settling || Math.abs(vx) + Math.abs(vy) > .001 || intro < 1 || blend < 1 || Math.abs(target - zoom) > .001) schedule();
  }

  function hit(px: number, py: number, pad = 1) {
    for (let i = tiles.length - 1; i >= 0; i--) {
      const t = tiles[i];
      if (Math.abs(px - t.px) < t.width / 2 + pad && Math.abs(py - t.py) < t.height / 2 + pad) return t;
    }
  }
  function hover(tile?: Tile) {
    if (tile === hovered) return;
    hovered = tile;
    canvas.classList.toggle('over-photo', !!tile);
    onHover(tile ? owners[tile.src] : undefined);
    schedule();
  }
  canvas.onpointerdown = e => {
    if (pointer !== -1 || !e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    pointer = e.pointerId;
    startX = x = e.clientX;
    startY = y = e.clientY;
    stamp = e.timeStamp;
    moved = false;
    const tile = hovered ?? hit(e.offsetX, e.offsetY, e.pointerType === 'touch' ? 7 : 1);
    const centered = Math.abs(e.offsetX - size / 2) <= size * .17 && Math.abs(e.offsetY - size / 2) <= size * .213;
    pressed = feature && centered ? feature : tile && owners[tile.src];
    const box = canvas.getBoundingClientRect();
    const width = tile ? tile.width * (1 + .9 * tile.lift) : 0;
    const height = width * th / tw;
    pressedRect = tile && !(feature && centered) ? new DOMRect(box.x + tile.px - width/2, box.y + tile.py - height/2, width, height) : undefined;
    vx = vy = 0;
    hover();
  };
  canvas.onpointermove = e => {
    if (pointer === -1) {
      if (e.pointerType === 'mouse') {
        const tile = hit(e.offsetX, e.offsetY);
        if (interactiveHover) hover(tile);
        else canvas.classList.toggle('over-photo', !!tile);
      }
      return;
    }
    if (e.pointerId !== pointer) return;
    if (!moved && Math.hypot(e.clientX - startX, e.clientY - startY) < 5) return;
    moved = true;
    const dx = (e.clientX - x) * 3.3 / size, dy = (y - e.clientY) * 3.3 / size;
    const dt = Math.max(8, e.timeStamp - stamp) / 1000;
    yaw += dx;
    pitch += dy;
    vx = .6 * vx + .4 * dx / dt;
    vy = .6 * vy + .4 * dy / dt;
    x = e.clientX; y = e.clientY; stamp = e.timeStamp;
    schedule();
  };
  canvas.onpointerleave = () => { hover(); canvas.classList.remove('over-photo'); };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => {
    if (pointer !== e.pointerId) return;
    pointer = -1;
    if (!auto || reduced || e.timeStamp - stamp > 90 || e.type !== 'pointerup') vx = vy = 0;
    vx = Math.max(-4, Math.min(4, vx));
    vy = Math.max(-4, Math.min(4, vy));
    if (!moved && pressed && e.type === 'pointerup') onOpen(pressed, pressedRect);
    schedule();
  };
  document.addEventListener('visibilitychange', () => {
    last = 0;
    if (document.hidden) { cancelAnimationFrame(frame); frame = 0; }
    else schedule();
  });
  return {
    show(group: Item[], allowHover: boolean, from?: DOMRect) {
      hover();
      interactiveHover = allowHover;
      if (items !== group) {
        blend = active && !reduced ? 0 : 1;
        for (const t of tiles) t.previous = t.src;
        items = group;
        assign();
      }
      if (from) {
        const rect = canvas.getBoundingClientRect();
        startXOffset = from.x + from.width / 2 - rect.x - rect.width / 2;
        startYOffset = from.y + from.height / 2 - rect.y - rect.height / 2;
        intro = 0;
      }
      active = true;
      last = 0;
      resize();
    },
    expand() {
      startXOffset = startYOffset = intro = 0;
      schedule();
    },
    stopFold() { cancelFold?.(); },
    fold(box: DOMRect, card: DOMRect) {
      if (reduced || !size || !box.width || !card.width) return;
      // Keep the last projected tiles while the list replaces the globe in layout.
      const layer = document.createElement('canvas');
      const c = layer.getContext('2d')!;
      layer.className = 'constellation-motion';
      layer.setAttribute('aria-hidden','true');
      const x = card.x + card.width / 2, y = card.y + card.height / 2;
      const left = Math.min(x,box.left), top = Math.min(y,box.top);
      const w = Math.max(x,box.right)-left, h = Math.max(y,box.bottom)-top;
      const ratio = Math.min(devicePixelRatio, 1280 / Math.max(w,h));
      layer.width = Math.round(w*ratio);
      layer.height = Math.round(h*ratio);
      Object.assign(layer.style,{left:left+'px',top:top+'px',width:w+'px',height:h+'px'});
      c.scale(ratio,ratio);
      document.body.append(layer);
      const start = performance.now();
      let id = 0;
      function stop() {
        cancelAnimationFrame(id);
        layer.remove();
        cancelFold = undefined;
      }
      function step(now: number) {
        const time = Math.max(0, (now-start)/570);
        if (time >= 1 || reduced) return stop();
        c.clearRect(0,0,w,h);
        for (const t of tiles) {
          const p = Math.max(0,Math.min(1,time*1.26-t.pick*.26));
          const k = 1 - p*p*(3-2*p);
          const width = t.width * (.48+.52*k), height = width*th/tw;
          c.globalAlpha = Math.min(1,.84+.48*t.depth) * t.alpha * Math.min(1,k*2);
          c.drawImage(atlas,t.src%capacity*tw,Math.floor(t.src/capacity)*th,tw,th,
            x-left+(box.x+t.px-x)*k-width/2, y-top+(box.y+t.py-y)*k-height/2,width,height);
        }
        id = requestAnimationFrame(step);
      }
      cancelFold = stop;
      step(start);
    },
    hide() {
      active = false;
      cancelAnimationFrame(frame);
      frame = 0;
      pointer = -1;
      vx = vy = 0;
      hover();
    },
    focus(item?: Item) { feature = item; schedule(); },
    motion(play: boolean, calm: boolean) {
      auto = play;
      reduced = calm;
      if (!play) vx = vy = 0;
      schedule();
    },
  };
}
