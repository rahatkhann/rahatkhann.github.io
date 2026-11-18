// QA: "return to where you came from" (Close and Back). node scripts/qa/origin.mjs [outdir]
import { chromium } from 'playwright';
import { mkdirSync, renameSync } from 'node:fs';
const out = process.argv[2] || '.cache/qa';
const base = 'http://localhost:4173';
mkdirSync(`${out}/video`, { recursive: true });
const b = await chromium.launch();
const errors = [];
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, recordVideo: { dir: `${out}/video`, size: { width: 1440, height: 900 } } });
const p = await ctx.newPage();
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const st = async (label) =>
  console.log(label.padEnd(34), await p.evaluate(() => `${location.pathname} view=${document.documentElement.dataset.view} scrollY=${Math.round(scrollY)} cam=${getComputedStyle(document.querySelector('.room-cam') ?? document.body).transform.slice(0, 40)}`));
const act = async (obj) => {
  await p.focus(`[data-obj="${obj}"]`);
  await p.keyboard.press('Enter');
};

// 1. room → desk drawer → resume → CLOSE → room (camera back on the drawer, then out)
await p.goto(base + '/room', { waitUntil: 'networkidle' });
await p.waitForTimeout(2200);
await act('drawer'); await p.waitForTimeout(500);
await act('drawer'); await p.waitForTimeout(250);
await p.screenshot({ path: `${out}/origin-1-zoom.png` });
await p.waitForTimeout(1300);
await st('room → drawer → resume');
await p.screenshot({ path: `${out}/origin-2-resume.png` });
await p.click('.frame__close');
await p.waitForTimeout(250);
await p.screenshot({ path: `${out}/origin-3-closing.png` });
await p.waitForTimeout(1200);
await st('CLOSE');
await p.screenshot({ path: `${out}/origin-4-room.png` });
// 2. same with the browser Back (picture frame → about)
await act('frame'); await p.waitForTimeout(1500);
await st('room → frame → about');
await p.goBack(); await p.waitForTimeout(1500);
await st('Back');
// 3. TV → vlog → Esc
await act('tv'); await p.waitForTimeout(300);
await act('tv'); await p.waitForTimeout(1500);
await st('room → TV → vlog');
await p.keyboard.press('Escape'); await p.waitForTimeout(1500);
await st('Esc');
// 4. homepage (scrolled) → row → close → homepage at the same scroll
await p.click('.frame__home'); await p.waitForTimeout(900);
await p.evaluate(() => document.querySelector('#hm-vlog').scrollIntoView({ block: 'center' }));
await p.waitForTimeout(300);
const y0 = await p.evaluate(() => Math.round(scrollY));
await p.click('#hm-vlog .hm-row >> nth=1'); await p.waitForTimeout(1600);
await st('home → vlog row');
await p.click('.frame__close'); await p.waitForTimeout(1200);
await st(`CLOSE (scroll was ${y0})`);
// 5. homepage → "See all projects" → shelf → Esc → homepage; shelf → detail → close → shelf
await p.click('#projects .hm-more'); await p.waitForTimeout(1500);
await st('home → see all projects');
console.log('  back button:', await p.textContent('.frame__back:not(.frame__home)'));
await p.click('.bc-row.is-active .sh-box[aria-current="true"]'); await p.waitForTimeout(2200);
await st('shelf → detail');
await p.click('.frame__close'); await p.waitForTimeout(1800);
await st('CLOSE');
await p.keyboard.press('Escape'); await p.waitForTimeout(1200);
await st('Esc on shelf');
// 6. deep link: closes to its shelf
await p.goto(base + '/projects/project-03', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
await p.click('.frame__close'); await p.waitForTimeout(1800);
await st('deep link → CLOSE');
const v = p.video();
await ctx.close();
renameSync(await v.path(), `${out}/video/origin-drawer.webm`);
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
await b.close();
