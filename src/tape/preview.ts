// Dev-only: renders every spine and cover at its real proportions. Open /src/tape/preview.html under `vite`.
// ?only=spines|covers|detail   ?h=<shelf height px> (default 400)
import '../theme/tokens.css';
import '../styles/fonts.css';
import '../styles/base.css';
import './preview.css';
import content from '../generated/content.json';
import type { Item } from '../types';
import { renderCoverBack, renderCoverFace, renderSpineFace } from './index';

const items = content.items as unknown as Item[];
const out = document.getElementById('out')!;
const params = new URLSearchParams(location.search);
const only = params.get('only');
const H = Number(params.get('h') ?? 400);

/** Group items in bookcase order so each row is one shelf. */
const shelves = content.site.shelves.map((s) => items.filter((i) => i.type === s.type));

function sized(it: Item, kind: 'spine' | 'cover', h: number): HTMLElement {
  const hh = h * it.geom.heightF;
  const w = kind === 'spine' ? hh / it.geom.spineRatio : hh / it.geom.coverAspect;
  const box = document.createElement('div');
  box.className = 'box';
  box.style.cssText = `width:${w.toFixed(1)}px;height:${hh.toFixed(1)}px;container-type:size;position:relative;`;
  box.append(kind === 'spine' ? renderSpineFace(it) : renderCoverFace(it, { size: h > 450 ? 'detail' : 'shelf', eager: true }));
  return box;
}

function section(title: string, kind: 'spine' | 'cover', h: number) {
  const hd = document.createElement('h2');
  hd.textContent = title;
  out.append(hd);
  for (const shelf of shelves) {
    const row = document.createElement('div');
    row.className = 'row';
    row.style.alignItems = 'flex-end';
    for (const it of shelf) row.append(sized(it, kind, h));
    out.append(row);
  }
}

const wanted = (s: string) => !only || only === s;
if (wanted('spines')) {
  section(`Spines at ${H}px`, 'spine', H);
  section('Spines at 240px (mobile)', 'spine', 240);
}
if (wanted('covers')) section(`Covers at ${H}px`, 'cover', H);
if (wanted('detail')) {
  section('Covers at 640px (detail)', 'cover', 640);
  const b = document.createElement('div');
  b.className = 'box';
  b.style.cssText = 'width:216px;height:400px;position:relative;container-type:size;';
  b.append(renderCoverBack());
  out.append(b);
}
(document.body as HTMLElement).dataset.ready = '1';
