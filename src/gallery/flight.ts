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
    return { u: Math.cos(angle), v: Math.sin(angle), z: Math.random(),
      r: .012 + Math.random() ** 1.72 * .29, light: Math.random() ** 2, trail: trails[i % 4] };
  });
  let w = 0, h = 0, lite = false;
  function resize() {
    const ratio = Math.min(2, devicePixelRatio, (lite ? 810 : 1500) / Math.max(innerWidth, innerHeight));
    w = canvas.width = Math.round(innerWidth * ratio);
    h = canvas.height = Math.round(innerHeight * ratio);
  }
  resize();
  function draw(t: number) {
    const approach = smooth(0, 3.18, t);
    const bloom = smooth(2.28, 3.28, t);
    const release = smooth(3.24, 4.18, t);
    const pulse = bloom * (1 - release);
    const flight = .24 * t + .088 * t * t;
    const span = Math.hypot(w,h), scale = Math.min(w,h);
    const cx = w * .5, cy = h * (.5 + .04 * release);
    ctx.setTransform(1,0,0,1,cx,cy);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#090812';
    ctx.fillRect(-cx,-cy,w,h);
    if (clouds.naturalWidth) {
      const width = Math.max(w, h * 4 / 3) * (1.12 + flight * .65 + bloom * .45);
      ctx.globalAlpha = .24 + approach * .71;
      ctx.drawImage(clouds,-width*.5,-width*.375,width,width*.75);
    }
    const veil = (image: HTMLCanvasElement, radius: number, height: number, opacity: number) => {
      ctx.setTransform(1,0,0,1,cx,cy);
      ctx.globalAlpha = opacity;
      ctx.drawImage(image,-radius,-height,2*radius,2*height);
    };
    const radius = scale * (.22 + .33 * approach + pulse * .46);
    veil(aura, radius, radius, .62 + .36 * approach);
    // A second, earlier camera position gives the projected exposure trail.
    const shutter = (.025 + .058 * approach) * (1 - .94 * bloom);
    for (let i = 0; i < stars.length; i++) {
      const star = stars[i];
      if (lite && star.light < .09) continue;
      const z = 1 - ((star.z + flight) % 1);
      const d = star.r / z;
      if (d > .85 || Math.abs(star.u*d*span) > cx*1.45 || Math.abs(star.v*d*span) > cy*1.6) continue;
      const tail = star.r / (z + shutter);
      const length = Math.max(1.5, span * (d - tail));
      const thickness = Math.max(1.5, scale * (.0012 + star.light * .0028) * (.65 + d * 2));
      ctx.setTransform(star.u,star.v,-star.v,star.u,cx,cy);
      ctx.globalAlpha = (.29 + .68 * star.light) * smooth(1,.76,z) * (1 - .86 * bloom);
      ctx.drawImage(star.trail, span * d - length,-thickness * .5,length,thickness);
    }
    // One slow, localized bloom. The outer field stays dark throughout.
    const size = scale * (.042 + .088 * approach + .33 * pulse);
    veil(flare, w*(.17+.46*pulse), scale*(.02+.07*pulse), .46+.38*pulse);
    veil(flare, w*(.25+.35*pulse), scale*(.0025+.008*pulse), .68);
    veil(core, size, size, 1-release*.8);
    if (release > 0) {
      const ring = scale*(.1+.55*release);
      ctx.globalAlpha = .24 * (1-release);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#ffbfa9';
      ctx.beginPath();
      ctx.arc(0,0,ring,0,Math.PI*2);
      ctx.stroke();
    }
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
  const field = starfield(overlay.querySelector('canvas')!);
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
    if (t >= 3.22) show(false);
    field.draw(t);
    overlay.style.opacity = String(1 - smooth(3.25, 4.3, t));
    frame = requestAnimationFrame(tick);
  }
  try { sessionStorage.setItem('rk-intro', 'seen'); } catch { /* storage disabled */ }
  home.inert = true;
  document.body.append(overlay);
  overlay.addEventListener('click', finish, options);
  window.addEventListener('resize', field.resize, options);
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
