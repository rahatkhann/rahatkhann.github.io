import dust from './dust.webp?url';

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
  clouds.src = dust;
  const trails = ['#97c3ff', '#dbdaff', '#ffbf8e', '#bfacff'].map(color =>
    sprite(128, [[0, color+'00'], [.6, color+'93'], [.92, color], [1, '#fff1dc']], true));
  const aura = sprite(512, [[0,'#ffc399'],[.055,'#fd8eaece'],[.19,'#cc5fc782'],[.46,'#6841c643'],[1,'#4620af00']]);
  const core = sprite(384, [[0,'#fff2e6'],[.08,'#ffdcbd'],[.18,'#ffb3b4bc'],[.42,'#ff85bf4c'],[1,'#dc69f500']]);
  const flare = sprite(512, [[0,'#ffe7d9'],[.12,'#e2c5fcbd'],[.5,'#948dff47'],[1,'#5379ff00']]);
  const stars = Array.from({length: innerWidth < 760 ? 580 : 1150}, (_, i) => {
    const angle = Math.random() * 2 * Math.PI;
    // Different depths cross the camera at different speeds. A small offset
    // between passes keeps the same streak from repeating in the same lane.
    return { speed: .65 + Math.random() * .72, u: Math.cos(angle), v: Math.sin(angle), z: Math.random(),
      r: .012 + Math.random() ** 1.72 * .29, light: Math.random() ** 2, trail: trails[i % 4] };
  });
  let w = 0, h = 0, lite = false;
  function resize() {
    const ratio = Math.min(2, devicePixelRatio, (lite ? 810 : 1360) / Math.max(innerWidth, innerHeight));
    w = canvas.width = Math.round(innerWidth * ratio);
    h = canvas.height = Math.round(innerHeight * ratio);
  }
  resize();
  function draw(t: number) {
    const approach = smooth(0, 3.18, t);
    const bloom = smooth(2.28, 3.28, t);
    // Decelerate inside the glow so the streaks settle before the handoff.
    const flight = .52 * t + .235 * t * t - 1.42 * Math.max(0, t - 2.5) ** 2;
    const distance = .42 * t + .14 * t * t;
    const span = Math.hypot(w,h), scale = Math.min(w,h);
    const cx = w * .5, cy = h * .5;
    ctx.setTransform(1,0,0,1,cx,cy);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#090812';
    ctx.fillRect(-cx,-cy,w,h);
    if (clouds.naturalWidth) {
      // Exponential zoom keeps the apparent speed up. Dissolve into the
      // next rotated cloud before the current one runs out of detail.
      const layer = Math.floor(distance);
      const phase = distance - layer;
      const mix = smooth(.48, 1, phase);
      const width = Math.max(w, h * 4 / 3) * 1.12 * 3.4 ** phase;
      const opacity = .26 + approach * .62;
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
    const radius = scale * (.22 + .33 * approach + bloom * .46);
    veil(aura, radius, radius, .62 + .36 * approach);
    // A second, earlier camera position gives the projected exposure trail.
    const shutter = (.042 + .104 * approach) * (1 - .94 * bloom);
    for (let i = 0; i < stars.length; i++) {
      const star = stars[i];
      if (lite && star.light < .09) continue;
      const pass = star.z + flight * star.speed;
      const z = 1 - (pass % 1);
      const u = Math.floor(pass) % 2 ? -star.u : star.u;
      const v = Math.floor(pass) % 4 >= 2 ? -star.v : star.v;
      const d = star.r / z;
      if (d > .85 || Math.abs(star.u*d*span) > cx*1.45 || Math.abs(star.v*d*span) > cy*1.6) continue;
      const tail = star.r / (z + shutter * star.speed);
      const length = Math.max(1.5, span * (d - tail));
      const thickness = Math.max(1.5, scale * (.0012 + star.light * .0028) * (.65 + d * 2));
      ctx.setTransform(u,v,-v,u,cx,cy);
      ctx.globalAlpha = (.24 + .62 * star.light) * smooth(1,.76,z) * (1 - .86 * bloom);
      ctx.drawImage(star.trail, span * d - length,-thickness * .5,length,thickness);
    }
    // One slow, localized bloom. The outer field stays dark throughout.
    const size = scale * (.042 + .088 * approach + .33 * bloom);
    veil(flare, w*(.17+.46*bloom), scale*(.02+.07*bloom), .46+.38*bloom);
    veil(flare, w*(.25+.35*bloom), scale*(.0025+.008*bloom), .68);
    veil(core, size, size, 1);
  }
  function simplify() {
    lite = true;
    resize();
  }
  return { draw, resize, simplify };
}

export function enterSite(home: HTMLElement, reduced: MediaQueryList, reveal: (skip: boolean) => void) {
  if (!document.body.classList.contains('arriving')) return;
  if (document.hidden || reduced.matches || performance.now() > 1600) {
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
  // Count slow script loads against the five-second limit.
  const start = Math.min(420, performance.now());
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
  }
  const timeout = window.setTimeout(finish, Math.min(4480, 4870 - performance.now()));
  function tick(now: number) {
    const t = Math.max(0, now - start) / 1000;
    if (t >= 4.3) return finish();
    // Sustained missed frames trigger a single resolution drop, never a
    // change to the flight speed or to the portfolio's own canvas quality.
    if (!simplified && previous && t > .08) {
      slow = Math.max(0, slow + (now - previous > 22 ? 2 : -1));
      if (slow >= 6) {
        field.simplify();
        simplified = true;
      }
    }
    previous = now;
    if (t < 3.22) {
      field.draw(t);
      frame = requestAnimationFrame(tick);
      return;
    }
    // Stop the flight loop before the globe starts drawing. Composite the
    // final glow without reallocating the canvas during the crossfade.
    field.draw(3.22);
    show(false);
    overlay.classList.add('release');
    const timing = { duration: (4.3 - t) * 1000, easing: 'ease-in-out', fill: 'forwards' as const };
    canvas.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.32)' }], timing);
    overlay.animate([{ opacity: 1 }, { opacity: 0 }], timing).onfinish = finish;
  }
  try { sessionStorage.setItem('rk-intro', 'seen'); } catch { /* storage disabled */ }
  home.inert = true;
  document.body.append(overlay);
  overlay.addEventListener('click', finish, options);
  window.addEventListener('resize', () => { if (!shown) field.resize(); }, options);
  window.addEventListener('popstate', finish, options);
  document.addEventListener('visibilitychange', finish, options);
  reduced.addEventListener('change', finish, options);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter' || e.key === 'Tab') {
      if (e.key !== 'Tab') e.preventDefault();
      finish();
    }
  }, { capture: true, signal: controller.signal });
  tick(start);
}
