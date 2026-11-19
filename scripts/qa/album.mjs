// Family photo frames + album QA.
//   node scripts/qa/album.mjs [base=http://localhost:4173] [outdir=.cache/qa/album]
// Checks: the PHOTO hover tag, lazy originals (none before the album opens), arrows + keys, the focus
// trap, Esc (focus back on the frame), click outside, the Room guide entry, touch swipe at 390, and the
// kitten's shelf visit next to a frame without covering it.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [, , base = 'http://localhost:4173', out = '.cache/qa/album'] = process.argv;
mkdirSync(out, { recursive: true });
const problems = [];
const ok = (cond, msg) => (cond ? console.log('  ok  ' + msg) : (problems.push(msg), console.log('  !!  ' + msg)));
const b = await chromium.launch();

/* ---------- desktop ---------- */
{
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  const fulls = [];
  p.on('request', (r) => /\/generated\/room\/photo-\d-(960|1600)-/.test(r.url()) && fulls.push(r.url().replace(/^.*\/generated\/room\//, '')));
  p.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  p.on('console', (m) => m.type() === 'error' && problems.push('console: ' + m.text()));
  await p.goto(base + '/room', { waitUntil: 'networkidle' });
  await p.waitForTimeout(3200);
  console.log('desktop 1440');
  ok(fulls.length === 0, `no full-colour original loaded before the album opens (${fulls.length})`);
  // hover
  const f2 = await p.$('[data-obj="photo-2"]');
  const bb = await f2.boundingBox();
  await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await p.waitForTimeout(450);
  const tag = await p.evaluate(() => document.querySelector('.room-tag')?.textContent?.trim());
  const hot = await p.evaluate(() => document.querySelector('[data-obj="photo-2"]').classList.contains('is-hot'));
  ok(/^photo$/i.test(tag ?? '') && hot, `hover: lifted (is-hot=${hot}), tag "${tag}"`);
  await p.screenshot({ path: `${out}/hover-1440.png` });
  // open
  await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await p.waitForSelector('.album.is-open', { timeout: 6000 });
  await p.waitForFunction(() => document.querySelector('.album__photo')?.classList.contains('is-loaded'), null, { timeout: 8000 }).catch(() => {});
  await p.waitForTimeout(500);
  const st = () => p.evaluate(() => ({ cap: document.querySelector('.album__cap').textContent, count: document.querySelector('.album__count').textContent, alt: document.querySelector('.album__img').alt, src: document.querySelector('.album__img').currentSrc.replace(/^.*\//, ''), modal: document.querySelector('.album').getAttribute('aria-modal'), focus: document.activeElement?.className }));
  let s = await st();
  ok(s.cap === 'The cousins' && s.count === '2 / 3' && s.alt.length > 10 && s.modal === 'true', `opens on the clicked photo: "${s.cap}" ${s.count}, alt "${s.alt.slice(0, 40)}…", ${s.src}`);
  ok(/album__next/.test(s.focus ?? ''), `focus moves into the album (${s.focus})`);
  await p.screenshot({ path: `${out}/album-1440.png` });
  await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(500);
  s = await st();
  ok(s.cap === 'A night to remember' && s.count === '3 / 3', `→ key: "${s.cap}" ${s.count}`);
  await p.click('.album__next');
  await p.waitForTimeout(500);
  s = await st();
  ok(s.cap === 'Family' && s.count === '1 / 3', `next button wraps round: "${s.cap}" ${s.count}`);
  await p.keyboard.press('ArrowLeft');
  await p.waitForTimeout(500);
  s = await st();
  ok(s.cap === 'A night to remember', `← key: "${s.cap}"`);
  // focus trap: Tab many times, focus stays in the dialog
  let escaped = false;
  for (let i = 0; i < 8; i++) {
    await p.keyboard.press(i % 3 === 2 ? 'Shift+Tab' : 'Tab');
    if (!(await p.evaluate(() => !!document.activeElement?.closest('.album')))) escaped = true;
  }
  ok(!escaped, 'focus trap: Tab / Shift+Tab stay inside the album');
  ok(fulls.length >= 1 && fulls.length <= 6, `originals load on demand: ${[...new Set(fulls)].join(', ')}`);
  // Esc
  await p.keyboard.press('Escape');
  await p.waitForTimeout(400);
  const after = await p.evaluate(() => ({ open: !!document.querySelector('.album'), focus: document.activeElement?.getAttribute('data-obj') ?? document.activeElement?.closest?.('[data-obj]')?.getAttribute('data-obj'), view: document.documentElement.dataset.view }));
  ok(!after.open && after.view === 'room', `Esc closes, back in the room (view=${after.view})`);
  ok(after.focus === 'photo-2', `focus returns to the frame (${after.focus})`);
  // click outside
  await p.evaluate(() => document.querySelector('[data-obj="photo-1"]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  await p.waitForSelector('.album.is-open', { timeout: 6000 });
  await p.waitForTimeout(400);
  await p.mouse.click(30, 450);
  await p.waitForTimeout(400);
  ok(!(await p.$('.album')), 'a click outside the page closes it');
  // Room guide
  await p.click('.frame__guide');
  await p.waitForTimeout(600);
  const guide = await p.evaluate(() => ({
    photo: [...document.querySelectorAll('.pn-guide .guide-btn')].filter((x) => /photo/i.test(x.textContent)).map((x) => x.textContent),
    gone: [...document.querySelectorAll('.pn-guide .guide-btn, .pn-guide .guide-decor')].filter((x) => /globe|multimeter/i.test(x.textContent)).length,
  }));
  ok(guide.photo.length === 1 && /Family photos\. Click to flip through the album\./.test(guide.photo[0]), `Room guide: one Photo entry ("${guide.photo[0]}")`);
  ok(guide.gone === 0, 'Room guide: no globe / multimeter');
  await p.screenshot({ path: `${out}/guide-1440.png` });
  await p.keyboard.press('Escape');
  ok((await p.$$('[data-obj="globe"], [data-obj="multimeter"]')).length === 0, 'globe + multimeter are gone from the room');
  await ctx.close();
}

/* ---------- the frames stand clear of the shelf label plates (they grow on phones) ---------- */
for (const [w, h, mobile] of [[1440, 900, false], [1920, 1080, false], [390, 844, true]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile });
  const p = await ctx.newPage();
  await p.goto(base + '/room', { waitUntil: 'networkidle' });
  await p.waitForTimeout(2800);
  const clash = await p.evaluate(() => {
    const out = [];
    const frames = ['photo-1', 'photo-2', 'photo-3'].map((id) => [id, document.querySelector('[data-obj="' + id + '"]').getBoundingClientRect()]);
    for (const pl of document.querySelectorAll('.room-svg .plate')) {
      const q = pl.getBoundingClientRect();
      for (const [id, f] of frames) if (f.left < q.right && f.right > q.left && f.top < q.bottom && f.bottom > q.top) out.push(id + ' x ' + pl.textContent.trim());
    }
    return out;
  });
  ok(clash.length === 0, 'frames clear of the label plates at ' + w + (clash.length ? ' (' + clash.join(', ') + ')' : ''));
  await ctx.close();
}

/* ---------- phone: guide → album, swipe ---------- */
{
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => problems.push('390 pageerror: ' + e.message));
  await p.goto(base + '/room', { waitUntil: 'networkidle' });
  await p.waitForTimeout(3000);
  console.log('phone 390');
  await p.tap('.frame__guide');
  await p.waitForTimeout(600);
  const btn = await p.$$('.pn-guide .guide-btn');
  for (const x of btn) if (/photo/i.test(await x.textContent())) await x.tap();
  await p.waitForSelector('.album.is-open', { timeout: 8000 });
  await p.waitForTimeout(900);
  const cap = () => p.evaluate(() => document.querySelector('.album__cap').textContent);
  ok((await cap()) === 'Family', `guide → album opens on the first photo ("${await cap()}")`);
  await p.screenshot({ path: `${out}/album-390.png` });
  const swipe = async (dx) =>
    p.evaluate((dx) => {
      const page = document.querySelector('.album__page');
      const r = page.getBoundingClientRect();
      const y = r.top + r.height / 2, x0 = r.left + r.width / 2 - dx / 2;
      const ev = (type, x) => page.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y }));
      ev('pointerdown', x0);
      ev('pointerup', x0 + dx);
    }, dx);
  await swipe(-120);
  await p.waitForTimeout(600);
  ok((await cap()) === 'The cousins', `swipe left → next ("${await cap()}")`);
  await swipe(120);
  await p.waitForTimeout(600);
  ok((await cap()) === 'Family', `swipe right → previous ("${await cap()}")`);
  const fits = await p.evaluate(() => { const r = document.querySelector('.album__page').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight + 1; });
  ok(fits, 'the album page fits the phone screen');
  await p.tap('.album__close');
  await p.waitForTimeout(400);
  ok(!(await p.$('.album')), 'CLOSE closes it');
  await ctx.close();
}

/* ---------- the kitten on a shelf ---------- */
{
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  await p.goto(base + '/room?kittendebug', { waitUntil: 'networkidle' });
  await p.waitForTimeout(3000);
  console.log('kitten');
  const results = [];
  for (let attempt = 0; attempt < 8 && results.length < 2; attempt++) {
    await p.evaluate(() => window.__kitten.do('shelf'));
    const okSit = await p.waitForFunction(() => { const s = window.__kitten.state(); return s.surface === 'shelf' && s.task && /^(sit|loaf):/.test(s.task); }, null, { timeout: 30000 }).then(() => true).catch(() => false);
    if (!okSit) continue;
    await p.waitForTimeout(700);
    const r = await p.evaluate(() => {
      const box = (el) => { const q = el.getBoundingClientRect(); return q; };
      const pos = document.querySelector('.kitten-pos');
      let L = 1e9, T = 1e9, R = -1e9, B = -1e9;
      for (const k of pos.querySelectorAll('path,ellipse,circle,rect')) {
        if (k.closest('[display="none"]') || k.closest('.kit-shadow')) continue;
        const q = k.getBoundingClientRect(); if (!q.width) continue;
        L = Math.min(L, q.left); R = Math.max(R, q.right); T = Math.min(T, q.top); B = Math.max(B, q.bottom);
      }
      const hits = ['photo-1', 'photo-2', 'photo-3'].filter((id) => { const f = box(document.querySelector(`[data-obj="${id}"]`)); return f.left < R && f.right > L && f.top < B && f.bottom > T; });
      const s = window.__kitten.state();
      return { node: s.node, task: s.task, hits };
    });
    if (!results.some((x) => x.node === r.node)) {
      results.push(r);
      await p.screenshot({ path: `${out}/kitten-${r.node}.png`, clip: { x: 420, y: 240, width: 620, height: 600 } });
    }
  }
  ok(results.length > 0, `the kitten reaches a shelf nook (${results.map((r) => `${r.node} ${r.task}`).join(', ')})`);
  for (const r of results) ok(r.hits.length === 0, `on ${r.node}: covers no frame${r.hits.length ? ' (covers ' + r.hits.join(', ') + ')' : ''}`);
  await ctx.close();
}
await b.close();
console.log(problems.length ? `\n${problems.length} problem(s):\n` + problems.join('\n') : '\nno problems');
