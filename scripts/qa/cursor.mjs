// Cursor QA: hover every registered room object; the dot must sit on the pointer (10px), the OPEN pill
// must not cover the pointer, and it must stay inside the viewport (flipping near the edges).
//   node scripts/qa/cursor.mjs [base=http://localhost:4173]
import { chromium } from 'playwright';
const [, , base = 'http://localhost:4173'] = process.argv;
const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await p.goto(base + '/room', { waitUntil: 'networkidle' });
await p.waitForTimeout(3000);
const ids = await p.evaluate(() => [...document.querySelectorAll('.room-svg [data-rid]')].map((e) => e.dataset.rid));
let bad = 0, n = 0;
for (const id of ids) {
  const r = await p.locator(`.room-svg [data-rid="${id}"]`).first().boundingBox();
  if (!r || r.width < 2) continue;
  // aim at the painted part nearest the box centre
  const pt = await p.evaluate(([rid, cx, cy]) => {
    const el = document.querySelector(`.room-svg [data-rid="${rid}"]`);
    for (let d = 0; d < 60; d += 3)
      for (const [dx, dy] of [[0, 0], [d, 0], [-d, 0], [0, d], [0, -d], [d, d], [-d, -d], [d, -d], [-d, d]]) {
        const t = document.elementFromPoint(cx + dx, cy + dy);
        if (t && t.closest('[data-rid]') === el) return [cx + dx, cy + dy];
      }
    return null;
  }, [id, r.x + r.width / 2, r.y + r.height / 2]);
  if (!pt) continue;
  await p.mouse.move(pt[0] - 20, pt[1] - 20);
  await p.mouse.move(pt[0], pt[1], { steps: 3 });
  await p.waitForTimeout(260);
  const m = await p.evaluate(() => {
    const c = document.querySelector('.cursor');
    const dot = document.querySelector('.cursor__dot').getBoundingClientRect();
    const pill = document.querySelector('.cursor__pill').getBoundingClientRect();
    return { state: c.dataset.state, dot: [dot.left + dot.width / 2, dot.top + dot.height / 2, dot.width], pill: [pill.left, pill.top, pill.right, pill.bottom] };
  });
  n++;
  const onDot = Math.hypot(m.dot[0] - pt[0], m.dot[1] - pt[1]) < 0.75 && Math.abs(m.dot[2] - 10) < 0.6;
  const covers = pt[0] >= m.pill[0] && pt[0] <= m.pill[2] && pt[1] >= m.pill[1] && pt[1] <= m.pill[3];
  const inside = m.pill[0] >= 0 && m.pill[1] >= 0 && m.pill[2] <= 1440 && m.pill[3] <= 900;
  if (m.state !== 'open' || !onDot || covers || !inside) {
    bad++;
    console.log('✗', id, JSON.stringify(m), { onDot, covers, inside });
  }
}
console.log(`${n} objects hovered, ${bad} problems`);
await b.close();
