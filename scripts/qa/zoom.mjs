// QA: camera moves (room → shelf, shelf → room, room → object) frame timing + stills. node scripts/qa/zoom.mjs [outdir]
import { chromium } from 'playwright';
const out = process.argv[2] || '.cache/qa';
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
const sample = (ms) =>
  p.evaluate((ms) => new Promise((done) => {
    const d = []; let last = performance.now(); const t0 = last;
    const f = (n) => { d.push(n - last); last = n; if (n - t0 < ms) requestAnimationFrame(f); else done({ fps: (d.length / (ms / 1000)).toFixed(1), max: Math.max(...d).toFixed(1), over17: d.filter((x) => x > 17.5).length }); };
    requestAnimationFrame(f);
  }), ms);
await p.goto('http://localhost:4173/room', { waitUntil: 'networkidle' });
await p.waitForTimeout(2500);
// room → shelf
let s = sample(1400);
await p.focus('[data-obj="shelf-project"]'); await p.keyboard.press('Enter');
console.log('room → shelf ', JSON.stringify(await s));
await p.waitForTimeout(400);
// shelf → room
s = sample(1400);
await p.keyboard.press('Escape');
console.log('shelf → room ', JSON.stringify(await s));
await p.waitForTimeout(600);
// room → object (TV on, then its vlog: camera onto the TV)
await p.focus('[data-obj="tv"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
s = sample(1400);
await p.keyboard.press('Enter');
console.log('room → TV    ', JSON.stringify(await s));
await p.waitForTimeout(600);
s = sample(1400);
await p.keyboard.press('Escape');
console.log('detail → room', JSON.stringify(await s));
await p.waitForTimeout(800);
// stills across a room → shelf zoom (each capture takes a few ms; timings are approximate)
await p.focus('[data-obj="shelf-experience"]'); await p.keyboard.press('Enter');
const t0 = Date.now();
for (const at of [100, 300, 450, 550, 650, 800]) {
  await p.waitForTimeout(Math.max(0, at - (Date.now() - t0)));
  await p.screenshot({ path: `${out}/zoom-${at}.png` });
}
console.log(errors.length ? errors.join('\n') : 'no page errors');
await b.close();
