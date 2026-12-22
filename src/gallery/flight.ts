import redDust from './dust.webp?url';
import blueDust from './dust-blue.webp?url';
import purpleDust from './dust-purple.webp?url';

// trails: four streak colours, then the white-hot tip they share. aura: the
// soft halo around a light. core and flare: every light source, engines included.
// ember: the fire of the opening blast.
const palettes = {
  red: {
    dust: redDust,
    trails: ['#ff6a3c', '#6fa8ff', '#ffc79a', '#ff4d7e', '#fff6ea'],
    aura: ['#ff9d5c', '#f9502fc4', '#b81c3780', '#5a0b5534', '#1b092600'],
    core: ['#fffaf0', '#ffdcae', '#ff945cca', '#fa423563', '#b7103200'],
    flare: ['#ffe7cc', '#ff965fcf', '#ff594853', '#dc183400'],
    ember: '#ff7a1f', rim: '255,190,150', hull: ['#4a222b', '#0d0609'], sky: '#07030a'
  },
  blue: {
    dust: blueDust,
    trails: ['#3f9bff', '#a9e6ff', '#ff9a5c', '#7c86ff', '#f2fcff'],
    aura: ['#7fdcff', '#258effc4', '#105bc980', '#0541aa34', '#05105c00'],
    core: ['#f6ffff', '#b6f3ff', '#6ce8ffca', '#369eff63', '#005aff00'],
    flare: ['#e1faff', '#74dfffcf', '#4a95ff53', '#2670ff00'],
    ember: '#2f8dff', rim: '170,226,255', hull: ['#1d3a5c', '#050a12'], sky: '#02060f'
  },
  purple: {
    dust: purpleDust,
    trails: ['#9b7bff', '#79bcff', '#ffb07a', '#f27ad6', '#fff5ff'],
    aura: ['#ffc399', '#fd8eaece', '#cc5fc782', '#6841c643', '#4620af00'],
    core: ['#fff8f2', '#ffdcbd', '#ffb3b4bc', '#ff85bf4c', '#dc69f500'],
    flare: ['#ffe7d9', '#e2c5fcbd', '#948dff47', '#5379ff00'],
    ember: '#ff8a4a', rim: '226,196,255', hull: ['#3a2563', '#0a0616'], sky: '#060410'
  },
};

const duration = 2950;
const revealAt = 2180;
const jumpAt = .24; // of the flight: the blast collapses to a point and the ship goes to light speed

const smooth = (a: number, b: number, t: number) => {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

// Bake the gradients once. Each frame only projects stars and draws sprites.
function sprite(width: number, stops: [number, string][], line = false) {
  const image = document.createElement('canvas');
  image.width = width;
  image.height = line ? 8 : width;
  const ctx = image.getContext('2d')!;
  const r = width / 2;
  const g = line ? ctx.createLinearGradient(0, 0, width, 0) : ctx.createRadialGradient(r,r,0,r,r,r);
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, image.height);
  if (line) {
    const mask = ctx.createLinearGradient(0,0,0,8);
    mask.addColorStop(0,'transparent');
    mask.addColorStop(.5,'white');
    mask.addColorStop(1,'transparent');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = mask;
    ctx.fillRect(0,0,width,8);
  }
  return image;
}

// The blast: hot embers around a white centre, flecked with jagged dark debris.
function fireball(ember: HTMLCanvasElement, hot: HTMLCanvasElement, sky: string) {
  const image = document.createElement('canvas');
  image.width = image.height = 640;
  const c = image.getContext('2d')!;
  c.translate(320,320);
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 1100; i++) {
    const a = Math.random()*2*Math.PI, r = 300 * Math.random() ** .85;
    const size = (2 + Math.random() ** 4 * 78) * (1.2 - r / 330);
    c.globalAlpha = size > 24 ? .1 : .35 + Math.random() * .5;
    c.drawImage(ember, r*Math.cos(a)-size, r*Math.sin(a)-size, size*2, size*2);
  }
  c.globalAlpha = 1;
  c.drawImage(hot,-230,-230,460,460);
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = sky;
  for (let i = 0; i < 190; i++) {
    const a = Math.random()*2*Math.PI, r = 70 + 220 * Math.random(), size = 1.5 + Math.random() ** 4 * 11;
    c.globalAlpha = .4 + Math.random() * .5;
    c.beginPath();
    for (let j = 0; j < 5; j++) {
      const b = a + j*1.257, reach = size * (.45 + Math.random() * .9);
      c.lineTo(r*Math.cos(a) + reach*Math.cos(b), r*Math.sin(a) + reach*Math.sin(b));
    }
    c.fill();
  }
  return image;
}

