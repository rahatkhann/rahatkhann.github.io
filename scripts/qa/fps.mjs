// QA: frame timing for every bookshelf-site animation at 1440x900 on the real GPU.
//   node scripts/qa/fps.mjs [width] [height]
// Each animation is triggered and its frames recorded (rAF intervals) until it settles. "fps" is frames
// over the recorded window; over17 = frames slower than 60fps (>17.5ms); max = the worst frame.
// Run against `npm run build` + `npx vite preview --port 4173`.
import { chromium } from 'playwright';

const W = +(process.argv[2] || 1440);
const H = +(process.argv[3] || 900);
const base = 'http://localhost:4173';
const headed = process.env.HEADED === '1';
const b = await chromium.launch({ headless: !headed, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const ctx = await b.newContext({ viewport: { width: W, height: H } });
await ctx.addInitScript(() => {
  window.__rec = {
    on: false,
    d: [],
    loafs: [],
    start() {
      this.d = [];
      this.loafs = [];
      this.on = true;
      if (!this.obs)
        try {
          this.obs = new PerformanceObserver((l) =>
            l.getEntries().forEach((e) => {
              if (!this.on) return;
              const s = (e.scripts || []).sort((a, b) => b.duration - a.duration)[0];
              this.loafs.push(`${Math.round(e.duration)}ms(script ${Math.round(e.scripts?.reduce((a, x) => a + x.duration, 0) || 0)}, render ${Math.round(e.renderStart ? e.startTime + e.duration - e.renderStart : 0)}, style+layout ${Math.round(e.styleAndLayoutStart ? e.startTime + e.duration - e.styleAndLayoutStart : 0)}${s ? ' top: ' + (s.sourceFunctionName || s.invoker || '?') + '@' + (s.sourceURL || '').split('/').pop() + ':' + s.sourceCharPosition : ''})`);
            }),
          );
          this.obs.observe({ type: 'long-animation-frame' });
        } catch {}
      let last = performance.now();
      const f = (now) => {
        if (!this.on) return;
        this.d.push(now - last);
        last = now;
        requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    },
    stop() {
      this.on = false;
      const d = this.d.slice(1).sort((a, b) => a - b);
      if (!d.length) return { frames: 0 };
      const sum = d.reduce((a, x) => a + x, 0);
      const pct = (q) => d[Math.min(d.length - 1, Math.floor(d.length * q))].toFixed(1);
      return { loafs: this.loafs.slice(0, 4), frames: d.length, fps: ((d.length * 1000) / sum).toFixed(1), p50: pct(0.5), p95: pct(0.95), max: d[d.length - 1].toFixed(1), over17: d.filter((x) => x > 17.5).length, over33: d.filter((x) => x > 34).length };
    },
  };
});
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
const results = [];

async function measure(name, act, ms) {
  await p.evaluate(() => window.__rec.start());
  await act();
  await p.waitForTimeout(ms);
  const r = await p.evaluate(() => window.__rec.stop());
  results.push({ name, ...r });
  console.log(`${name.padEnd(34)} ${JSON.stringify(r)}`);
}

// homepage
await p.goto(base + '/', { waitUntil: 'networkidle' });
await p.waitForTimeout(1200);
await measure('home: idle', async () => {}, 1500);
await measure('home: smooth scroll to Projects', () => p.evaluate(() => document.querySelector('.hm-nav__link[href="#projects"]').click()), 1500);
// hover preview: move across the rows
const rows = await p.$$('#hm-exp .hm-row');
await p.evaluate(() => document.querySelector('#hm-exp').scrollIntoView({ block: 'center' }));
await p.waitForTimeout(500);
await measure(
  'home: hover preview across rows',
  async () => {
    for (const r of rows) {
      const bb = await r.boundingBox();
      await p.mouse.move(bb.x + bb.width * 0.3, bb.y + bb.height / 2, { steps: 8 });
      await p.waitForTimeout(220);
    }
  },
  400,
);
await p.mouse.move(5, 5);
await p.evaluate(() => document.querySelector('.hm-doorsec').scrollIntoView({ block: 'center' }));
await p.hover('.hm-doorcard'); // prefetch the app
await p.waitForTimeout(800);
await measure('home → shelf (card)', () => p.click('.hm-doorcard'), 1800);

// shelf
await p.mouse.move(W / 2, H * 0.55);
await measure('shelf: idle', async () => {}, 1200);
await p.focus('#shelf');
await measure('shelf: select next (→)', () => p.keyboard.press('ArrowRight'), 1200);
await measure('shelf: select prev (←)', () => p.keyboard.press('ArrowLeft'), 1200);
await measure('shelf: glide to next shelf (↓)', () => p.keyboard.press('ArrowDown'), 1600);
await measure('shelf: glide back (↑)', () => p.keyboard.press('ArrowUp'), 1600);
await measure('shelf: tab to Me (glide)', () => p.click('.frame-tab[data-type="me"]'), 1800);
await measure('shelf: tab to Projects (glide)', () => p.click('.frame-tab[data-type="project"]'), 1800);
await p.focus('.bc-row.is-active .sh-box[aria-current="true"]'); // Enter opens the selected book when it has focus
await measure('shelf → detail (open flip + reveal)', () => p.keyboard.press('Enter'), 2600);
await measure('detail: scroll', () => p.mouse.wheel(0, 900), 1000);
await measure('detail → shelf (close)', () => p.keyboard.press('Escape'), 2200);
await measure('shelf: List view', () => p.click('.shelf-mode button:last-child, [data-mode="list"]').catch(() => {}), 1200);
await measure('shelf → home (Esc)', () => p.keyboard.press('Escape'), 1500);

const bad = results.filter((r) => r.frames && (+r.fps < 57 || r.over33 > 0));
console.log('\nbelow 60fps (fps < 57 or any frame > 34ms):', bad.length ? bad.map((r) => r.name) : 'none');
console.log('page errors:', errors.length ? errors : 'none');
await b.close();
