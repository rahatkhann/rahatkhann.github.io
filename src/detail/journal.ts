import './journal.css';

export function bindJournal(el: HTMLElement, id: string) {
  el.classList.add('project');
  const pad = document.createElement('section');
  pad.className = 'pad';
  pad.innerHTML = `
    <label class="t-micro">Your notes
      <textarea rows="3" maxlength="5000" placeholder="Write a note…"></textarea>
    </label>
    <div class="tools t-label">
      <button type="button" aria-pressed="false">Draw</button>
      <button type="button" disabled>Undo</button>
      <small>Local to this browser</small>
    </div>
    <svg viewBox="0 0 400 160" aria-label="Sketch area" role="img"></svg>`;
  el.querySelector('.detail__next')!.before(pad);
  const note = pad.querySelector('textarea')!;
  const svg = pad.querySelector('svg')!;
  const [draw, undo] = pad.querySelectorAll('button');
  const key = 'rk-journal:' + id;
  const strokes: string[] = [];
  const path = (points: string) => {
    const line = document.createElementNS(svg.namespaceURI!, 'polyline');
    line.setAttribute('points', points);
    svg.append(line);
    undo.disabled = false;
    return line;
  };
  try {
    const data = JSON.parse(localStorage.getItem(key) || '{}');
    note.value = data.note ?? '';
    if (Array.isArray(data.strokes)) for (const points of data.strokes) {
      if (typeof points === 'string') { strokes.push(points); path(points); }
    }
  } catch { /* storage may be unavailable */ }
  function save() {
    try { localStorage.setItem(key, JSON.stringify({ note: note.value, strokes })); }
    catch { pad.querySelector('small')!.textContent = 'Unable to save'; }
  }
  note.oninput = save;
  draw.onclick = () => draw.setAttribute('aria-pressed', String(pad.classList.toggle('drawing')));
  undo.onclick = () => {
    strokes.pop();
    svg.lastElementChild?.remove();
    undo.disabled = !strokes.length;
    save();
  };
  svg.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0 || !pad.classList.contains('drawing')) return;
    svg.setPointerCapture(e.pointerId);
    const rect = svg.getBoundingClientRect();
    const line = path('');
    let points = '';
    const move = (event: PointerEvent) => {
      if (event.pointerId !== e.pointerId) return;
      const x = Math.round((event.clientX - rect.left) * 400 / rect.width);
      const y = Math.round((event.clientY - rect.top) * 160 / rect.height);
      points += ' ' + x + ',' + y;
      line.setAttribute('points', points);
    };
    move(e);
    move(e); // a zero-length segment with round caps renders a single pen tap
    svg.onpointermove = move;
    svg.onlostpointercapture = () => {
      svg.onpointermove = null;
      svg.onlostpointercapture = null;
      strokes.push(points);
      save();
    };
  };
}
