// QA flow: home → room (door) → home → item → shelf → home; screenshots + console errors.
import { chromium } from 'playwright';
const out = process.argv[2] || '.cache/qa';
const base = 'http://localhost:4173';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
const p = await ctx.newPage();
const errors = [];
p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
p.on('pageerror', (e) => errors.push(e.message));
const roomReqs = [];
p.on('request', (r) => /app-|content-/.test(r.url()) && roomReqs.push(r.url().replace(base, '')));
const state = async (label) => console.log(label.padEnd(26), await p.evaluate(() => `${location.pathname} view=${document.documentElement.dataset.view} title="${document.title}" homeHidden=${document.getElementById('home').hidden}`));

await p.goto(base + '/', { waitUntil: 'networkidle' });
console.log('app chunk loaded on home?', roomReqs.length ? roomReqs : 'no');
await state('home');
await p.hover('.hm-doorcard');
await p.waitForTimeout(400);
console.log('after hover (prefetch):', roomReqs.length ? 'app requested' : 'not requested');
await p.click('.hm-doorcard');
await p.waitForTimeout(250); await p.screenshot({ path: `${out}/door-1.png` });
await p.waitForTimeout(700); await p.screenshot({ path: `${out}/door-2.png` });
await p.waitForTimeout(800); await p.screenshot({ path: `${out}/door-3.png` });
await p.waitForTimeout(1600); await p.screenshot({ path: `${out}/room.png` });
await state('room');
await p.click('.frame__home');
await p.waitForTimeout(900);
await state('home (← Home)');
await p.screenshot({ path: `${out}/home-again.png` });
await p.click('#hm-exp .hm-row >> nth=0');
await p.waitForTimeout(1500);
await state('detail from home');
await p.screenshot({ path: `${out}/detail.png` });
await p.keyboard.press('Escape');
await p.waitForTimeout(1500);
// a detail opened from the homepage closes back to the homepage (return to origin)
await state('home (Esc, back to origin)');
await p.screenshot({ path: `${out}/home-after-esc.png` });
await p.goForward(); await p.waitForTimeout(1500);
await state('forward → detail');
// the shelf, and the RK logo home from it
await p.goto(base + '/shelf/projects', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
await state('shelf (deep link)');
await p.screenshot({ path: `${out}/shelf.png` });
await p.click('.frame--header .rk-logo');
await p.waitForTimeout(900);
await state('home (RK)');
await p.goBack(); await p.waitForTimeout(1500);
await state('back → shelf');
// deep link to /room: print-in, no door
await p.goto(base + '/room', { waitUntil: 'networkidle' }); await p.waitForTimeout(2200);
await state('deep /room');
await p.screenshot({ path: `${out}/room-deep.png` });
await p.goto(base + '/nope', { waitUntil: 'networkidle' }); await p.waitForTimeout(500);
await state('unknown path');
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
await b.close();