// An original courier seen from behind and a little above, nose toward the
// vanishing point. One unit is half its wingspan. Its lights are drawn per frame.
const nozzles: [number, number][] = [[-.235,.115],[.235,.115]];
const wingtips: [number, number][] = [[-.97,.235],[.97,.235]];
function courier(rim: string, hull: string[]) {
  const image = document.createElement('canvas');
  image.width = 800;
  image.height = 500;
  const c = image.getContext('2d')!;
  c.translate(400,280);
  c.scale(380,380);
  c.lineJoin = c.lineCap = 'round';
  const path = (points: number[]) => {
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i],points[i+1]);
  };
  const plate = (points: number[], from: string, to: string, y0: number, y1: number) => {
    const g = c.createLinearGradient(0,y0,0,y1);
    g.addColorStop(0,from);
    g.addColorStop(1,to);
    path(points);
    c.closePath();
    c.fillStyle = g;
    c.fill();
  };
  // Edges facing the light ahead catch it, fading toward the wingtips.
  const edge = (points: number[], light: number, width = .011) => {
    const g = c.createRadialGradient(0,-.62,0,0,-.62,1.35);
    g.addColorStop(0,`rgba(${rim},${light})`);
    g.addColorStop(1,`rgba(${rim},${light*.2})`);
    path(points);
    c.lineWidth = width;
    c.strokeStyle = g;
    c.stroke();
  };
  const [lit, dark] = hull;
  for (const s of [-1,1]) {
    plate([s*.1,-.34, s*.27,-.06, s*.97,.2, s*.99,.27, s*.42,.21, 0,.2], lit, dark, -.36, .24);   // wing, upper face
    plate([s*.42,.21, s*.99,.27, s*.97,.2, s*.6,.17], dark, '#000', .15, .28);                    // trailing edge
    plate([s*.45,.03, s*.62,.09, s*.64,.18, s*.5,.16], `rgba(${rim},.13)`, `rgba(${rim},.02)`, .02, .18);
    edge([s*.1,-.34, s*.27,-.06, s*.97,.2], .95);
    plate([s*.2,-.02, s*.4,-.3, s*.45,-.29, s*.33,.1], lit, dark, -.3, .1);                       // canted tail
    edge([s*.2,-.02, s*.4,-.3, s*.45,-.29], .75, .008);
    plate([0,-.66, s*.075,-.46, s*.15,-.08, s*.11,.19, 0,.21], s < 0 ? lit : dark, dark, -.66, .2); // spine
    edge([0,-.66, s*.075,-.46, s*.15,-.08], .9, .009);
  }
  plate([0,-.5, .036,-.37, .03,-.17, 0,-.12, -.03,-.17, -.036,-.37], `rgba(${rim},.85)`, `rgba(${rim},.1)`, -.5, -.12); // canopy
  for (const [x,y] of nozzles) {
    const g = c.createLinearGradient(0,y-.13,0,y+.13);
    g.addColorStop(0,lit);
    g.addColorStop(1,'#000');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x,y,.125,0,2*Math.PI);
    c.fill();
    c.lineWidth = .008;
    c.strokeStyle = `rgba(${rim},.45)`;
    c.beginPath();
    c.arc(x,y,.121,Math.PI*1.08,Math.PI*1.92);
    c.stroke();
    c.fillStyle = '#000';
    c.beginPath();
    c.arc(x,y,.088,0,2*Math.PI);
    c.fill();
  }
  return image;
}

