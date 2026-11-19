// Final homepage QA: viewport shots, phone menu, record widget, List all / Room guide from home,
// home → room → shelf → detail → back, reduced motion, keyboard. node scripts/qa/final.mjs [outdir]
import { chromium } from 'playwright';
const out = process.argv[2] || '.cache/qa';
const base = 'http://localhost:4173';
const b = await chromium.launch();
const errors = [];
const watch = (p, tag) => {
  p.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && errors.push(`${tag}: ${m.text()}`));
};
const st = (p) => p.evaluate(() => `${location.pathname} view=${document.documentElement.dataset.view} title="${document.title}"`);
const log = async (p, label) => console.log(label.padEnd(30), await st(p));

/* desktop */
{
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  watch(p, 'desk');
  await p.goto(base + '/', { waitUntil: 'networkidle' });
  await p.screenshot({ path: `${out}/v-1440-top.png` });
  // keyboard: first Tab = skip link
  await p.keyboard.press('Tab');
  console.log('first tab:', await p.evaluate(() => `${document.activeElement.className} → ${document.activeElement.getAttribute('href')}`));
  await p.keyboard.press('Enter');
  console.log('after skip:', await p.evaluate(() => document.activeElement.id));
  // notes + widgets
  await p.evaluate(() => document.querySelector('.hm-widgets').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(1300);
  await p.screenshot({ path: `${out}/v-1440-widgets.png` });
  await p.click('[data-record]');
  await p.waitForTimeout(800);
  console.log('record:', await p.evaluate(() => `${document.querySelector('[data-record]').className} label=${document.querySelector('[data-music-label]').textContent} sound=${document.querySelector('.sound-btn').getAttribute('aria-pressed')}`));
  await p.click('[data-record]');
  await p.evaluate(() => document.querySelector('.hm-doorsec').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(1300);
  await p.screenshot({ path: `${out}/v-1440-door.png` });
  // List all from home
  await p.click('[data-listall]');
  await p.waitForTimeout(900);
  console.log('list all open:', await p.evaluate(() => !document.querySelector('.bc-index').hidden), await st(p));
  await p.screenshot({ path: `${out}/v-1440-listall.png` });
  await p.keyboard.press('Escape');
  await p.waitForTimeout(400);
  await log(p, 'after Esc (list all)');
  // header button → room (plain door)
  await p.evaluate(() => scrollTo(0, 0));
  await p.click('.hm-enterbtn');
  await p.waitForTimeout(3200);
  await log(p, 'room via header button');
  // room → shelf (click the projects shelf), → detail, back ×3
  await p.click('[data-obj="shelf-project"]', { force: true });
  await p.waitForTimeout(1500);
  await log(p, 'room → shelf');
  await p.click('.bc-row.is-active .sh-box[aria-current="true"]');
  await p.waitForTimeout(2200);
  await log(p, 'shelf → detail (click)');
  await p.screenshot({ path: `${out}/v-1440-detail.png` });
  await p.goBack(); await p.waitForTimeout(1800); await log(p, 'back → shelf');
  await p.goBack(); await p.waitForTimeout(1800); await log(p, 'back → room');
  await p.goBack(); await p.waitForTimeout(1200); await log(p, 'back → home');
  await p.screenshot({ path: `${out}/v-1440-back-home.png` });
  await p.goForward(); await p.waitForTimeout(3200); await log(p, 'forward (door again)');
  // Room guide from home
  await p.click('.frame__home'); await p.waitForTimeout(900);
  await p.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await p.click('[data-guide]');
  await p.waitForTimeout(3600);
  console.log('room guide:', await p.evaluate(() => !!document.querySelector('.pn-guide')), await st(p));
  await p.screenshot({ path: `${out}/v-1440-guide.png` });
  await ctx.close();
}

/* phone */
{
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  watch(p, 'phone');
  await p.goto(base + '/', { waitUntil: 'networkidle' });
  await p.screenshot({ path: `${out}/v-390-top.png` });
  await p.tap('.hm-menu');
  await p.waitForTimeout(200);
  await p.screenshot({ path: `${out}/v-390-menu.png` });
  await p.tap('.hm-nav__link[href="#vlogs"]');
  await p.waitForTimeout(900);
  console.log('menu → vlogs: menu open?', await p.evaluate(() => document.querySelector('.hm-head').classList.contains('is-open')), 'scrollY', await p.evaluate(() => Math.round(scrollY)));
  await p.screenshot({ path: `${out}/v-390-vlogs.png` });
  await p.tap('#hm-exp .hm-row >> nth=1'); // (vlogs are empty until the first real one)
  await p.waitForTimeout(1800);
  await log(p, 'phone: experience row → detail');
  await p.screenshot({ path: `${out}/v-390-detail.png` });
  await ctx.close();
}

/* reduced motion: door crossfade */
{
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  watch(p, 'reduced');
  await p.goto(base + '/', { waitUntil: 'networkidle' });
  await p.click('.hm-doorcard');
  await p.waitForTimeout(1200);
  await log(p, 'reduced: card → room');
  await p.screenshot({ path: `${out}/v-reduced-room.png` });
  await ctx.close();
}
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
await b.close();
