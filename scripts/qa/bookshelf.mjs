// QA flow for the one-page site: the intro, then the bookcase as a full-screen section.
// Covers: nav links → bookcase shelves, wheel hand-off between page and shelves, book → detail → back,
// the Resume link from the intro, deep links, retired routes, phone layout; console errors.
// Run against `npm run build` + `npx vite preview --port 4173`:  node scripts/qa/bookshelf.mjs .cache/qa/bookshelf
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const out = process.argv[2] || '.cache/qa/bookshelf';
mkdirSync(out, { recursive: true });
const base = 'http://localhost:4173';
const b = await chromium.launch();
const errors = [];
let fails = 0;

async function page(viewport, mobile = false) {
  const ctx = await b.newContext({ viewport, hasTouch: mobile, isMobile: mobile });
  const p = await ctx.newPage();
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  p.on('pageerror', (e) => errors.push(e.message));
  return p;
}
const state = (p) =>
  p.evaluate(() => ({
    path: location.pathname,
    view: document.documentElement.dataset.view,
    shelfTop: Math.round(document.getElementById('main').getBoundingClientRect().top),
    scrollY: Math.round(scrollY),
    shelf: document.querySelector('.bc-shelves [aria-pressed="true"]')?.textContent ?? null,
  }));
async function expect(p, label, want) {
  const s = await state(p);
  const ok = Object.entries(want).every(([k, v]) => (typeof v === 'function' ? v(s[k]) : s[k] === v));
  if (!ok) fails++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label.padEnd(40)} ${JSON.stringify(s)}`);
}
const near0 = (v) => Math.abs(v) <= 3;
const wheel = async (p, dy, times = 1) => {
  for (let i = 0; i < times; i++) {
    await p.mouse.wheel(0, dy);
    await p.waitForTimeout(900);
  }
};

const p = await page({ width: 1440, height: 900 });
await p.goto(base + '/', { waitUntil: 'networkidle' });
await p.waitForTimeout(1500);
await expect(p, 'home: intro at the top', { path: '/', view: 'home', scrollY: 0 });
const home = await p.evaluate(() => ({
  books: document.querySelectorAll('#main .sh-box').length,
  oldSections: !!document.querySelector('#projects, #experience, #vlogs, .hm-doorcard, .hm-record, .hm-foot'),
  overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
}));
console.log('home', JSON.stringify(home));
if (!home.books || home.oldSections || home.overflowX) fails++;

// nav links scroll to the bookcase and pick the shelf
await p.click('.hm-nav__link:has-text("Experience")');
await p.waitForTimeout(1600);
await expect(p, 'nav Experience → bookcase', { path: '/', view: 'home', shelfTop: near0, shelf: 'Experience' });
await p.evaluate(() => scrollTo(0, 0));
await p.waitForTimeout(400);
await p.click('.hm-nav__link:has-text("Projects")');
await p.waitForTimeout(1600);
await expect(p, 'nav Projects → bookcase', { path: '/', shelfTop: near0, shelf: 'Projects' });
await p.screenshot({ path: `${out}/bookcase-1440.png` });

// wheel: shelves while the bookcase fills the screen, then the page
await p.mouse.move(720, 450);
await wheel(p, 120);
await expect(p, 'wheel ↓ on Projects → Experience', { shelfTop: near0, shelf: 'Experience' });
await wheel(p, 120, 2);
await expect(p, 'wheel ↓ on Experience → page scrolls', { shelfTop: (v) => v < -5, shelf: 'Experience' });
await p.evaluate(() => document.getElementById('main').scrollIntoView());
await p.waitForTimeout(500);
await wheel(p, -120, 2);
await expect(p, 'wheel ↑ twice → Me', { shelfTop: near0, shelf: 'Me' });
await wheel(p, -120, 3);
await expect(p, 'wheel ↑ on Me → back up the page', { shelfTop: (v) => v > 100 });

// a book → detail → Esc: back on the bookcase, page where it was
await p.click('.hm-nav__link:has-text("Projects")');
await p.waitForTimeout(1600);
await p.focus('.bc-row.is-active .sh-box[aria-current="true"]');
await p.keyboard.press('ArrowRight');
await p.waitForTimeout(700);
await p.focus('.bc-row.is-active .sh-box[aria-current="true"]');
await p.keyboard.press('Enter');
await p.waitForTimeout(2600);
await expect(p, 'Enter on book → detail', { path: '/projects/urotrack', view: 'detail' });
await p.keyboard.press('Escape');
await p.waitForTimeout(2200);
await expect(p, 'Esc → bookcase, same place', { path: '/', view: 'home', shelfTop: near0 });

// the Resume link up in the intro: opens over the intro, closes back to the top
await p.evaluate(() => scrollTo(0, 0));
await p.waitForTimeout(400);
await p.click('.hm-nav__link:has-text("Resume")');
await p.waitForTimeout(1500);
await expect(p, 'Resume link → resume page', { path: '/me/resume', view: 'detail' });
await p.screenshot({ path: `${out}/resume.png` });
await p.keyboard.press('Escape');
await p.waitForTimeout(1200);
await expect(p, 'Esc → intro, still at the top', { path: '/', view: 'home', scrollY: 0 });
await p.goForward();
await p.waitForTimeout(1500);
await expect(p, 'browser Forward → resume again', { path: '/me/resume', view: 'detail' });
await p.goBack();
await p.waitForTimeout(1500);
await expect(p, 'browser Back → home', { path: '/', view: 'home' });

// deep links
await p.goto(base + '/projects/sufra', { waitUntil: 'networkidle' });
await p.waitForTimeout(1500);
await expect(p, 'deep link /projects/sufra', { path: '/projects/sufra', view: 'detail' });
await p.screenshot({ path: `${out}/sufra.png` });
await p.keyboard.press('Escape');
await p.waitForTimeout(1200);
await expect(p, 'Esc on a deep link → home', { path: '/', view: 'home' });
await p.goto(base + '/shelf/experience', { waitUntil: 'networkidle' });
await p.waitForTimeout(1500);
await expect(p, '/shelf/experience → bookcase', { path: '/', view: 'home', shelfTop: near0, shelf: 'Experience' });
for (const path of ['/room', '/vlogs/coming-soon', '/shelf/vlogs']) {
  await p.goto(base + path, { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  await expect(p, `${path} → home`, { path: '/', view: 'home' });
}

// phone
const m = await page({ width: 390, height: 844 }, true);
await m.goto(base + '/', { waitUntil: 'networkidle' });
await m.waitForTimeout(1500);
const mo = await m.evaluate(() => ({
  overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
  touchAction: getComputedStyle(document.querySelector('.bc-case')).touchAction,
  tabsFit: (() => {
    const r = document.querySelector('.bc-head__right').getBoundingClientRect();
    return r.right <= innerWidth && r.left >= 0;
  })(),
}));
const mok = !mo.overflowX && mo.touchAction === 'pan-y' && mo.tabsFit;
if (!mok) fails++;
console.log(`${mok ? 'ok  ' : 'FAIL'} phone: no sideways scroll, swipes scroll the page, tabs fit ${JSON.stringify(mo)}`);
await m.tap('.hm-menu');
await m.tap('.hm-nav__link:has-text("Projects")');
await m.waitForTimeout(1600);
await expect(m, 'phone menu → Projects', { path: '/', shelfTop: near0, shelf: 'Projects' });
await m.tap('.bc-shelves button:has-text("Me")');
await m.waitForTimeout(1200);
await expect(m, 'phone tab Me', { shelf: 'Me' });
await m.screenshot({ path: `${out}/phone-me.png` });

console.log('console errors:', errors.length ? errors : 'none');
await b.close();
process.exit(fails || errors.length ? 1 : 0);
