// QA: frame timing for every bookshelf-site animation at 1440x900 on the real GPU.
//   node scripts/qa/fps.mjs [width] [height] [devicePixelRatio]
// Each animation is triggered and its frames recorded (rAF intervals) until it settles. "fps" is frames
// over the recorded window; over17 = frames slower than 60fps (>17.5ms); max = the worst frame.
// Run against `npm run build` + `npx vite preview --port 4173`.
import { chromium } from 'playwright';

const W = +(process.argv[2] || 1440);
const H = +(process.argv[3] || 900);
const base = 'http://localhost:4173';
const headed = process.env.HEADED === '1';
// GPU=0 emulates a weak / unaccelerated GPU (software raster, like a browser with hardware acceleration off)
const gpuArgs = process.env.GPU === '0' ? ['--disable-gpu'] : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'];
const b = await chromium.launch({ headless: !headed, args: gpuArgs });
const DPR = +(process.argv[4] || 1);
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR });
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
if (process.env.CSS) await p.addStyleTag({ content: process.env.CSS }); // experiments
await p.waitForTimeout(1200);
await measure('home: idle', async () => {}, 1500);
// scroll down from the intro with the wheel: the page scrolls, then the bookcase docks
await p.mouse.move(720, 450);
await measure(
  'home: wheel scroll into the bookcase',
  async () => {
    for (let i = 0; i < 10; i++) {
      await p.mouse.wheel(0, 100);
      await p.waitForTimeout(40);
    }
  },
  1400,
);
await p.evaluate(() => document.getElementById('main').scrollIntoView());
await p.waitForTimeout(600);
await measure('shelf: idle', async () => {}, 1200);
await p.focus('.bc-row.is-active .sh-box[aria-current="true"]');
await measure('shelf: select next (→)', () => p.keyboard.press('ArrowRight'), 1200);
await measure('shelf: select prev (←)', () => p.keyboard.press('ArrowLeft'), 1200);
await measure('shelf: wheel to next shelf', () => p.mouse.wheel(0, 120), 1600);
await measure('shelf: wheel back', () => p.mouse.wheel(0, -120), 1600);
await measure('shelf: tab to Me (glide)', () => p.click('.bc-shelves button:has-text("Me")'), 1800);
await measure('shelf: tab to Projects (glide)', () => p.click('.bc-shelves button:has-text("Projects")'), 1800);
await p.focus('.bc-row.is-active .sh-box[aria-current="true"]'); // Enter opens the selected book when it has focus
await measure('shelf → detail (open flip + reveal)', () => p.keyboard.press('Enter'), 2600);
await measure('detail: scroll', () => p.mouse.wheel(0, 900), 1000);
await measure('detail → shelf (close)', () => p.keyboard.press('Escape'), 2200);
await measure('shelf: List view', () => p.click('[data-mode="list"]'), 1200);
await p.click('[data-mode="shelf"]');
await p.waitForTimeout(1000);
await measure('page: smooth scroll back to the intro', () => p.evaluate(() => scrollTo({ top: 0, behavior: 'smooth' })), 1500);
await measure('intro → bookcase via nav link', () => p.click('.hm-nav__link:has-text("Experience")'), 2000);

const bad = results.filter((r) => r.frames && (+r.fps < 57 || r.over33 > 0));
console.log('\nbelow 60fps (fps < 57 or any frame > 34ms):', bad.length ? bad.map((r) => r.name) : 'none');
console.log('page errors:', errors.length ? errors : 'none');
await b.close();
