// Kitten QA: forces each behaviour in turn (via /room?kittendebug), records a video, takes a still of
// each one, checks petting, and checks that the kitten never blocks the laptop while on the desk.
//   node scripts/qa/kitten.mjs [base=http://localhost:4173] [outdir=.cache/qa] [only=comma,list]
import { chromium } from 'playwright';
import { mkdirSync, renameSync } from 'node:fs';
const [, , base = 'http://localhost:4173', out = '.cache/qa', only = ''] = process.argv;
mkdirSync(`${out}/video`, { recursive: true });
mkdirSync(`${out}/kitten`, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, recordVideo: { dir: `${out}/video`, size: { width: 1440, height: 900 } } });
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await p.goto(base + '/room?kittendebug', { waitUntil: 'networkidle' });
await p.waitForTimeout(3000);
const st = () => p.evaluate(() => window.__kitten.state());
const kittenBox = () => p.locator('[data-obj="kitten"]').boundingBox();
const shot = async (name) => {
  const r = await kittenBox();
  if (!r) return;
  const x = Math.max(0, r.x + r.width / 2 - 200), y = Math.max(0, r.y + r.height / 2 - 130);
  await p.screenshot({ path: `${out}/kitten/${name}.png`, clip: { x: Math.min(x, 1040), y: Math.min(y, 640), width: 400, height: 260 } });
};
/** Run a behaviour until its activity starts (or a timeout), then hold for `hold` ms. */
const run = async (name, wantTask, hold = 2500, timeout = 30000) => {
  await p.evaluate((n) => window.__kitten.do(n), name);
  const t0 = Date.now();
  let s = await st();
  while (Date.now() - t0 < timeout && !(s.task ?? '').startsWith(wantTask)) {
    await p.waitForTimeout(250);
    s = await st();
  }
  await p.waitForTimeout(hold);
  s = await st();
  console.log(`${name.padEnd(8)} → ${s.task} on ${s.surface} at ${Math.round(s.x)},${Math.round(s.y)} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  await shot(name);
  return s;
};

// frame pacing while it walks
await p.evaluate(() => {
  window.__dts = [];
  let last = 0;
  const f = (t) => {
    if (last) window.__dts.push(t - last);
    last = t;
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
});

const want = only ? new Set(only.split(',')) : null;
const steps = [
  ['wander', 'sit:'],
  ['desk', 'stand:type', 3000],
  ['sill', 'sit:watch'],
  ['curtain', 'stand:bat', 3000],
  ['ball', 'chase', 4000],
  ['groom', 'sit:groom', 4000],
  ['loaf', 'loaf:'],
  ['stretch', 'stretch:', 1200],
  ['sleep', 'sleep:', 3500],
];
for (const [name, task, hold] of steps) if (!want || want.has(name)) await run(name, task, hold);

// while it is on the desk the laptop still opens (the kitten lets clicks through there)
if (!want || want.has('desk')) {
  await p.evaluate(() => window.__kitten.do('desk'));
  for (let i = 0; i < 120 && !((await st()).task ?? '').startsWith('stand:type'); i++) await p.waitForTimeout(250);
  const kb = await kittenBox();
  await p.mouse.click(kb.x + kb.width / 2, kb.y + kb.height / 2);
  await p.waitForTimeout(1600);
  const term = await p.locator('.pn-terminal').count();
  console.log('click on the kitten while it types → terminal opened:', term > 0);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(1200);
}

// pet it: a heart appears; pet a sleeper: it wakes and stretches
await p.evaluate(() => window.__kitten.do('sleep'));
for (let i = 0; i < 160 && !((await st()).task ?? '').startsWith('sleep'); i++) await p.waitForTimeout(250);
await p.waitForTimeout(800);
const r = await kittenBox();
await p.mouse.move(r.x + r.width / 2, r.y + r.height * 0.6, { steps: 5 });
await p.waitForTimeout(300);
const tag = await p.locator('.room-tag').textContent();
await p.mouse.down();
await p.mouse.up();
await p.waitForTimeout(250);
const hearts = await p.locator('.kitten-fx path[fill]').count();
await shot('pet');
await p.waitForTimeout(600);
console.log('hover tag:', tag, '| pet → fx shapes:', hearts, '| after petting a sleeper:', (await st()).task);

// feed, through the real terminal command
const lap = await p.locator('[data-obj="laptop"]').boundingBox();
await p.mouse.click(lap.x + lap.width / 2, lap.y + lap.height * 0.3);
await p.waitForSelector('.tm__input', { timeout: 8000 });
await p.fill('.tm__input', 'feed');
await p.keyboard.press('Enter');
await p.waitForTimeout(500);
await p.keyboard.press('Escape');
let fs0 = await st();
for (let i = 0; i < 160 && !(fs0.task ?? '').startsWith('stand:eat'); i++) await p.waitForTimeout(250), (fs0 = await st());
await p.waitForTimeout(2500);
console.log('feed → ', (await st()).task, 'at', Math.round(fs0.x), Math.round(fs0.y));
await shot('feed');
const dts = (await p.evaluate(() => window.__dts)).sort((a, c) => a - c);
console.log('frame dt p50/p99/max', dts[Math.floor(dts.length / 2)].toFixed(1), dts[Math.floor(dts.length * 0.99)].toFixed(1), dts.at(-1).toFixed(1));
console.log(errors.length ? errors.join('\n') : 'no page errors');
const v = p.video();
await ctx.close();
if (v) renameSync(await v.path(), `${out}/video/kitten.webm`);

// reduced motion: asleep and still; petting shows only a heart
{
  const c2 = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const q = await c2.newPage();
  await q.goto(base + '/room', { waitUntil: 'networkidle' });
  await q.waitForTimeout(1500);
  const a = await q.locator('[data-obj="kitten"]').boundingBox();
  await q.waitForTimeout(1500);
  const a2 = await q.locator('[data-obj="kitten"]').boundingBox();
  await q.mouse.click(a2.x + a2.width / 2, a2.y + a2.height * 0.6);
  await q.waitForTimeout(200);
  const heart = await q.locator('.kitten-fx path').count();
  console.log('reduced motion: still', Math.abs(a.x - a2.x) < 0.5 && Math.abs(a.y - a2.y) < 0.5, '| pose', await q.evaluate(() => [...document.querySelectorAll('[data-obj="kitten"] [data-pose]')].find((g) => g.getAttribute('display') !== 'none')?.dataset.pose), '| heart', heart > 0);
  await c2.close();
}
await b.close();
