/**
 * "Pin a note": the corkboard's note form (lazy-loaded the first time the board is used).
 * Sends the note privately to Rahat through Web3Forms or Formspree (content/notes.json), with a hidden
 * honeypot field, a 280-character limit and a one-note-a-minute limit per browser. The visitor's own
 * note stays pinned on their board (localStorage) with a "sent to Rahat" stamp; nothing a visitor
 * writes is ever shown to anyone else. Rahat's featured notes are listed too.
 */
import './notes.css';
import type { NotesConfig } from '../../types';
import type { RoomCtx } from '../ctx';
import { featuredOf, lastSentAt, loadOwn, markSent, NAME_MAX, NOTE_MAX, RATE_MS, saveOwn, type Board } from './board';

async function send(cfg: NotesConfig, name: string, message: string): Promise<boolean> {
  const who = name || 'Anonymous visitor';
  if (cfg.provider === 'web3forms') {
    const res = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ access_key: cfg.key, subject: `A note on your room's corkboard from ${who}`, from_name: 'Room corkboard', name: who, message, botcheck: '' }),
    });
    const data = await res.json().catch(() => ({}));
    return res.ok && data.success !== false;
  }
  const res = await fetch(cfg.key, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ name: who, message, _subject: `A note on your room's corkboard from ${who}` }),
  });
  return res.ok;
}

const fmt = (d: string) => {
  const t = new Date(d);
  return Number.isNaN(+t) ? '' : t.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

export function openNotes(ctx: RoomCtx, anchor: Element, board: Board | null, onClose: () => void): void {
  const cfg = ctx.content.notes;
  const email = ctx.content.links.email;
  const offline = cfg.provider === 'none';

  ctx.panel({
    id: 'notes',
    title: 'Pin a note',
    className: 'pn-notes',
    width: 380,
    anchor,
    onClose,
    render: (body) => {
      const el = (tag: string, cls: string, text?: string) => {
        const n = document.createElement(tag);
        n.className = cls;
        if (text) n.textContent = text;
        return n;
      };
      const wrap = el('div', 'nt');
      body.append(wrap);

      let status!: HTMLElement;
      const lists = el('div', 'nt__lists');

      const noteCard = (n: { name?: string; message: string; date?: string }, stamp: boolean) => {
        const c = el('article', `nt__card${stamp ? ' is-own' : ''}`);
        const q = el('p', 'nt__text', n.message);
        const by = el('p', 'nt__by', [n.name || (stamp ? 'You' : 'Anonymous'), n.date ? fmt(n.date) : ''].filter(Boolean).join(' · '));
        c.append(q, by);
        if (stamp) c.append(el('span', 'nt__stamp', 'Sent to Rahat ✓'));
        return c;
      };
      const renderLists = () => {
        lists.textContent = '';
        const own = loadOwn();
        if (own.length) {
          lists.append(el('h3', 'nt__h', 'Your notes'));
          own.forEach((n) => lists.append(noteCard(n, true)));
        }
        const feat = featuredOf(ctx);
        if (feat.length) {
          lists.append(el('h3', 'nt__h', 'Pinned by Rahat'));
          feat.forEach((n) => lists.append(noteCard(n, false)));
        }
      };

      if (offline) {
        const off = el('div', 'nt__off');
        off.append(el('p', 'nt__lede', "Notes aren't set up yet, so nothing you type here would reach me."));
        const a = el('a', 'nt__btn nt__btn--link', 'Email me instead') as HTMLAnchorElement;
        a.href = email;
        off.append(a);
        wrap.append(off);
        status = el('p', 'nt__status');
      } else {
        const form = el('form', 'nt__form') as HTMLFormElement;
        form.noValidate = true;
        form.setAttribute('autocomplete', 'off');
        form.innerHTML = `
          <p class="nt__lede">Leave me a note. It comes to me privately; only notes I choose are pinned for everyone.</p>
          <label class="nt__label" for="nt-name">Name <span>(optional)</span></label>
          <input id="nt-name" class="nt__field" name="name" maxlength="${NAME_MAX}" autocomplete="off" />
          <label class="nt__label" for="nt-msg">Your note</label>
          <textarea id="nt-msg" class="nt__field nt__area" name="message" rows="5" maxlength="${NOTE_MAX}" aria-describedby="nt-count nt-status" required></textarea>
          <p class="nt__count" id="nt-count"><span class="nt__n">0</span> / ${NOTE_MAX}</p>
          <div class="nt__hp" aria-hidden="true"><label>Leave this empty<input type="text" name="website" tabindex="-1" autocomplete="off" /></label></div>
          <button type="submit" class="nt__btn">Pin it</button>
          <p class="nt__status" id="nt-status" role="status" aria-live="polite"></p>`;
        wrap.append(form);
        status = form.querySelector<HTMLElement>('.nt__status')!;
        const msg = form.querySelector<HTMLTextAreaElement>('[name=message]')!;
        const nameIn = form.querySelector<HTMLInputElement>('[name=name]')!;
        const hp = form.querySelector<HTMLInputElement>('[name=website]')!;
        const btn = form.querySelector<HTMLButtonElement>('.nt__btn')!;
        const count = form.querySelector<HTMLElement>('.nt__n')!;
        const say = (t: string, bad = false) => {
          status.textContent = t;
          status.classList.toggle('is-bad', bad);
        };
        msg.addEventListener('input', () => (count.textContent = String(msg.value.length)));
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const message = msg.value.trim();
          const name = nameIn.value.trim().slice(0, NAME_MAX);
          if (!message) {
            say('Write a few words first.', true);
            msg.focus();
            return;
          }
          if (message.length > NOTE_MAX) {
            say(`That is ${message.length - NOTE_MAX} characters too long (limit ${NOTE_MAX}).`, true);
            return;
          }
          if (hp.value) {
            // a bot filled the hidden field: look like it worked, send nothing, pin nothing
            say('Pinned. Sent to Rahat ✓');
            form.reset();
            return;
          }
          const wait = RATE_MS - (Date.now() - lastSentAt());
          if (wait > 0) {
            say(`One note a minute, please. Try again in ${Math.ceil(wait / 1000)}s.`, true);
            return;
          }
          btn.disabled = true;
          say('Sending…');
          let ok = false;
          try {
            ok = await send(cfg, name, message);
          } catch {
            ok = false;
          }
          btn.disabled = false;
          if (!ok) {
            say("That didn't go through. Your note is still here; try again, or email me.", true);
            const a = document.createElement('a');
            a.href = email;
            a.textContent = ' Email instead';
            status.append(a);
            return;
          }
          markSent();
          saveOwn([{ name, message, date: new Date().toISOString().slice(0, 10) }, ...loadOwn()]);
          board?.render(true);
          form.reset();
          count.textContent = '0';
          renderLists();
          say('Pinned to the board. Sent to Rahat ✓');
        });
      }
      wrap.append(lists);
      renderLists();
    },
  });
}
