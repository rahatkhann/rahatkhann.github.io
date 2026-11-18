// QA screenshots: node .cache/qa/shots.mjs [outdir]
import { chromium } from 'playwright';
const out = process.argv[2] || '.cache/qa';
const base = 'http://localhost:4173';
const b = await chromium.launch();
const errors = [];
for (const [w, h, name, mobile] of [[1440, 900, 'home-1440', false], [390, 844, 'home-390', true]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
  const p = await ctx.newPage();
  p.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  const reqs = [];
  p.on('requestfinished', async (r) => {
    const s = await r.sizes().catch(() => null);
    reqs.push([r.url().replace(base, ''), s ? s.responseBodySize + s.responseHeadersSize : 0, r.resourceType()]);
  });
  await p.goto(base + '/', { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  await p.screenshot({ path: `${out}/${name}.png`, fullPage: true });
  const nonImg = reqs.filter((r) => r[2] !== 'image');
  console.log(name, 'non-image KB', (nonImg.reduce((a, r) => a + r[1], 0) / 1024).toFixed(1), 'all KB', (reqs.reduce((a, r) => a + r[1], 0) / 1024).toFixed(1));
  console.log('  ', nonImg.map((r) => `${r[0]} ${(r[1] / 1024).toFixed(1)}`).join(' | '));
  await ctx.close();
}
console.log(errors.length ? errors.join('\n') : 'no console errors');
await b.close();
