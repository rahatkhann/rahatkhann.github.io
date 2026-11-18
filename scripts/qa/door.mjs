// QA: the door transition from the homepage card, frame by frame (desktop + phone) → <out>/door-<w>.png contact sheet.
import { chromium } from 'playwright';
import sharp from 'sharp';
const out = process.argv[2] || '.cache/qa';
const b = await chromium.launch();
const errors = [];
for (const [w, h, mobile] of [[1440, 900, false], [390, 844, true]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await p.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
  await p.evaluate(() => document.querySelector('.hm-doorcard').scrollIntoView({ block: 'center' }));
  await p.hover('.hm-doorcard').catch(() => {});
  await p.waitForTimeout(600); // prefetched
  const frames = [];
  await p.click('.hm-doorcard');
  const t0 = Date.now();
  for (const at of [80, 250, 450, 700, 950, 1250, 1600, 2000, 2400, 3000]) {
    await p.waitForTimeout(Math.max(0, at - (Date.now() - t0)));
    frames.push(await p.screenshot());
  }
  const tw = mobile ? 195 : 480, th = Math.round((tw * h) / w);
  const tiles = await Promise.all(frames.map((f) => sharp(f).resize(tw).toBuffer()));
  const cols = 5;
  await sharp({ create: { width: tw * cols, height: th * Math.ceil(tiles.length / cols), channels: 3, background: '#fff' } })
    .composite(tiles.map((t, i) => ({ input: t, left: (i % cols) * tw, top: Math.floor(i / cols) * th })))
    .png()
    .toFile(`${out}/door-${w}.png`);
  console.log(w, await p.evaluate(() => `${location.pathname} view=${document.documentElement.dataset.view} overlay=${!!document.querySelector('.welcome')}`));
  await ctx.close();
}
console.log(errors.length ? errors.join('\n') : 'no console errors');
await b.close();
