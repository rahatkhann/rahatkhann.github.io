// Scene-unit bounding boxes of room objects' visible art (for placement work).
//   node scripts/qa/measure.mjs [base=http://localhost:4173] [ids=pendant,flag,...]
import { chromium } from 'playwright';

const [, , base = 'http://localhost:4173', ids = 'pendant,flag,lamp,window,curtain,clock,jersey,bdflag,tv,console,backpack,calendar,corkboard,pennant,turntable'] = process.argv;
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto(base + '/room', { waitUntil: 'networkidle' });
await p.waitForTimeout(3000);
const rep = await p.evaluate((ids) => {
  const svg = document.querySelector('.room-svg');
  const inv = svg.getScreenCTM().inverse();
  const SKIP = '.hit, clipPath, defs, [display="none"], .steam, .smoke, .kitten-fx, .lamp-glow, .rpi-tag, .pend-glow, .glow, .pack-items, [opacity="0"]';
  const box = (root) => {
    let L = 1e9, T = 1e9, R = -1e9, B = -1e9;
    for (const k of root.querySelectorAll('path, rect, circle, ellipse, line, polygon, polyline, text')) {
      if (k.closest(SKIP) || k.classList.contains('ko')) continue;
      if (k.getAttribute('fill-opacity') === '0' || getComputedStyle(k).visibility === 'hidden') continue;
      const bb = k.getBBox();
      if (!bb.width && !bb.height) continue;
      const m = inv.multiply(k.getScreenCTM());
      for (const [x, y] of [[bb.x, bb.y], [bb.x + bb.width, bb.y], [bb.x, bb.y + bb.height], [bb.x + bb.width, bb.y + bb.height]]) {
        const q = new DOMPoint(x, y).matrixTransform(m);
        L = Math.min(L, q.x); T = Math.min(T, q.y); R = Math.max(R, q.x); B = Math.max(B, q.y);
      }
    }
    return L > R ? null : { l: +L.toFixed(1), t: +T.toFixed(1), r: +R.toFixed(1), b: +B.toFixed(1), cx: +((L + R) / 2).toFixed(1), cy: +((T + B) / 2).toFixed(1) };
  };
  const out = {};
  for (const id of ids.split(',')) {
    const el = svg.querySelector(`[data-obj="${id}"]`) ?? svg.querySelector(id);
    out[id] = el ? box(el) : 'missing';
  }
  const shade = svg.querySelector('[data-obj="pendant"] .pend-shade') ?? null;
  if (shade) out['pendant(shade)'] = box(shade);
  const bc = svg.querySelector('.bookcase-frame') ?? svg.querySelector('[data-obj="bookcase"]');
  if (bc) out.bookcase = box(bc);
  const bowl = svg.querySelector('.bowl');
  if (bowl) out.bowl = box(bowl);
  return out;
}, ids);
for (const [k, v] of Object.entries(rep)) console.log(k.padEnd(18), JSON.stringify(v));
await b.close();
