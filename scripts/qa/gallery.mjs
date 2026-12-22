// Run against npm run preview. Set BASE_URL to test a different preview port.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const baseURL = process.env.BASE_URL || 'http://localhost:4173';
const out = process.argv[2] || '.cache/qa/gallery';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const errors = [];

async function test(width, height, phone = false, calm = false) {
  const p = await browser.newPage({ baseURL, viewport: { width, height }, hasTouch: phone, isMobile: phone,
    reducedMotion: calm ? 'reduce' : 'no-preference' });
  p.setDefaultTimeout(4500);
  p.on('pageerror', err => errors.push(err.message));
  p.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
  const canvas = p.locator('.scene canvas');
  const shot = async name => {
    await p.waitForTimeout(730);
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' overflows');
    await p.screenshot({ path: `${out}/${name}-${width}.png` });
  };
  await p.goto('/', { waitUntil: 'networkidle' });
  if (calm) assert.equal(await p.locator('.flight').count(),0);
  else await p.locator('.flight').waitFor({ state: 'detached', timeout: 5000 });
  await shot('home');
  const toggle = p.locator('.palette-toggle');
  const press = button => phone ? button.tap() : button.click();
  const checkReplay = async () => {
    const flight = p.locator('.flight');
    if (!calm) {
      assert(await flight.isVisible());
      if (phone) await flight.getByRole('button').tap();
      else await p.keyboard.press('Escape');
    }
    assert.equal(await flight.count(), 0);
  };
  assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(await p.locator('#theme-options [aria-pressed="true"]').getAttribute('aria-label'), 'Red');
  await press(toggle);
  await shot('palette');
  await press(p.locator('[data-color="blue"]'));
  await checkReplay();
  assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
  await p.waitForFunction(() => getComputedStyle(document.querySelector('.wordmark')).color === 'rgb(112, 181, 255)');
  await p.reload({ waitUntil: 'networkidle' });
  assert.equal(await p.locator('#theme-options [aria-pressed="true"]').getAttribute('aria-label'), 'Blue');
  await press(toggle);
  await p.keyboard.press('Escape');
  assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
  await press(toggle);
  await press(p.locator('[data-color="purple"]'));
  await checkReplay();
  assert.equal(await p.locator('html').getAttribute('data-theme'), 'purple');
  assert.equal(await p.locator('.socials a').count(), 4);
  // every link that leaves the site (email too) opens a new tab; moving around the site never does
  assert.equal(await p.locator('.socials a[target="_blank"][rel~="noopener"][rel~="noreferrer"]').count(), 4);
  assert.equal(await p.locator('a[data-nav][target], a[data-next][target]').count(), 0);
  await canvas.focus();
  if (!calm) await p.keyboard.press('Space');
  await p.waitForTimeout(120);
  const signature = () => canvas.evaluate(el => el.toDataURL());
  const before = await signature();
  await p.waitForTimeout(90);
  assert(before === await signature(), 'globe should stay paused');
  const box = await canvas.boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  if (phone) {
    const c = await p.context().newCDPSession(p);
    for (let i = 0; i <= 7; i++) {
      await c.send('Input.dispatchTouchEvent', { type: i === 0 ? 'touchStart' : i < 7 ? 'touchMove' : 'touchEnd',
        touchPoints: i < 7 ? [{ x: x + 15 * i, y: y - 9 * i }] : [] });
    }
  } else {
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + 115, y + 65, { steps: 10 });
    await p.mouse.up();
    await p.mouse.move(0, 0);
  }
  await p.waitForTimeout(140);
  assert(before !== await signature(), 'drag should move photos');
  assert.equal(new URL(p.url()).pathname, '/');
  // Measure the actual lens after movement, including both ends of each panel.
  const checkBubble = async link => {
    await p.waitForFunction(a => {
      const bubble = getComputedStyle(a.closest('.glass-panel'), '::before');
      return bubble.opacity === '1' && Math.abs(parseFloat(bubble.translate) - a.offsetLeft) < 1
        && Math.abs(parseFloat(bubble.width) - a.offsetWidth) < 1;
    }, await link.elementHandle());
  };
  const globeLink = p.locator('.mode a:first-child');
  const listLink = p.locator('.mode a:last-child');
  await checkBubble(globeLink);
  const projects = p.locator('[data-feature="project"]');
  assert.deepEqual(await p.locator('.directory a:visible').allTextContents(), ['About Me','Projects','Experience','Blogs']);
  const logo = await p.locator('.wordmark').boundingBox();
  assert(Math.abs(logo.x + logo.width / 2 - width / 2) < 2, 'centered name');
  if (!phone) {
    for (const a of await p.locator('.directory a:visible').all()) {
      await a.hover();
      await checkBubble(a);
      assert.equal(await p.locator('.scene.featured').count(), 0);
    }
    await listLink.hover();
    await checkBubble(listLink);
    await p.mouse.move(x,y);
    await checkBubble(globeLink);
    assert.equal(await p.locator('.directory[data-highlight]').count(), 0);
    await canvas.focus();
    await p.keyboard.press('Shift+Tab');
    await checkBubble(p.locator('[data-feature="blog"]'));
    await p.keyboard.press('Shift+Tab');
    await checkBubble(p.locator('[data-feature="experience"]'));
    assert.equal(await p.locator('.scene.featured').count(), 0);
  }
  await projects.click();
  await shot('projects');
  await checkBubble(projects);
  await p.click('[aria-label="Next item"]');
  await p.waitForSelector('.scene.featured');
  assert.match(await p.locator('.browse strong').innerText(), /UroTrack/);
  await p.click('.mode a:last-child');
  const rows = p.locator('.row');
  assert.equal(await rows.count(), 10);
  const row = rows.nth(2);
  if (phone) await row.tap();
  else await row.locator('.row-name').hover();
  await p.waitForSelector('.stack[href="/projects/sufra"]');
  await shot('list');
  await checkBubble(listLink);
  await checkBubble(projects);
  const panel = await p.locator('.mode .glass-panel').boundingBox();
  assert(Math.abs(panel.x + panel.width / 2 - width / 2) < 1, 'view panel stays centered in list view');
  if (phone) {
    const mark = await p.locator('.rk-logo').boundingBox();
    assert(mark.x + mark.width < panel.x, 'home logo clears the view panel');
  }
  if (phone) await p.tap('.stack');
  else {
    // Cross the center photo vertically, then open the row under the pointer.
    const centerRow = async i => {
      const box = await rows.nth(i).boundingBox();
      await p.mouse.move(width / 2, box.y + box.height / 2);
      await p.waitForSelector(`.row.current[href="${await rows.nth(i).getAttribute('href')}"]`);
    };
    await centerRow(4);
    await centerRow(3);
    await centerRow(2);
    await p.mouse.down();
    await p.mouse.up();
  }
  await p.waitForSelector('.detail[data-id="sufra"]');
  await shot('detail');
  await p.fill('textarea', 'Personal notes');
  await p.click('.back');
  await p.waitForSelector('.detail', { state: 'detached' });
  assert.match(p.url(), /projects\/\?view=list/);
  await p.click('[data-feature="experience"]');
  assert.equal(await rows.count(), 4);
  await p.click('.mode a:first-child');
  await shot('experience');
  await canvas.focus();
  await p.keyboard.press('ArrowRight');
  await p.keyboard.press('Enter');
  await p.waitForSelector('.detail');
  assert.match(p.url(), /experience\/medesign/);
  await p.keyboard.press('Escape');
  await p.waitForSelector('.detail', { state: 'detached' });
  await p.click('.rk-logo');
  await p.click('.mode a:last-child');
  assert.equal(await rows.count(), 29);
  assert.deepEqual(await p.locator('.directory a:visible').allTextContents(),
    ['Everything', 'About Me', 'Projects', 'Experience', 'Blogs']);
  const checkPortrait = async () => {
    assert.equal(await rows.first().locator('.row-name').textContent(), 'Rahat Khan');
    assert.equal(await rows.first().locator('.row-meta').textContent(), 'About Me');
    assert.equal(await p.locator('.stack').getAttribute('href'), '/me/about');
    assert.match(await p.locator('.plate[data-depth="0"] img').getAttribute('src'), /portrait/);
  };
  await shot('everything');
  await checkPortrait();
  if (!phone) {
    const portrait = await rows.first().boundingBox();
    await p.mouse.move(width / 2, portrait.y + portrait.height / 2);
    await p.mouse.wheel(0, portrait.height);
    await p.waitForSelector('.stack[href="/projects/artemis"]');
    await p.mouse.wheel(0, -portrait.height);
    await p.waitForSelector('.stack[href="/me/about"]');
    const box = await rows.nth(5).boundingBox();
    await p.mouse.move(width / 2, box.y + box.height / 2);
    await p.waitForSelector('.row.current:nth-child(6)');
    await p.mouse.wheel(0, box.height);
    await p.waitForSelector('.row.current:nth-child(7)');
    await p.mouse.wheel(0, -box.height);
    await p.waitForSelector('.row.current:nth-child(6)');
  }
  await p.click('[data-feature="about"]');
  assert.equal(new URL(p.url()).searchParams.get('section'), 'about');
  assert.equal(await rows.count(), 3);
  await checkPortrait();
  await p.click('[data-feature="all"]');
  assert.equal(await rows.count(), 29);
  await checkPortrait();
  await p.locator('.row[href="/me/resume"] .row-name').click();
  assert.equal(await p.locator('.detail__actions a').first().getAttribute('href'), '/resume.pdf');
  assert.equal(await p.locator('.detail__actions a').first().getAttribute('target'), '_blank');
  await p.goBack();
  await p.waitForSelector('.detail', { state: 'detached' });
  await p.click(phone ? '.rk-logo' : '.wordmark');
  await p.click('[data-feature="about"]');
  await p.waitForSelector('.detail--about');
  await p.goto('/blogs/');
  await shot('blogs');
  assert.deepEqual(await p.locator('.row-name small').allTextContents(), ['Blog #012','Blog #011','Blog #010','Blog #009','Blog #008','Blog #007','Blog #006','Blog #005',
    'Blog #001','Blog #002','Blog #003','Blog #004']);
  for (const [i, row] of (await rows.all()).entries()) {
    const label = await row.locator('small').textContent();
    await row.evaluate(a => a.scrollIntoView({ block: 'center' }));
    if (phone && i) await row.tap();
    if (phone) await row.tap();
    else await row.locator('.row-name').click();
    await p.waitForSelector('.detail.blog .prose p');
    assert.equal(await p.locator('.detail__kicker').textContent(), label);
    if (!i) await shot('award');
    await p.click('.back');
    await p.waitForSelector('.detail', { state: 'detached' });
    assert.equal(new URL(p.url()).pathname, '/blogs/');
  }
  await p.click('.mode a:first-child');
  assert.equal(await canvas.isVisible(), true);
  await p.click('[data-feature="blog"]');
  await p.waitForSelector('.row.current');
  await p.goto('/blogs/shura/');
  await p.click('.blog .prose a');
  await p.waitForSelector('.detail[data-id="sufra"]');
  await p.goBack();
  await p.waitForSelector('.detail[data-id="shura"]');
  await p.goto('/blogs/big-bear/');
  await p.waitForSelector('.detail.blog .gallery img');
  assert.equal(await p.locator('.gallery img[alt]:not([alt=""])').count(), 3);
  for (const img of await p.locator('.detail img').all()) {
    await img.scrollIntoViewIfNeeded();
    await img.evaluate(i => i.decode());
  }
  await shot('blog-photos');
  await p.goto('/blogs/usc-high-tech/');
  await p.waitForSelector('.detail.blog');
  await p.click('.detail__next');
  await p.waitForSelector('.detail[data-id="sharer-scholars"]');
  await p.click('.back');
  await p.waitForSelector('.detail', { state: 'detached' });
  assert.equal(new URL(p.url()).pathname, '/blogs/');
  await p.goto('/projects/sufra');
  assert.equal(await p.locator('textarea').inputValue(), 'Personal notes');
  await p.goto('/shelf/experience');
  await p.waitForSelector('[data-feature="experience"][aria-current]');
  assert.equal(await p.locator('.flight').count(), 0);
  await p.goto('/?intro=1');
  const intro = p.locator('.flight');
  if (!calm && await intro.isVisible()) {
    if (phone) await intro.getByRole('button').tap();
    else await p.keyboard.press('Escape');
  }
  assert.equal(await intro.count(), 0);
  await p.goto('/');
  assert.equal(await intro.count(), 0, 'intro should only play once per tab');
  await p.click('.mode a:last-child');
  await p.click('.mode a:first-child');
  await p.waitForTimeout(710);
  assert.equal(await p.locator('.photo-motion, .constellation-motion').count(), 0);
  assert.equal(await canvas.isVisible(), true);
  console.log('Passed', width, height, { phone, calm });
  await p.close();
}
try {
  await test(1440, 900);
  await test(390, 844, true);
  await test(1024, 768, false, true);
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
