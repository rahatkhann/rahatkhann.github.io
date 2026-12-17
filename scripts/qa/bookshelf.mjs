// QA flow for the bookshelf site (no room): home → bookshelf card → shelf → book → detail → back → home,
// header "Back to home", /room and /vlogs/* fall back to home, phone width; screenshots + console errors.
// Run against `npm run build` + `npx vite preview --port 4173`:  node scripts/qa/bookshelf.mjs .cache/qa/bookshelf
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const out = process.argv[2] || '.cache/qa/bookshelf';
mkdirSync(out, { recursive: true });
const base = 'http://localhost:4173';
const b = await chromium.launch();
const errors = [];
let fails = 0;

async function page(viewport) {
  const ctx = await b.newContext({ viewport });
  const p = await ctx.newPage();
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  p.on('pageerror', (e) => errors.push(e.message));
  return p;
}
const state = (p) =>
  p.evaluate(() => ({ path: location.pathname, view: document.documentElement.dataset.view, homeHidden: document.getElementById('home').hidden }));
async function expect(p, label, want) {
  const s = await state(p);
  const ok = s.path === want.path && s.view === want.view;
  if (!ok) fails++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label.padEnd(34)} ${s.path} view=${s.view} homeHidden=${s.homeHidden}`);
}

const p = await page({ width: 1440, height: 900 });
const reqs = [];
p.on('request', (r) => reqs.push(r.url()));
await p.goto(base + '/', { waitUntil: 'networkidle' });
await expect(p, 'home', { path: '/', view: 'home' });
const home = await p.evaluate(() => ({
  vlogs: !!document.querySelector('#vlogs'),
  record: !!document.querySelector('.hm-record'),
  guide: !!document.querySelector('[data-guide]'),
  roomLinks: document.querySelectorAll('a[href="/room"]').length,
  overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
}));
console.log('home leftovers', JSON.stringify(home));
if (home.vlogs || home.record || home.guide || home.roomLinks || home.overflowX) fails++;
await p.screenshot({ path: `${out}/home-1440.png`, fullPage: true });

await p.click('.hm-doorcard');
await p.waitForTimeout(1500);
await expect(p, 'card → shelf', { path: '/shelf/projects', view: 'shelf' });
await p.screenshot({ path: `${out}/shelf-projects.png` });
const header = await p.evaluate(() => ({ back: document.querySelector('.frame__back')?.textContent, tabs: [...document.querySelectorAll('.frame-tab')].map((a) => a.textContent) }));
console.log('header', JSON.stringify(header));

await p.keyboard.press('Escape');
await p.waitForTimeout(1200);
await expect(p, 'Esc on shelf → home', { path: '/', view: 'home' });

await p.click('.hm-enterbtn');
await p.waitForTimeout(1500);
await expect(p, 'header button → shelf', { path: '/shelf/projects', view: 'shelf' });
await p.click('.frame__back');
await p.waitForTimeout(1200);
await expect(p, 'Back to home button → home', { path: '/', view: 'home' });

// a row → detail → close goes back home (it was opened from home)
await p.click('#hm-exp .hm-row');
await p.waitForTimeout(2000);
await expect(p, 'experience row → detail', { path: '/experience/scip-lab', view: 'detail' });
await p.screenshot({ path: `${out}/detail-scip.png` });
await p.keyboard.press('Escape');
await p.waitForTimeout(1500);
await expect(p, 'Esc on detail → home', { path: '/', view: 'home' });

// deep link to a shelf, open the selected book, close to the shelf, Esc → home
await p.goto(base + '/shelf/projects', { waitUntil: 'networkidle' });
await p.waitForTimeout(800);
await expect(p, 'deep link shelf', { path: '/shelf/projects', view: 'shelf' });
await p.focus('#shelf');
await p.keyboard.press('ArrowRight');
await p.waitForTimeout(700);
await p.focus('.bc-row.is-active .sh-box[aria-current="true"]'); // Enter opens the selected book when it has focus
await p.keyboard.press('Enter');
await p.waitForTimeout(2500);
await expect(p, 'Enter on book → detail', { path: '/projects/urotrack', view: 'detail' });
await p.screenshot({ path: `${out}/detail-urotrack.png` });
await p.keyboard.press('Escape');
await p.waitForTimeout(2000);
await expect(p, 'Esc on detail → its shelf', { path: '/shelf/projects', view: 'shelf' });
await p.keyboard.press('Escape');
await p.waitForTimeout(1200);
await expect(p, 'Esc on deep-linked shelf → home', { path: '/', view: 'home' });

// the resume page
await p.goto(base + '/me/resume', { waitUntil: 'networkidle' });
await p.waitForTimeout(1500);
await expect(p, 'resume deep link', { path: '/me/resume', view: 'detail' });
await p.screenshot({ path: `${out}/resume.png`, fullPage: true });

// retired routes
for (const path of ['/room', '/vlogs/coming-soon', '/shelf/vlogs']) {
  await p.goto(base + path, { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  await expect(p, `${path} → home`, { path: '/', view: 'home' });
}
const roomAssets = reqs.filter((u) => /\/room\/|door\.svg|album/.test(u));
console.log('room assets requested:', roomAssets.length ? roomAssets : 'none');

// phone
const m = await page({ width: 390, height: 844 });
await m.goto(base + '/', { waitUntil: 'networkidle' });
const mo = await m.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
console.log(`${mo ? 'FAIL' : 'ok  '} phone home has no sideways scroll`);
if (mo) fails++;
await m.screenshot({ path: `${out}/home-390.png`, fullPage: true });
await m.click('.hm-doorcard');
await m.waitForTimeout(1500);
await expect(m, 'phone card → shelf', { path: '/shelf/projects', view: 'shelf' });
await m.screenshot({ path: `${out}/shelf-390.png` });

console.log('console errors:', errors.length ? errors : 'none');
await b.close();
process.exit(fails || errors.length ? 1 : 0);
