import { reducedMotion } from '../motion';
import './journal.css';

export function bindJournal(el: HTMLElement, id: string) {
  el.classList.add('project');
  const rest = el.querySelector<HTMLElement>('.detail__rest')!;
  const sections = Array.from(rest.querySelectorAll<HTMLElement>('.dsec'));
  const book = document.createElement('article');
  book.className = 'journal';
  book.tabIndex = -1;
  book.setAttribute('aria-label', 'Project notebook');
  book.innerHTML = `
    <div class="leaf"><header class="t-micro">Project journal <span>01</span></header></div>
    <div class="leaf"><header class="t-micro">Field notes <span>02</span></header>
      <div class="pad">
        <label class="t-micro">Your notes
          <textarea rows="3" maxlength="5000" placeholder="Write a note…"></textarea>
        </label>
        <div class="tools t-label">
          <button type="button" aria-pressed="false">Draw</button>
          <button type="button" disabled>Undo</button>
          <small>Local to this browser</small>
        </div>
        <svg viewBox="0 0 400 160" aria-label="Sketch area" role="img"></svg>
      </div>
    </div>`;
  rest.prepend(book);
  const leaves = book.querySelectorAll<HTMLElement>('.leaf');
  const pad = book.querySelector<HTMLElement>('.pad')!;
  // Preserve reading order and reserve room for the writing area on the right.
  const split = Math.ceil(sections.length * 0.6);
  leaves[0].append(...sections.slice(0, split));
  pad.before(...sections.slice(split));
  const open = document.createElement('button');
  open.className = 'read-book t-label';
  open.textContent = 'Open book';
  el.querySelector('.detail__figure')!.append(open);
  open.onclick = () => {
    book.focus({ preventScroll: true });
    book.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'instant' : 'smooth' });
    if (!reducedMotion() && el.classList.contains('from-shelf')) {
      leaves[0].getAnimations().forEach(a => a.cancel());
      leaves[0].animate([
        { transform: 'perspective(1600px) rotateY(145deg)' },
        { transform: 'perspective(1600px) rotateY(0)' },
      ], { duration: 880, easing: 'cubic-bezier(.23,.66,.23,1)' });
    }
  };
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
