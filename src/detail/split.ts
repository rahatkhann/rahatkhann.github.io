/** Split a plain-text element into visual lines, each inside its own overflow mask. */
export interface Split {
  lines: HTMLElement[]; // inner spans (animate these)
  restore(): void;
}

export function splitLines(el: HTMLElement): Split {
  const text = (el.textContent ?? '').trim();
  const html = el.innerHTML; // restored as-is (keeps e.g. the no-break spans)
  const words = text.split(/\s+/);
  el.textContent = '';
  const spans = words.map((w, i) => {
    const s = document.createElement('span');
    s.textContent = w;
    s.style.display = 'inline-block';
    el.append(s);
    if (i < words.length - 1) el.append(' ');
    return s;
  });
  const groups: string[][] = [];
  let top = NaN;
  spans.forEach((s, i) => {
    const t = s.offsetTop;
    if (Number.isNaN(top) || Math.abs(t - top) > 4) {
      groups.push([]);
      top = t;
    }
    groups[groups.length - 1].push(words[i]);
  });
  el.textContent = '';
  const lines = groups.map((g) => {
    const mask = document.createElement('span');
    mask.className = 'ln';
    const inner = document.createElement('span');
    inner.className = 'ln__in';
    inner.textContent = g.join(' ');
    inner.style.whiteSpace = 'nowrap'; // each line was measured to fit: never re-wrap inside a word
    mask.append(inner);
    el.append(mask);
    return inner;
  });
  return {
    lines,
    restore() {
      el.innerHTML = html;
    },
  };
}
