// QA: the side hover preview on the homepage rows (video + stills). node scripts/qa/hover.mjs [outdir]
// Needs `npx vite preview --port 4173` running on a fresh build.
import { chromium } from 'playwright';
import { mkdirSync, renameSync } from 'node:fs';
const out = process.argv[2] || '.cache/qa';
mkdirSync(`${out}/video`, { recursive: true });
const b = await chromium.launch();
const errors = [];
const watch = (p) => {
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
};
const glide = async (p, x0, y0, x1, y1, steps) => {
  for (let i = 0; i <= steps; i++) {
    await p.mouse.move(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps);
    await p.waitForTimeout(16);
  }
};
const rows = (p, sel) =>
  p.$$eval(`${sel} .hm-row`, (rs) => rs.map((r) => { const q = r.getBoundingClientRect(); return { x: q.left, y: q.top, w: q.width, h: q.height }; }));
const pvBox = (p) => p.evaluate(() => { const q = document.querySelector('.pv__card')?.getBoundingClientRect(); return q ? [Math.round(q.left), Math.round(q.top), Math.round(q.width), Math.round(q.height)] : null; });

for (const [w, h] of [[1440, 900], [1024, 768]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, recordVideo: w === 1440 ? { dir: `${out}/video`, size: { width: w, height: h } } : undefined });
  const p = await ctx.newPage();
  watch(p);
  await p.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
  await p.evaluate(() => document.querySelector('#hm-exp').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(300);
  const r = await rows(p, '#hm-exp');
  await p.mouse.move(r[0].x + 60, r[0].y - 60);
  await glide(p, r[0].x + 60, r[0].y - 60, r[0].x + 80, r[0].y + r[0].h / 2, 8);
  await p.waitForTimeout(60); await p.screenshot({ path: `${out}/hover-${w}-reveal.png` });
  await p.waitForTimeout(300); await p.screenshot({ path: `${out}/hover-${w}-row1.png` });
  console.log(w, 'row1 preview', await pvBox(p), 'row', [Math.round(r[0].x), Math.round(r[0].y), Math.round(r[0].w)]);
  await glide(p, r[0].x + 80, r[0].y + r[0].h / 2, r[2].x + 140, r[2].y + r[2].h / 2, 10);
  await p.waitForTimeout(120); await p.screenshot({ path: `${out}/hover-${w}-slide.png` });
  await p.waitForTimeout(400); await p.screenshot({ path: `${out}/hover-${w}-row3.png` });
  console.log(w, 'row3 preview', await pvBox(p));
  await glide(p, r[2].x + 140, r[2].y + r[2].h / 2, r[2].x + 140, r[2].y + 220, 6);
  await p.waitForTimeout(250);
  console.log(w, 'after leaving, visible:', await p.evaluate(() => document.querySelector('.pv').classList.contains('is-on')));
  if (w === 1440) {
    // the hovered project row (for the brief) + keyboard focus
    await p.evaluate(() => document.querySelector('#hm-proj').scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(250);
    const pr = await rows(p, '#hm-proj');
    await glide(p, pr[0].x + 40, pr[0].y - 40, pr[0].x + 70, pr[0].y + pr[0].h / 2, 6);
    await p.waitForTimeout(400); await p.screenshot({ path: `${out}/hover-project-row.png` });
    await p.mouse.move(5, 5);
    await p.waitForTimeout(200);
    await p.focus('#hm-vlog .hm-row');
    await p.keyboard.press('Tab'); await p.keyboard.press('Shift+Tab');
    await p.waitForTimeout(400); await p.screenshot({ path: `${out}/hover-focus.png` });
  }
  const v = p.video();
  await ctx.close();
  if (v) renameSync(await v.path(), `${out}/video/hover.webm`);
}
console.log(errors.length ? errors.join('\n') : 'no console errors');
await b.close();
