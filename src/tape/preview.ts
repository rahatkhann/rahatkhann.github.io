// Dev-only: renders every spine and cover at several sizes. Open /src/tape/preview.html under `vite`.
import '../theme/tokens.css';
import '../styles/base.css';
import './preview.css';
import content from '../generated/content.json';
import type { Item } from '../types';
import { renderCoverBack, renderCoverFace, renderSpineFace } from './index';

const items = content.items as unknown as Item[];
const out = document.getElementById('out')!;
const params = new URLSearchParams(location.search);
const only = params.get('only');

function section(title: string, cls: string, make: (it: Item) => HTMLElement, list = items) {
  const h = document.createElement('h2');
  h.textContent = title;
  const row = document.createElement('div');
  row.className = 'row';
  for (const it of list) {
    const box = document.createElement('div');
    box.className = `box ${cls}`;
    box.append(make(it));
    row.append(box);
  }
  out.append(h, row);
}

const wanted = (s: string) => !only || only === s;
if (wanted('spines')) {
  section('Spines 77px', 'spine77', renderSpineFace);
  section('Spines 40px', 'spine40', renderSpineFace);
}
if (wanted('covers')) {
  section('Covers 250px', 'cover250', (it) => renderCoverFace(it, { size: 'shelf', eager: true }));
}
if (wanted('detail')) {
  section('Covers 420px', 'cover420', (it) => renderCoverFace(it, { size: 'detail', eager: true }), items.slice(0, 4));
  section('Back', 'back250', () => renderCoverBack(), items.slice(0, 1));
}
(document.body as HTMLElement).dataset.ready = '1';