function starfield(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const clouds = new Image();
  const theme = document.documentElement.dataset.theme;
  const p = palettes[theme === 'blue' || theme === 'purple' ? theme : 'red'];
  clouds.src = p.dust;
  const trails = p.trails.slice(0, 4).map(color =>
    sprite(128, [[0, color+'00'], [.62, color+'6b'], [.94, color], [1, p.trails[4]]], true));
  // Wide, tipless versions of the same colours: the tunnel's smeared clouds.
  const smears = p.trails.slice(0, 4).map(color =>
    sprite(128, [[0, color+'00'], [.45, color+'8c'], [.8, color+'8c'], [1, color+'00']], true));
  const gradient = (width: number, stops: number[], colors: string[]) =>
    sprite(width, stops.map((offset, i) => [offset, colors[i]]));
  const aura = gradient(512, [0, .1, .32, .62, 1], p.aura);
  const core = gradient(384, [0, .08, .18, .42, 1], p.core);
  const flare = gradient(512, [0, .1, .42, 1], p.flare);
  const ember = sprite(64, [[0, p.trails[4]], [.18, p.ember], [.5, p.ember+'66'], [1, p.ember+'00']]);
  const blast = fireball(ember, core, p.sky);
  const ship = courier(p.rim, p.hull);
  const stars = Array.from({length: innerWidth < 760 ? 700 : 1500}, (_, i) => {
    const angle = Math.random() * 2 * Math.PI;
    // Different depths cross the camera at different speeds. A small offset
    // between passes keeps the same streak from repeating in the same lane.
    const smear = i % 13 === 0;
    return { speed: .65 + Math.random() * .72, u: Math.cos(angle), v: Math.sin(angle), z: Math.random(),
      r: smear ? .05 + Math.random() * .22 : .012 + Math.random() ** 1.72 * .29,
      light: Math.random() ** 2, wide: smear ? 9 + Math.random() * 24 : 1,
      trail: (smear ? smears : trails)[(i / (smear ? 13 : 1)) % 4 | 0] };
  });
  let w = 0, h = 0, lite = false;
  function resize() {
    const ratio = Math.min(1.5, devicePixelRatio, (lite ? 780 : 1120) / Math.max(innerWidth, innerHeight));
    w = canvas.width = Math.round(innerWidth * ratio);
    h = canvas.height = Math.round(innerHeight * ratio);
  }
  resize();
  function draw(progress: number) {
    const jump = smooth(jumpAt - .015, jumpAt + .1, progress);
    const bloom = smooth(.76, 1, progress);
    const past = Math.max(0, progress - jumpAt);
    const flight = .32*progress + 5.1*past**1.25 - 9*Math.max(0,progress-.82)**2;
    const distance = .35*progress + 3.1*past**1.2;
    const span = Math.hypot(w,h), scale = Math.min(w,h);
    const cx = w * .5, cy = h * .5;
    // A light source: added to what is behind it, never painted over it.
    const glow = (image: HTMLCanvasElement, x: number, y: number, rx: number, ry: number, opacity: number) => {
      if (opacity < .01) return;
      ctx.setTransform(1,0,0,1,x,y);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, opacity);
      ctx.drawImage(image,-rx,-ry,2*rx,2*ry);
      ctx.globalCompositeOperation = 'source-over';
    };
    ctx.setTransform(1,0,0,1,cx,cy);
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.sky;
    ctx.fillRect(-cx,-cy,w,h);
    if (clouds.naturalWidth) {
      // Exponential zoom keeps the apparent speed up. Dissolve into the
      // next rotated cloud before the current one runs out of detail.
      const layer = Math.floor(distance);
      const phase = distance - layer;
      const mix = smooth(.68, 1, phase);
      const width = Math.max(w, h * 4 / 3) * 1.12 * 3.4 ** phase;
      const opacity = .2 + jump * .3;
      for (let i = 0; i <= 1; i++) {
        if (i && !mix) break;
        const sign = (layer + i) % 2 ? -1 : 1;
        ctx.setTransform(sign, 0, 0, sign, cx, cy);
        const size = i ? Math.max(width / 3.4, Math.max(w, h * 4 / 3)) : width;
        ctx.globalAlpha = i ? opacity * mix : opacity * (1 - mix) / (1 - opacity * mix);
        const sw = clouds.naturalWidth * w / size;
        const sh = clouds.naturalHeight * h / (size * .75);
        ctx.drawImage(clouds, (clouds.naturalWidth-sw)/2, (clouds.naturalHeight-sh)/2,
          sw, sh, -cx, -cy, w, h);
      }
    }
    // The blast swells, then is sucked back into the point the ship jumps through.
    const collapse = smooth(jumpAt * .5, jumpAt, progress);
    if (progress < jumpAt) {
      const size = scale * (.3 + .3 * smooth(0, jumpAt * .7, progress)) * (1 - .93 * collapse);
      glow(ember, cx, cy, size*1.9, size*1.9, .32);
      ctx.setTransform(1,0,0,1,cx,cy);
      ctx.rotate(progress * .9);
      ctx.globalAlpha = 1;
      ctx.drawImage(blast,-size,-size,2*size,2*size);
    }
    const flash = Math.exp(-(((progress - jumpAt) / .038) ** 2));
    glow(aura, cx, cy, scale*(.2 + .5*flash), scale*(.2 + .5*flash), .75*flash + .3*jump*(1-bloom));
    // A second, earlier camera position gives the projected exposure trail.
    const shutter = (.012 + .3 * jump) * (1 - .92 * bloom);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < stars.length; i++) {
      const star = stars[i];
      const smear = star.wide > 1;
      if (smear ? jump < .05 || (lite && i % 2) : star.light < (lite ? .08 : .01) + .26 * bloom) continue;
      const pass = star.z + flight * star.speed;
      const z = 1 - (pass % 1);
      const u = Math.floor(pass) % 2 ? -star.u : star.u;
      const v = Math.floor(pass) % 4 >= 2 ? -star.v : star.v;
      const d = star.r / z;
      const tail = star.r / (z + shutter * star.speed * (smear ? 2.4 : 1));
      // Skip a streak only once its whole length has left the frame.
      if (d < .025 || Math.abs(star.u*tail*span) > cx || Math.abs(star.v*tail*span) > cy) continue;
      const length = Math.max(1.5, span * (d - tail));
      const thickness = Math.max(1.5, scale * (.0013 + star.light * (.003 + .0022 * jump)) * (.65 + Math.min(d,1) * 2)) * star.wide;
      ctx.setTransform(u,v,-v,u,cx,cy);
      ctx.globalAlpha = (smear ? .8 * jump : .3 + .7 * star.light) * smooth(1,.76,z) * (1 - .86 * bloom);
      ctx.drawImage(star.trail, span * d - length,-thickness * .5,length,thickness);
    }
    ctx.globalCompositeOperation = 'source-over';
    glow(core, cx, cy, scale*(.03 + .3*flash), scale*(.03 + .3*flash), flash);
    glow(flare, cx, cy, scale*(.2 + 1.1*flash), scale*.022, .9*flash);
    // The ship: a speck against the blast, then close enough to ride behind,
    // weaving through the tunnel, then gone into the light ahead.
    const dive = smooth(.7, .96, progress);
    const near = smooth(jumpAt * .8, .62, progress);
    const half = scale * (.05 + .27 * near) * (1 - dive) ** 1.6;
    if (half > 1.5) {
      const sway = progress * 11;
      const x = cx + scale * (.13 - .1 * near + .075 * near * Math.sin(sway)) * (1 - dive);
      const y = cy + scale * (.045 + .13 * near + .022 * near * Math.sin(sway * 1.7)) * (1 - dive);
      const bank = -.34 * (1 - near) + .3 * near * Math.cos(sway);
      const thrust = .7 + .5 * flash + .25 * jump + .06 * Math.sin(progress * 160);
      ctx.setTransform(1,0,0,1,x,y);
      ctx.rotate(bank);
      ctx.globalAlpha = 1;
      ctx.drawImage(ship,-400/380*half,-280/380*half,800/380*half,500/380*half);
      const cos = Math.cos(bank), sin = Math.sin(bank);
      for (const [nx,ny] of nozzles) {
        const ex = x + (nx*cos - ny*sin)*half, ey = y + (nx*sin + ny*cos)*half;
        glow(aura, ex, ey, half*.34*thrust, half*.34*thrust, .5);
        glow(core, ex, ey, half*.2*thrust, half*.2*thrust, 1);
        glow(flare, ex, ey, half*.7*thrust, half*.022, .5 * jump);
      }
      for (const [nx,ny] of wingtips)
        glow(core, x + (nx*cos - ny*sin)*half, y + (nx*sin + ny*cos)*half, half*.055, half*.055, .9);
    }
    // Bring the light at the vanishing point up to meet the camera, just
    // before the photo sphere takes its place.
    const size = scale * (.05*jump + .34*bloom);
    glow(core, cx, cy, size, size, .55*jump + .4*bloom);
    glow(flare, cx, cy, scale * (.16*jump + .72*bloom), scale * (.005 + .018*bloom), .5*jump + .3*bloom);
  }
  function simplify() {
    lite = true;
    resize();
  }
  return { draw, resize, simplify };
}

