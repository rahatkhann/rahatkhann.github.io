// Content QA: full-page shots of the homepage and detail pages, shelf captions, plus a text audit.
//   node scripts/qa/content.mjs [base=http://localhost:4173] [outdir=.cache/qa/content] [pages=all]
// The audit fails on: TODO, El Camino, X/Twitter links, phone-number-like strings, a visible BOOK link
// while links.json → booking is empty, and broken internal links.
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const [, , base = 'http://localhost:4173', out = '.cache/qa/content', only = ''] = process.argv;
mkdirSync(out, { recursive: true });
const links = JSON.parse(readFileSync('content/links.json', 'utf8'));
const content = JSON.parse(readFileSync('src/generated/content.json', 'utf8'));
const routes = ['/', ...content.site.shelves.map((s) => `/shelf/${s.type === 'me' ? 'me' : s.type === 'project' ? 'projects' : s.type === 'experience' ? 'experience' : 'vlogs'}`), ...content.items.map((i) => i.route)];
const sizes = [[1440, 900, false], [390, 844, true]];
const BAD = [
  [/\bTODO\b/, 'TODO'],
  [/El Camino/i, 'El Camino'],
  [/twitter\.com|x\.com\/|\bON X\b/i, 'X/Twitter'],
  [/\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}/, 'phone number'],
  [/lorem|ipsum|example\.com/i, 'placeholder'],
];
const problems = [];
const b = await chromium.launch();
for (const [w, h, mobile] of sizes) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
  const p = await ctx.newPage();
  p.on('console', (m) => m.type() === 'error' && problems.push(`${w} console: ${m.text()}`));
  p.on('pageerror', (e) => problems.push(`${w} pageerror: ${e.message}`));
  for (const r of routes) {
    if (only && !only.split(',').some((o) => r === o || r.endsWith(o))) continue;
    await p.goto(base + r, { waitUntil: 'networkidle' });
    await p.waitForTimeout(r === '/' ? 900 : 2200);
    const name = (r === '/' ? 'home' : r.slice(1).replace(/\//g, '-')) + `-${w}`;
    if (r === '/') await p.screenshot({ path: `${out}/${name}.png`, fullPage: true });
    else if (/^\/(projects|me|experience|vlogs)\//.test(r)) {
      // the detail layer scrolls inside itself: grow the viewport to its full height for the shot
      await p.waitForFunction(() => (document.querySelector('.detail')?.scrollHeight ?? 0) > innerHeight + 40, null, { timeout: 8000 }).catch(() => {});
      await p.waitForTimeout(300);
      const full = await p.evaluate(() => {
        // pin the vh-based cover height first, so the taller viewport doesn't grow the hero
        const d = document.querySelector('.detail');
        if (!d) return innerHeight;
        d.style.setProperty('--d-cover-h', `${Math.min(innerHeight * 0.78, innerWidth * 0.78 * 1.4)}px`);
        d.querySelectorAll('.detail__hero').forEach((h) => (h.style.minHeight = `${innerHeight}px`));
        return d.scrollHeight;
      });
      await p.setViewportSize({ width: w, height: Math.min(full, 6000) });
      await p.waitForTimeout(500);
      await p.screenshot({ path: `${out}/${name}.png` });
      await p.setViewportSize({ width: w, height: h });
    } else await p.screenshot({ path: `${out}/${name}.png` });
    const audit = await p.evaluate(() => {
      const vis = (el) => {
        const s = getComputedStyle(el);
        const q = el.getBoundingClientRect();
        return s.visibility !== 'hidden' && s.display !== 'none' && q.width > 0 && q.height > 0 && !el.closest('[hidden], [aria-hidden="true"]');
      };
      const text = document.body.innerText;
      const anchors = [...document.querySelectorAll('a[href]')].filter(vis).map((a) => ({ href: a.getAttribute('href'), text: a.textContent.trim(), label: a.getAttribute('aria-label') || '' }));
      // on a phone the layout viewport (innerWidth) grows with the overflow, so compare with clientWidth
      const cw = document.documentElement.clientWidth;
      const overflowX = document.documentElement.scrollWidth > cw + 1 || innerWidth > cw + 1;
      return { text, anchors, overflowX, title: document.title };
    });
    for (const [re, what] of BAD) if (re.test(audit.text)) problems.push(`${w} ${r}: ${what} in text: "${audit.text.match(re)[0]}"`);
    for (const a of audit.anchors) {
      for (const [re, what] of BAD) if (re.test(a.href)) problems.push(`${w} ${r}: ${what} link ${a.href}`);
      if (!a.href || a.href === '#') problems.push(`${w} ${r}: empty link "${a.text || a.label}"`);
      if (!links.booking && /^BOOK$|book a (call|meeting)/i.test(a.text + ' ' + a.label)) problems.push(`${w} ${r}: BOOK link visible (${a.text || a.label})`);
    }
    if (audit.overflowX) problems.push(`${w} ${r}: horizontal page scroll`);
    console.log(`${w} ${r}  "${audit.title}"`);
  }
  await ctx.close();
}
// internal routes resolve (the app answers every path with the shell, so check the item list instead)
const known = new Set(routes);
for (const i of content.items) for (const m of (i.bodyHtml.match(/href="(\/[^"]+)"/g) ?? [])) {
  const href = m.slice(6, -1);
  if (!known.has(href) && !href.startsWith('/resume.pdf')) problems.push(`${i.id}: body links to unknown route ${href}`);
}
await b.close();
console.log(problems.length ? `\n${problems.length} problem(s):\n` + problems.join('\n') : '\nno problems');
