// Room screenshots at the three QA sizes + an overlap / centring report.
//   node scripts/qa/room.mjs [base=http://localhost:4173] [outdir=.cache/qa/r2] [tag=now]
// Overlaps compare the visible art of every registered object (not its enlarged tap target);
// nested controls (TV knobs inside the TV, cards inside the corkboard) are skipped.
import { chromium } from 'playwright';
const [, , base = 'http://localhost:4173', out = '.cache/qa/r2', tag = 'now'] = process.argv;
const b = await chromium.launch();
const errors = [];
for (const [w, h, mobile] of [[1440, 900, false], [1920, 1080, false], [390, 844, true]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
  const p = await ctx.newPage();
  p.on('console', (m) => m.type() === 'error' && errors.push(`${w}: ${m.text()}`));
  p.on('pageerror', (e) => errors.push(`${w}: ${e.message}`));
  await p.goto(base + '/room', { waitUntil: 'networkidle' });
  await p.waitForTimeout(3200);
  await p.screenshot({ path: `${out}/room-${tag}-${w}.png` });
  const rep = await p.evaluate(() => {
    const r = (el) => el && el.getBoundingClientRect();
    const art = (e) => {
      let L = 1e9, T = 1e9, R = -1e9, B = -1e9;
      for (const k of e.querySelectorAll('path, rect, circle, ellipse, text, line, polygon')) {
        if (k.closest(".hit, clipPath, [display=\"none\"], .steam, .smoke, .kitten-fx, .lamp-glow, .rpi-tag, [clip-path]") || k.classList.contains('ko')) continue;
        if (k.getAttribute('fill-opacity') === '0') continue;
        const q = k.getBoundingClientRect();
        if (!q.width && !q.height) continue;
        L = Math.min(L, q.left); T = Math.min(T, q.top); R = Math.max(R, q.right); B = Math.max(B, q.bottom);
      }
      return { left: L, top: T, right: R, bottom: B };
    };
    const name = r(document.querySelector('.frame__logo'));
    const sub = r(document.querySelector('.frame__subtitle'));
    const bc = r(document.querySelector('.bookcase-frame'));
    const svg = r(document.querySelector('.room-svg'));
    const objs = [...document.querySelectorAll('.room-svg [data-rid]')].map((e) => [e.dataset.rid, art(e), e]);
    const ignore = new Set(['window', 'curtain', 'desk', 'rug']);
    const hits = [];
    for (let i = 0; i < objs.length; i++)
      for (let j = i + 1; j < objs.length; j++) {
        const [a, ra, ea] = objs[i], [c, rc, ec] = objs[j];
        if (ea.contains(ec) || ec.contains(ea)) continue;
        if (a.startsWith('shelf') || c.startsWith('shelf') || ignore.has(a) || ignore.has(c)) continue;
        const ox = Math.min(ra.right, rc.right) - Math.max(ra.left, rc.left), oy = Math.min(ra.bottom, rc.bottom) - Math.max(ra.top, rc.top);
        if (ox > 1 && oy > 1) hits.push(`${a}×${c} ${Math.round(ox)}x${Math.round(oy)}`);
      }
    // the pendant cord vs the header text
    const cord = document.querySelector('[data-obj="pendant"] .pend-cord');
    const cr = r(cord);
    const crossesText = !!(cr && [name, sub].some((t) => t && cr.left < t.right && cr.right > t.left && cr.top < t.bottom));
    const ftr = r(document.getElementById('frame-footer'));
    const rug = document.querySelector('[data-obj="rug"]');
    const rr = rug && art(rug);
    return {
      vw: innerWidth,
      svg: svg && [Math.round(svg.left), Math.round(svg.width)],
      nameCx: name && Math.round(name.left + name.width / 2),
      bookcaseCx: bc && Math.round(bc.left + bc.width / 2),
      subBottom: sub && Math.round(sub.bottom),
      cordTop: cr && Math.round(cr.top),
      cordCrossesHeaderText: crossesText,
      footerTop: ftr && Math.round(ftr.top),
      rugBottom: rr && Math.round(rr.bottom),
      overlaps: hits,
    };
  });
  console.log(w, JSON.stringify(rep));
  await ctx.close();
}
console.log(errors.length ? errors.join('\n') : 'no console errors');
await b.close();
