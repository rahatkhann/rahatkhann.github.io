import redDust from './dust.webp?url';
import blueDust from './dust-blue.webp?url';
import purpleDust from './dust-purple.webp?url';

const palettes = {
  red: {
    dust: redDust,
    trails: ['#ff6159', '#ffbc9d', '#ff8199', '#ffe7cc', '#fff0db'],
    aura: ['#ff7d52', '#f33d31c4', '#b81c3780', '#8c0b3534', '#5b092600'],
    core: ['#fff8e8', '#ffd7a2', '#ff945cca', '#fa423563', '#b7103200'],
    flare: ['#ffe7cc', '#ff965fcf', '#ff594853', '#dc183400'],
    planet: ['#0d0509', '#15060d', '#2c0816', '#a52629', '#ffcb92', '#ffa071', '#ff4e3199', '#f8212e55', '#a10b2d1f', '#99042400'],
    belt: ['#ff625d1c', '#ffad8b39', '#ff998273', '#ffe8ce'],
    rim: '255,225,168', sky: '#100508'
  },
  blue: {
    dust: blueDust,
    trails: ['#66bbff', '#b8eaff', '#84aaff', '#e1faff', '#eafaff'],
    aura: ['#44c8ff', '#258effc4', '#105bc980', '#0541aa34', '#05105c00'],
    core: ['#efffff', '#b6f3ff', '#6ce8ffca', '#369eff63', '#005aff00'],
    flare: ['#e1faff', '#74dfffcf', '#4a95ff53', '#2670ff00'],
    planet: ['#020712', '#020815', '#061329', '#144787', '#83ddff', '#6bcaff', '#238aff99', '#196aed55', '#0738a71f', '#0029aa00'],
    belt: ['#468eff1c', '#7ad8ff39', '#8aceff73', '#dcfaff'],
    rim: '191,247,255', sky: '#030914'
  },
  purple: {
    dust: purpleDust,
    trails: ['#97c3ff', '#dbdaff', '#ffbf8e', '#bfacff', '#fff1dc'],
    aura: ['#ffc399', '#fd8eaece', '#cc5fc782', '#6841c643', '#4620af00'],
    core: ['#fff2e6', '#ffdcbd', '#ffb3b4bc', '#ff85bf4c', '#dc69f500'],
    flare: ['#ffe7d9', '#e2c5fcbd', '#948dff47', '#5379ff00'],
    planet: ['#080513', '#100822', '#1e0d39', '#7234bc', '#ffddfa', '#dcafff', '#905aff99', '#742bee55', '#44148c1f', '#400e7a00'],
    belt: ['#9466ff1c', '#cfa4ff39', '#c4a5ff73', '#fcf0ff'],
    rim: '249,220,255', sky: '#090812'
  },
};

const duration = 2950;
const revealAt = 2180;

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

