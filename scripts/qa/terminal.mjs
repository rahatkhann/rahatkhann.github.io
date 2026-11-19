// Room guide + terminal check: screenshots of the guide and of the terminal after a few commands,
// and the terminal's text (so it can be read for TODO / X / phone / El Camino).
//   node scripts/qa/terminal.mjs [base=http://localhost:4173] [outdir=.cache/qa/terminal]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [, , base = 'http://localhost:4173', out = '.cache/qa/terminal'] = process.argv;
mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
p.on('pageerror', (e) => errors.push(e.message));
await p.goto(base + '/room', { waitUntil: 'networkidle' });
await p.waitForTimeout(3500);

// the Room guide
await p.click('.frame__guide');
await p.waitForTimeout(700);
await p.screenshot({ path: `${out}/guide.png` });
const guide = await p.evaluate(() => ({
  buttons: [...document.querySelectorAll('.pn-guide .guide-btn')].map((b) => `${b.querySelector('.guide-btn__name')?.textContent} | ${b.querySelector('.guide-btn__note')?.textContent ?? '(no note)'}`),
  decor: [...document.querySelectorAll('.pn-guide .guide-decor')].map((d) => d.textContent),
}));
console.log('GUIDE\n  ' + guide.buttons.join('\n  ') + '\nDECOR\n  ' + guide.decor.join('\n  '));
await p.keyboard.press('Escape');
await p.waitForTimeout(500);

// the terminal
await p.evaluate(() => document.querySelector('[data-rid="laptop"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true })));
await p.waitForSelector('#tm-input', { timeout: 6000 });
await p.waitForTimeout(900);
for (const cmd of ['help', 'whoami', 'contact', 'book', 'neofetch']) {
  await p.fill('#tm-input', cmd);
  await p.press('#tm-input', 'Enter');
  await p.waitForTimeout(250);
}
await p.screenshot({ path: `${out}/terminal.png` });
console.log('\nTERMINAL\n' + (await p.evaluate(() => document.querySelector('.tm__log').innerText)));
// commands that navigate: read what they print before the page changes
for (const cmd of ['about', 'projects', 'experience', 'vlogs']) {
  await p.fill('#tm-input', 'clear');
  await p.press('#tm-input', 'Enter');
  await p.fill('#tm-input', cmd);
  await p.press('#tm-input', 'Enter');
  await p.waitForTimeout(120);
  console.log(`\n$ ${cmd}\n` + (await p.evaluate(() => document.querySelector('.tm__log')?.innerText ?? '(closed)')));
  await p.waitForTimeout(1600);
  await p.goto(base + '/room', { waitUntil: 'networkidle' });
  await p.waitForTimeout(2500);
  await p.evaluate(() => document.querySelector('[data-rid="laptop"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  await p.waitForSelector('#tm-input', { timeout: 6000 });
  await p.waitForTimeout(700);
}
console.log(errors.length ? '\nERRORS\n' + errors.join('\n') : '\nno console errors');
await b.close();
