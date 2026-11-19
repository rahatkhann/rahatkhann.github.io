// Lists every remaining TODO in /content. Run: npm run todo
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
/** How-to docs mention "TODO" while explaining it; they are not content. */
const DOCS = ['README.md', 'NOTES-SETUP.md'];
const walk = (d: string): string[] =>
  readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    return statSync(p).isDirectory() ? (f === 'media' ? [] : walk(p)) : /\.(md|json)$/.test(f) && !DOCS.includes(f) ? [p] : [];
  });

let total = 0;
for (const file of walk(join(root, 'content'))) {
  const hits = readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .map((l, i) => [i + 1, l] as const)
    .filter(([, l]) => l.includes('TODO'));
  if (!hits.length) continue;
  total += hits.length;
  console.log(`\n${relative(root, file)}  (${hits.length})`);
  for (const [n, l] of hits) console.log(`  ${String(n).padStart(3)}  ${l.trim().slice(0, 110)}`);
}
console.log(total ? `\n${total} TODO lines left.` : '\nNo TODOs left. Ship it.');
