// QA: frame timing in the room at 1440x900 with the weather on. node scripts/qa/perf.mjs [weather] [trace.json]
// Reports rAF frame intervals and long animation frames (LoAF). Headless Chromium rasterises in
// software, so treat absolute numbers as an upper bound; the comparisons are what matter.
import { chromium } from 'playwright';
const weather = process.argv[2] || 'storm';
const tracePath = process.argv[3];
// the real GPU (ANGLE/D3D11 on Windows): headless software raster alone caps the room at ~24fps
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript((w) => {
  try {
    localStorage.setItem('rk-room', JSON.stringify({ weatherMode: w, curtains: 1, mainLight: true, deskLamp: true, volume: 0.6, sound: false, scenery: 'palms' }));
  } catch {}
}, weather);
const p = await ctx.newPage();
await p.goto('http://localhost:4173/room', { waitUntil: 'networkidle' });
await p.waitForTimeout(2500); // print-in done
if (tracePath) await b.startTracing(p, { path: tracePath, screenshots: false, categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline.frame'] });
const res = await p.evaluate(
  () =>
    new Promise((done) => {
      const loafs = [];
      try {
        new PerformanceObserver((l) => l.getEntries().forEach((e) => loafs.push(Math.round(e.duration)))).observe({ type: 'long-animation-frame', buffered: false });
      } catch {}
      const d = [];
      let last = performance.now();
      const t0 = last;
      const f = (now) => {
        d.push(now - last);
        last = now;
        if (now - t0 < 5000) requestAnimationFrame(f);
        else {
          d.sort((a, b) => a - b);
          const pct = (q) => d[Math.floor(d.length * q)].toFixed(1);
          done({ frames: d.length, fps: (d.length / 5).toFixed(1), p50: pct(0.5), p95: pct(0.95), p99: pct(0.99), max: d[d.length - 1].toFixed(1), over17: d.filter((x) => x > 17.5).length, over33: d.filter((x) => x > 34).length, loafs: loafs.length, loafMax: Math.max(0, ...loafs) });
        }
      };
      requestAnimationFrame(f);
    }),
);
if (tracePath) await b.stopTracing();
console.log(weather, JSON.stringify(res));
await b.close();