export function enterSite(home: HTMLElement, reduced: MediaQueryList, reveal: (skip: boolean) => void, replay: boolean) {
  // Initial load includes fetching scripts. A palette change has its own clock.
  const origin = replay ? performance.now() : 0;
  if (!replay && !document.body.classList.contains('arriving')) return;
  if (document.hidden || reduced.matches || (!replay && performance.now() > 1100)) {
    document.body.classList.remove('arriving');
    return;
  }
  const overlay = document.createElement('div');
  overlay.className = 'flight';
  overlay.innerHTML = '<canvas aria-hidden="true"></canvas><button type="button">Skip intro <span aria-hidden="true">↗</span></button>';
  const canvas = overlay.querySelector('canvas')!;
  const field = starfield(canvas);
  const controller = new AbortController();
  const options = { signal: controller.signal };
  const start = performance.now() - origin;
  const returnFocus = replay ? home.querySelector<HTMLButtonElement>('.palette-toggle') : null;
  let frame = 0, shown = false;
  let previous = 0, now = start, slow = 0, simplified = false;
  const show = (skip: boolean) => {
    if (shown) return;
    shown = true;
    document.body.classList.remove('arriving');
    reveal(skip);
  };
  function finish() {
    if (controller.signal.aborted) return;
    controller.abort();
    clearTimeout(timeout);
    cancelAnimationFrame(frame);
    show(true);
    home.inert = false;
    overlay.remove();
    returnFocus?.focus({ preventScroll: true });
  }
  // Only a safety net for a tab that stops drawing. The frames keep the time.
  const timeout = window.setTimeout(finish, 4600);
  function tick(timestamp: number) {
    const gap = previous ? timestamp - previous : 0;
    previous = timestamp;
    // A cold graphics card can hold the first frames for most of a second.
    // Wait for it, rather than skipping the opening.
    now += Math.min(gap, 50);
    if (now >= duration) return finish();
    // Sustained missed frames trigger a single resolution drop, never a
    // change to the flight speed or to the portfolio's own canvas quality.
    if (!simplified && gap && now - start > 80) {
      slow = Math.max(0, slow + (gap > 22 ? 3 : -1));
      if (slow >= 6) {
        field.simplify();
        simplified = true;
      }
    }
    if (now < revealAt) {
      field.draw((now - start) / (revealAt - start));
      frame = requestAnimationFrame(tick);
      return;
    }
    // Stop the flight loop before the globe starts drawing. Composite the
    // final glow without reallocating the canvas during the crossfade.
    field.draw(1);
    show(false);
    overlay.classList.add('release');
    const timing = { duration: duration - now, easing: 'ease-in-out', fill: 'forwards' as const };
    overlay.animate([{ opacity: 1 }, { opacity: 0 }], timing).onfinish = finish;
  }
  try { sessionStorage.setItem('rk-intro', 'seen'); } catch { /* storage disabled */ }
  home.inert = true;
  document.body.append(overlay);
  overlay.addEventListener('click', finish, options);
  window.addEventListener('resize', () => { if (!shown) field.resize(); }, options);
  window.addEventListener('popstate', finish, { ...options, capture: true });
  overlay.addEventListener('wheel', e => e.preventDefault(), { ...options, passive: false });
  document.addEventListener('visibilitychange', finish, options);
  reduced.addEventListener('change', finish, options);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter' || e.key === 'Tab') {
      if (e.key !== 'Tab') e.preventDefault();
      finish();
    }
  }, { capture: true, signal: controller.signal });
  tick(origin + start);
}
