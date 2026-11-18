// Ball physics QA: kick from the left side, kick near the top rim, a drag-flick; records a video and
// samples the ball's on-screen centre every animation frame (smoothness = no jumps, steady deltas).
//   node scripts/qa/ball.mjs [base=http://localhost:4173] [outdir=.cache/qa]
import { chromium } from 'playwright';
import { mkdirSync, renameSync } from 'node:fs';
const [, , base = 'http://localhost:4173', out = '.cache/qa'] = process.argv;
mkdirSync(`${out}/video`, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, recordVideo: { dir: `${out}/video`, size: { width: 1440, height: 900 } } });
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
await p.goto(base + '/room', { waitUntil: 'networkidle' });
await p.waitForTimeout(3000);

// sample the ball centre each frame
await p.evaluate(() => {
  window.__ball = [];
  const roll = document.querySelector('[data-obj="ball"] .ball-roll');
  const f = (t) => {
    const r = roll.getBoundingClientRect();
    window.__ball.push([t, r.left + r.width / 2, r.top + r.height / 2, r.width]);
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
});
const ball = async () => p.locator('[data-obj="ball"] .ball-roll').first().boundingBox();

// 1. click near its left edge → it should go right
let r = await ball();
const x0 = r.x + r.width / 2;
await p.mouse.move(r.x + r.width * 0.12, r.y + r.height * 0.5, { steps: 4 });
await p.waitForTimeout(200);
await p.mouse.down();
await p.mouse.up();
await p.waitForTimeout(2600);
r = await ball();
console.log('kick from the left: moved', Math.round(r.x + r.width / 2 - x0), 'px (should be > 0)');
await p.waitForTimeout(1500);

// 2. click near the top rim → forward (down the screen), with a hop
r = await ball();
const y0 = r.y + r.height / 2;
await p.mouse.move(r.x + r.width * 0.5, r.y + r.height * 0.1, { steps: 4 });
await p.mouse.down();
await p.mouse.up();
await p.waitForTimeout(2200);
r = await ball();
console.log('kick from the top: moved down', Math.round(r.y + r.height / 2 - y0), 'px (should be >= 0)');

// 3. flick to the left: press on it, drag fast, release
r = await ball();
const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
await p.mouse.move(cx, cy);
await p.mouse.down();
for (let i = 1; i <= 6; i++) {
  await p.mouse.move(cx - i * 22, cy - i * 4);
  await p.waitForTimeout(12);
}
await p.mouse.up();
await p.waitForTimeout(3000);
r = await ball();
console.log('flick left: x moved', Math.round(r.x + r.width / 2 - cx), 'px (should be < 0)');

// 4. let it rest, then watch it roll home (~6s idle)
await p.mouse.move(20, 450);
await p.waitForTimeout(15000);
r = await ball();
console.log('after idle: centre', Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2), 'home was', Math.round(x0), Math.round(y0));

const samples = await p.evaluate(() => window.__ball);
// smoothness: per-frame displacement while moving; the biggest jump vs the median moving step
const steps = [];
for (let i = 1; i < samples.length; i++) {
  const d = Math.hypot(samples[i][1] - samples[i - 1][1], samples[i][2] - samples[i - 1][2]);
  const dt = samples[i][0] - samples[i - 1][0];
  if (d > 0.05) steps.push([d, dt]);
}
steps.sort((a, b) => a[0] - b[0]);
const med = steps[Math.floor(steps.length / 2)]?.[0] ?? 0;
const dts = samples.slice(1).map((s, i) => s[0] - samples[i][0]).sort((a, b) => a - b);
console.log('frames', samples.length, 'moving frames', steps.length, 'median step px', med.toFixed(2), 'max step px', steps.at(-1)?.[0].toFixed(2), 'frame dt p50/p99', dts[Math.floor(dts.length / 2)].toFixed(1), dts[Math.floor(dts.length * 0.99)].toFixed(1));
console.log(errors.length ? errors.join('\n') : 'no page errors');
const v = p.video();
await ctx.close();
if (v) renameSync(await v.path(), `${out}/video/ball.webm`);
await b.close();
