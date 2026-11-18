// QA: record the hover preview over the homepage rows (video + stills). node scripts/qa/hover.mjs [outdir]
import { chromium } from 'playwright';
import { mkdirSync, renameSync } from 'node:fs';
const out = process.argv[2] || '.cache/qa';
mkdirSync(`${out}/video`, { recursive: true });
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, recordVideo: { dir: `${out}/video`, size: { width: 1440, height: 900 } } });
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await p.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
const rowsOf = (sel) => p.$$eval(`${sel} .hm-row`, (rs) => rs.map((r) => { const q = r.getBoundingClientRect(); return [q.left, q.top + window.scrollY, q.width, q.height]; }));
await p.evaluate(() => document.querySelector('#hm-proj').scrollIntoView({ block: 'center' }));
await p.waitForTimeout(400);
const sy = await p.evaluate(() => window.scrollY);
const proj = await rowsOf('#hm-proj');
const glide = async (x0, y0, x1, y1, steps) => {
  for (let i = 0; i <= steps; i++) {
    await p.mouse.move(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps);
    await p.waitForTimeout(16);
  }
};
const [l, t, w, h] = proj[0];
await p.mouse.move(l - 60, t - sy - 80);
await glide(l - 60, t - sy - 80, l + 120, t - sy + h / 2, 12);
await p.waitForTimeout(60); await p.screenshot({ path: `${out}/hover-reveal.png` });
await p.waitForTimeout(300); await p.screenshot({ path: `${out}/hover-1.png` });
await glide(l + 120, t - sy + h / 2, l + w * 0.7, t - sy + h / 2, 20); // fast to the right: tilt
await p.screenshot({ path: `${out}/hover-tilt.png` });
await glide(l + w * 0.7, t - sy + h / 2, l + w * 0.5, t - sy + h * 1.5, 10); // next row: crossfade
await p.waitForTimeout(70); await p.screenshot({ path: `${out}/hover-cross.png` });
await p.waitForTimeout(400); await p.screenshot({ path: `${out}/hover-2.png` });
await glide(l + w * 0.5, t - sy + h * 1.5, l + w - 10, t - sy + h * 1.5, 16); // near the right edge: flips left
await p.waitForTimeout(500); await p.screenshot({ path: `${out}/hover-edge.png` });
await glide(l + w - 10, t - sy + h * 1.5, l + w + 120, t - sy - 160, 8); // leave
await p.waitForTimeout(200); await p.screenshot({ path: `${out}/hover-gone.png` });
// keyboard: focus the first vlog row
await p.evaluate(() => document.querySelector('#hm-vlog .hm-row').scrollIntoView({ block: 'center' }));
await p.mouse.move(5, 5);
await p.focus('#hm-vlog .hm-row');
await p.keyboard.press('Tab'); await p.keyboard.press('Shift+Tab');
await p.waitForTimeout(300); await p.screenshot({ path: `${out}/hover-focus.png` });
const v = p.video();
await ctx.close();
renameSync(await v.path(), `${out}/video/hover.webm`);
// reduced motion
const ctx2 = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
const p2 = await ctx2.newPage();
await p2.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
await p2.evaluate(() => document.querySelector('#hm-exp').scrollIntoView({ block: 'center' }));
const e0 = await p2.$eval('#hm-exp .hm-row', (r) => { const q = r.getBoundingClientRect(); return [q.left, q.top, q.height]; });
await p2.mouse.move(e0[0] + 200, e0[1] + e0[2] / 2);
await p2.mouse.move(e0[0] + 220, e0[1] + e0[2] / 2);
await p2.waitForTimeout(300); await p2.screenshot({ path: `${out}/hover-reduced.png` });
await ctx2.close();
console.log(errors.length ? errors.join('\n') : 'no console errors');
await b.close();