function starfield(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const clouds = new Image();
  const theme = document.documentElement.dataset.theme;
  const p = palettes[theme === 'blue' || theme === 'purple' ? theme : 'red'];
  clouds.src = p.dust;
  const trails = p.trails.slice(0, 4).map(color =>
    sprite(128, [[0, color+'00'], [.62, color+'6b'], [.94, color], [1, p.trails[4]]], true));
  const gradient = (width: number, stops: number[], colors: string[]) =>
    sprite(width, stops.map((offset, i) => [offset, colors[i]]));
  const aura = gradient(512, [0, .1, .32, .62, 1], p.aura);
  const core = gradient(384, [0, .08, .18, .42, 1], p.core);
  const flare = gradient(512, [0, .1, .42, 1], p.flare);
  // A dark body edged by scattered light. The brighter arc is painted once
  // and rotates with the orbit, independently of the camera's forward motion.
  const planet = gradient(768, [0, .39, .466, .49, .498, .502, .517, .55, .72, 1], p.planet);
  const rim = planet.getContext('2d')!;
  rim.translate(384,384);
  rim.lineCap = 'round';
  for (const [width, angle, opacity] of [[14,.78,.09],[8,.59,.18],[4,.46,.36],[2,.32,.91]]) {
    rim.beginPath();
    rim.arc(0,0,192,-angle,angle);
    rim.lineWidth = width;
    rim.strokeStyle = 'rgba(' + p.rim + ',' + opacity + ')';
    rim.stroke();
  }
  // Pre-render the dust belt's near and far arcs separately for occlusion.
  function belt(near: boolean) {
    const strip = document.createElement('canvas');
    strip.width = 1024;
    strip.height = 256;
    const c = strip.getContext('2d')!;
    c.translate(512,128);
    c.scale(1,near ? 1 : -1);
    for (let i = 0; i < 42; i++) {
      const r = 310 + Math.random() ** 2 * 180;
      c.beginPath();
      c.ellipse(0,0,r,r*.24,0,0,Math.PI);
      c.lineWidth = i % 7 ? .8 : 2;
      c.strokeStyle = i % 7 ? p.belt[0] : p.belt[1];
      c.stroke();
    }
    for (let i = 0; i < 3100; i++) {
      const a = Math.random()*Math.PI, r = 305 + Math.random() ** 1.6 * 190;
      const size = .4 + Math.random() ** 5 * 3;
      c.fillStyle = i % 6 ? p.belt[2] : p.belt[3];
      c.fillRect(r*Math.cos(a), r*.24*Math.sin(a)+(Math.random()-.5)*8, size*1.6, size);
    }
    return strip;
  }
  const far = belt(false), near = belt(true);
  const stars = Array.from({length: innerWidth < 760 ? 520 : 980}, (_, i) => {
    const angle = Math.random() * 2 * Math.PI;
    // Different depths cross the camera at different speeds. A small offset
    // between passes keeps the same streak from repeating in the same lane.
    return { speed: .65 + Math.random() * .72, u: Math.cos(angle), v: Math.sin(angle), z: Math.random(),
      r: .012 + Math.random() ** 1.72 * .29, light: Math.random() ** 2, trail: trails[i % 4] };
  });
  let w = 0, h = 0, lite = false;
  function resize() {
    const ratio = Math.min(1.5, devicePixelRatio, (lite ? 780 : 1120) / Math.max(innerWidth, innerHeight));
    w = canvas.width = Math.round(innerWidth * ratio);
    h = canvas.height = Math.round(innerHeight * ratio);
  }
  resize();
  function draw(progress: number) {
    const approach = smooth(0, 1, progress);
    const bloom = smooth(.71, 1, progress);
    const flight = 1.15*progress + 2.25*progress**2 - 10.5*Math.max(0,progress-.8)**2;
    const distance = 1.05*progress + 1.73*progress**2;
    const span = Math.hypot(w,h), scale = Math.min(w,h);
    const cx = w * .5, cy = h * .5;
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
      const opacity = .42 + approach * .41;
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
    const veil = (image: HTMLCanvasElement, radius: number, height: number, opacity: number) => {
      ctx.setTransform(1,0,0,1,cx,cy);
      ctx.globalAlpha = opacity;
      ctx.drawImage(image,-radius,-height,2*radius,2*height);
    };
    const glow = scale * (.24 + .38 * approach + bloom * .21);
    veil(aura, glow, glow, .6 + .24 * approach);
    // A second, earlier camera position gives the projected exposure trail.
    const shutter = (.045 + .118 * approach) * (1 - .94 * bloom);
    for (let i = 0; i < stars.length; i++) {
      const star = stars[i];
      if (star.light < (lite ? .08 : .01) + .26 * bloom) continue;
      const pass = star.z + flight * star.speed;
      const z = 1 - (pass % 1);
      const u = Math.floor(pass) % 2 ? -star.u : star.u;
      const v = Math.floor(pass) % 4 >= 2 ? -star.v : star.v;
      const d = star.r / z;
      if (d < .025 || d > .85 || Math.abs(star.u*d*span) > cx*1.45 || Math.abs(star.v*d*span) > cy*1.6) continue;
      const tail = star.r / (z + shutter * star.speed);
      const length = Math.max(1.5, span * (d - tail));
      const thickness = Math.max(1.5, scale * (.0012 + star.light * .0028) * (.65 + d * 2));
      ctx.setTransform(u,v,-v,u,cx,cy);
      ctx.globalAlpha = (.24 + .62 * star.light) * smooth(1,.76,z) * (1 - .86 * bloom);
      ctx.drawImage(star.trail, span * d - length,-thickness * .5,length,thickness);
    }
    const radius = scale * (.036 + .105 * approach + .22 * bloom ** 2);
    const orbit = -.42 + .24 * approach;
    const drawOrbit = (image: HTMLCanvasElement) => {
      ctx.setTransform(1,0,0,1,cx,cy);
      ctx.rotate(orbit);
      ctx.globalAlpha = .95 * (1 - bloom);
      ctx.drawImage(image,-2.8*radius,-.7*radius,5.6*radius,1.4*radius);
    };
    if (bloom < .98) drawOrbit(far);
    ctx.setTransform(1,0,0,1,cx,cy);
    const angle = -2.54 + 1.68 * approach;
    ctx.rotate(angle);
    ctx.globalAlpha = 1 - smooth(.22,1,bloom);
    if (bloom < .98) {
      ctx.drawImage(planet,-radius*2,-radius*2,4*radius,4*radius);
      drawOrbit(near);
    }
    // Track the sunrise along the limb, then bring its focus to the
    // vanishing point just before the photo sphere takes its place.
    const offset = radius * (1 - bloom);
    const sunX = cx + Math.cos(angle)*offset, sunY = cy + Math.sin(angle)*offset;
    const size = scale * (.039 + .051*approach + .25*bloom);
    ctx.setTransform(1,0,0,1,sunX,sunY);
    ctx.globalAlpha = .82;
    ctx.drawImage(core,-size,-size,size*2,size*2);
    const length = scale * (.18 + .18*approach + .52*bloom);
    const height = scale * (.006 + .015*bloom);
    ctx.globalAlpha = .67;
    ctx.drawImage(flare,-length,-height,length*2,height*2);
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
  let previous = 0, slow = 0, simplified = false;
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
  const timeout = window.setTimeout(finish, 3000 - start);
  function tick(timestamp: number) {
    const now = timestamp - origin;
    if (now >= duration) return finish();
    // Sustained missed frames trigger a single resolution drop, never a
    // change to the flight speed or to the portfolio's own canvas quality.
    if (!simplified && previous && now - start > 80) {
      slow = Math.max(0, slow + (now - previous > 22 ? 3 : -1));
      if (slow >= 6) {
        field.simplify();
        simplified = true;
      }
    }
    previous = now;
    if (now < revealAt) {
      field.draw(Math.max(0, now - start) / (revealAt - start));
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
