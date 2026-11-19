/**
 * The laptop's mini terminal (lazy-loaded the first time the laptop is used).
 * A paper-and-ink command line: help, about, projects, experience, vlogs, resume, contact, github,
 * linkedin, instagram, book (only with a booking link), clear, exit, weather, scenery, lights, music, tv + a few easter eggs.
 * Everything it changes in the room goes through the room state store; navigation goes through the bus.
 * Output is an aria-live log; the whole thing is keyboard-only friendly (history, tab completion, Esc).
 */
import './terminal.css';
import { bus, type NavTarget } from '../../bus';
import { reducedMotion } from '../../motion';
import type { Scenery, Weather } from '../../types';
import type { RoomCtx } from '../ctx';

const PROMPT = 'rahat@room:~$';
const WEATHERS = ['clear', 'rain', 'snow', 'fog', 'storm', 'cloudy', 'live'] as const;
const SCENERIES: Scenery[] = ['palms', 'mountains', 'city', 'beach', 'desert'];

/** Command name → what tab-completion offers as its first argument. */
const COMMANDS: Record<string, { help: string; args?: readonly string[] }> = {
  help: { help: 'list the commands' },
  about: { help: 'about me (opens the page)' },
  projects: { help: 'the projects shelf' },
  experience: { help: 'the experience shelf' },
  vlogs: { help: 'the vlogs shelf' },
  resume: { help: 'open the resume (PDF)' },
  contact: { help: 'ways to reach me' },
  github: { help: 'open GitHub' },
  linkedin: { help: 'open LinkedIn' },
  instagram: { help: 'open Instagram' },
  book: { help: 'book a meeting' }, // only while links.json has a booking link (see openTerminal)
  weather: { help: 'weather <clear|rain|snow|fog|storm|cloudy|live>', args: WEATHERS },
  scenery: { help: 'scenery <palms|mountains|city|beach|desert>', args: SCENERIES },
  lights: { help: 'lights <on|off>', args: ['on', 'off'] },
  music: { help: 'music <play|pause|next>', args: ['play', 'pause', 'next'] },
  tv: { help: 'tv <on|off>', args: ['on', 'off'] },
  cat: { help: 'say hi to {kitten}' },
  pet: { help: 'pet {kitten}' },
  feed: { help: 'feed {kitten}' },
  clear: { help: 'clear the screen' },
  exit: { help: 'close the terminal (or press Esc)' },
  whoami: { help: '' },
  sudo: { help: '' },
  soccer: { help: '' },
  led: { help: '' },
  neofetch: { help: '' },
  chai: { help: '' },
};
const HIDDEN = new Set(['whoami', 'sudo', 'soccer', 'led', 'neofetch', 'chai']);
/** Commands that don't exist at all right now (their link is empty): not listed, not completed, not found. */
const HIDDEN_LINKS = new Set<string>();
const ALIASES: Record<string, string> = { quit: 'exit', q: 'exit', cls: 'clear', ball: 'soccer', football: 'soccer', tea: 'chai', kitten: 'cat', kitty: 'cat', calendar: 'book', meeting: 'book', cv: 'resume', ig: 'instagram', insta: 'instagram', email: 'contact', mail: 'contact', '?': 'help' };

const BALL = String.raw`      _.--._
    .'\  ||  /'.
   / _ \ || / _ \
  |  (_) \/ (_)  |
   \  \ .-""-. /  /
    '. \/  ()  \/ .'
      '-.____.-'`;
const CUP = String.raw`    ( (
     ) )
  ........
  |      |]
  \      /
   '----'`;
const KITTY = String.raw` /\_/\
( o.o )
 > ^ <`;
const FETCH_LOGO = String.raw`   .-------.
  /  _ _  /|
 /_______/ |
 | .---. | |
 | | R | | /
 | '---' |/
 '-------'`;

// kept for the lifetime of the page, so reopening the terminal remembers what you typed
const history: string[] = [];
const startedAt = Date.now();

export function openTerminal(ctx: RoomCtx, anchor: Element, onClose: () => void): void {
  const { content } = ctx;
  // `book` exists only while there's a booking link; same for any other link that's empty
  if (!content.links.booking) HIDDEN_LINKS.add('book');
  if (!content.links.instagram) HIDDEN_LINKS.add('instagram');
  const timers: number[] = [];
  const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));

  ctx.panel({
    id: 'terminal',
    title: 'Terminal',
    className: 'pn-terminal',
    width: 560,
    anchor,
    onClose,
    render: (body, close) => {
      body.innerHTML = `<div class="tm"><div class="tm__log" role="log" aria-live="polite" aria-relevant="additions" aria-label="Terminal output" tabindex="-1"></div><form class="tm__form" autocomplete="off"><label class="tm__prompt" for="tm-input">${PROMPT}</label><input id="tm-input" class="tm__input" type="text" enterkeyhint="send" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Terminal command. Type help for the list." /></form></div>`;
      const log = body.querySelector<HTMLElement>('.tm__log')!;
      const form = body.querySelector<HTMLFormElement>('.tm__form')!;
      const input = body.querySelector<HTMLInputElement>('.tm__input')!;

      const scroll = () => (log.scrollTop = log.scrollHeight);
      const line = (text: string, cls = ''): HTMLElement => {
        const d = document.createElement('div');
        d.className = `tm__line${cls ? ' ' + cls : ''}`;
        d.textContent = text;
        log.append(d);
        scroll();
        return d;
      };
      const html = (markup: string, cls = ''): HTMLElement => {
        const d = document.createElement('div');
        d.className = `tm__line${cls ? ' ' + cls : ''}`;
        d.innerHTML = markup;
        log.append(d);
        scroll();
        return d;
      };
      const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
      const link = (label: string, href: string) => `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
      const art = (text: string, label: string) => {
        const pre = document.createElement('pre');
        pre.className = 'tm__art';
        pre.setAttribute('role', 'img');
        pre.setAttribute('aria-label', label);
        pre.textContent = text;
        log.append(pre);
        scroll();
        return pre;
      };
      const open = (url: string, what: string) => {
        line(`opening ${what}…`, 'tm__dim');
        window.open(url, '_blank', 'noopener,noreferrer');
      };
      const go = (target: NavTarget, what: string) => {
        line(`opening ${what}…`, 'tm__dim');
        later(async () => {
          close();
          await ctx.camera.reset({ duration: 0.35 });
          bus.emit('nav:go', target);
        }, reducedMotion() ? 200 : 650);
      };
      const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
      const kittenName = () => {
        const n = content.room.kitten?.name;
        return n && n.toUpperCase() !== 'TODO' ? n : 'the kitten';
      };
      const ofType = (type: string) => content.items.filter((i) => i.type === type && !i.placeholder);
      const aboutItem = content.items.find((i) => i.type === 'me' && i.layout === 'about');
      const aboutId = aboutItem?.id;
      /** A site.json info row's value as plain text ("Studying", "Looking for", …). */
      const infoText = (label: string) => (content.site.info.find((r) => r.label === label)?.value ?? '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
      const into = (aboutItem?.interests ?? []).join(', ');

      const need = (cmd: string, arg: string | undefined, allowed: readonly string[]): string | null => {
        if (arg && allowed.includes(arg)) return arg;
        line(`usage: ${COMMANDS[cmd].help}`, 'tm__err');
        return null;
      };

      const handlers: Record<string, (arg: string | undefined, rest: string) => void> = {
        help: () => {
          line('Commands:');
          for (const [name, c] of Object.entries(COMMANDS)) if (!HIDDEN.has(name) && !HIDDEN_LINKS.has(name)) line(`  ${name.padEnd(11)} ${c.help.replace('{kitten}', kittenName())}`);
          line("  Up/Down = history · Tab = complete · Esc = close", 'tm__dim');
        },
        about: () => {
          line(`${content.site.name}`, 'tm__strong');
          if (infoText('Studying')) line(`  ${infoText('Studying')}`);
          if (aboutItem?.description) line(`  ${aboutItem.description}`);
          if (into) line(`  into: ${into}`);
          if (infoText('Looking for')) line(`  looking for: ${infoText('Looking for')}`);
          go(aboutId ? { to: 'item', id: aboutId } : { to: 'shelf', type: 'me' }, 'the about page');
        },
        projects: () => {
          for (const p of ofType('project')) {
            line(`  · ${p.title}  (${p.year})`);
            line(`    ${p.summary}`, 'tm__dim');
          }
          go({ to: 'shelf', type: 'project' }, 'the projects shelf');
        },
        experience: () => {
          for (const e of ofType('experience')) {
            const when = e.start ? `${e.start} – ${e.end || 'Present'}` : e.year;
            line(`  · ${e.role ? `${e.role} @ ` : ''}${e.org || e.title}  (${when})`);
            line(`    ${e.summary}`, 'tm__dim');
          }
          go({ to: 'shelf', type: 'experience' }, 'the experience shelf');
        },
        vlogs: () => {
          const v = ofType('vlog');
          if (!v.length) line('  first vlogs coming soon. stay tuned.', 'tm__dim');
          else v.forEach((x) => line(`  · ${x.title}  (${x.year})`));
          go({ to: 'shelf', type: 'vlog' }, 'the vlogs shelf');
        },
        resume: () => open(content.links.resumePdf, 'the resume (PDF)'),
        contact: () => {
          const l = content.links;
          line('email is the best way to reach me. I usually reply within a day or two.', 'tm__dim');
          html(`email      ${link(l.email.replace(/^mailto:/, ''), l.email)}`);
          html(`linkedin   ${link(l.linkedin.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), l.linkedin)}`);
          html(`github     ${link(l.github.replace(/^https?:\/\/(www\.)?/, ''), l.github)}`);
          if (l.instagram) html(`instagram  ${link(l.instagram.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), l.instagram)}`);
          if (l.booking) html(`meeting    ${link('book a time', l.booking)}`);
        },
        github: () => open(content.links.github, 'GitHub'),
        linkedin: () => open(content.links.linkedin, 'LinkedIn'),
        instagram: () => open(content.links.instagram, 'Instagram'),
        book: () => open(content.links.booking, 'the booking page'),
        clear: () => {
          log.textContent = '';
        },
        exit: () => close(),
        weather: (arg) => {
          if (!arg) return line(`weather is ${ctx.state.get().weatherMode}. usage: ${COMMANDS.weather.help}`, 'tm__dim');
          const w = need('weather', arg, WEATHERS);
          if (!w) return;
          ctx.state.set({ weatherMode: w as Weather | 'live' });
          line(`weather → ${w}${w === 'live' ? ' (real weather, Los Angeles)' : ''}`);
        },
        scenery: (arg) => {
          if (!arg) return line(`scenery is ${ctx.state.get().scenery}. usage: ${COMMANDS.scenery.help}`, 'tm__dim');
          const s = need('scenery', arg, SCENERIES);
          if (!s) return;
          ctx.state.set({ scenery: s as Scenery });
          line(`scenery → ${s}`);
        },
        cat: () => {
          art(KITTY, 'ASCII art of a small cat');
          line(`${cap(kittenName())} says mrrp.`);
        },
        pet: () => {
          if (!ctx.run('kitten', 'terminal')) return void line('no kitten here right now.', 'tm__err');
          line(`${cap(kittenName())} is purring. ♥`);
        },
        feed: () => {
          if (content.room.objects.kitten?.on === false) return void line('no kitten here right now.', 'tm__err');
          bus.emit('kitten:feed', {});
          line('kibble in the bowl…', 'tm__dim');
          later(() => line(`${cap(kittenName())} trots over to eat. nom nom.`), reducedMotion() ? 0 : 600);
        },
        lights: (arg) => {
          const a = need('lights', arg, ['on', 'off']);
          if (!a) return;
          ctx.state.set({ mainLight: a === 'on' });
          line(`lights → ${a}`);
        },
        music: (arg) => {
          const a = need('music', arg, ['play', 'pause', 'next']);
          if (!a) return;
          if (a === 'next') {
            ctx.state.set({ track: ctx.state.get().track + 1 });
            line(`music → next track${ctx.state.get().musicPlaying ? '' : ' (press play to hear it)'}`);
          } else {
            ctx.state.set({ musicPlaying: a === 'play' });
            line(`music → ${a === 'play' ? 'playing' : 'paused'}${a === 'play' && !ctx.state.get().sound ? ' (turn the header sound on to hear it)' : ''}`);
          }
        },
        tv: (arg) => {
          const a = need('tv', arg, ['on', 'off']);
          if (!a) return;
          ctx.state.set({ tvOn: a === 'on' });
          line(`tv → ${a}`);
        },
        whoami: () => {
          line('you: a guest in my room. Welcome. Feet off the rug, please.');
          line(`me:  ${content.site.name}, ${content.site.subtitle.replace(' · ', ' @ ')}. President’s High-Tech Scholar, happiest somewhere between a breadboard and a terminal.`, 'tm__dim');
        },
        sudo: () => {
          line('[sudo] password for visitor: ••••••••', 'tm__dim');
          later(() => line('visitor is not in the sudoers file. This incident will be reported to the plant. (Thanks for asking nicely.)', 'tm__err'), reducedMotion() ? 0 : 500);
        },
        soccer: () => {
          art(BALL, 'ASCII art of a soccer ball');
          line('GOOOAL! (the real one is on the floor: give it a kick)');
        },
        chai: () => {
          art(CUP, 'ASCII art of a cup of chai');
          const l = line('brewing...', 'tm__dim');
          later(() => (l.textContent = 'brewing... ☕ chai ready'), reducedMotion() ? 0 : 900);
        },
        led: () => {
          const frames = ['     ,-.\n    ( * )  blink\n     `-\'\n     | |\n    _|_|_', '     ,-.\n    (   )  blink\n     `-\'\n     | |\n    _|_|_'];
          const pre = art(frames[0], 'ASCII art of a blinking LED');
          if (reducedMotion()) return;
          let n = 0;
          const id = window.setInterval(() => {
            n++;
            pre.textContent = frames[n % 2];
            if (n > 11) window.clearInterval(id);
          }, 420);
          timers.push(id);
        },
        neofetch: () => {
          const s = content.site;
          const mins = Math.max(1, Math.round((Date.now() - startedAt) / 60000));
          const rows: [string, string][] = [
            ['OS', 'Paper 1.0 (riso edition)'],
            ['Host', `${s.name}’s room`],
            ['Role', s.subtitle],
            ['Degree', infoText('Studying')],
            ['Location', s.location],
            ['Currently', s.currently],
            ['Into', into],
            ['Seeking', infoText('Looking for')],
            ['Fuel', 'chai'],
            ['Shell', 'rsh 0.1'],
            ['Theme', 'burgundy + ochre on cream'],
            ['Uptime', `${mins} min of you being here`],
          ];
          const wrap = document.createElement('div');
          wrap.className = 'tm__fetch';
          const pre = document.createElement('pre');
          pre.setAttribute('aria-hidden', 'true');
          pre.textContent = FETCH_LOGO;
          const info = document.createElement('div');
          info.className = 'tm__fetch-info';
          const head = document.createElement('div');
          head.className = 'tm__fetch-head';
          head.textContent = 'rahat@room';
          info.append(head);
          for (const [k, v] of rows.filter(([, val]) => !!val)) {
            const r = document.createElement('div');
            const kk = document.createElement('b');
            kk.textContent = `${k}: `;
            r.append(kk, document.createTextNode(v));
            info.append(r);
          }
          const sw = document.createElement('div');
          sw.className = 'tm__swatches';
          sw.setAttribute('aria-hidden', 'true');
          sw.innerHTML = '<i></i><i></i><i></i><i></i>';
          info.append(sw);
          wrap.append(pre, info);
          log.append(wrap);
          scroll();
        },
      };

      const run = (raw: string) => {
        const text = raw.trim();
        html(`<span class="tm__p">${PROMPT}</span> ${esc(text)}`, 'tm__echo');
        if (!text) return;
        if (history[history.length - 1] !== text) history.push(text);
        const [c0, ...rest] = text.split(/\s+/);
        const name = ALIASES[c0.toLowerCase()] ?? c0.toLowerCase();
        const fn = HIDDEN_LINKS.has(name) ? undefined : handlers[name];
        if (!fn) {
          line(`command not found: ${c0}. Type 'help' for the list.`, 'tm__err');
          return;
        }
        fn(rest[0]?.toLowerCase(), rest.join(' '));
      };

      // ---- input: history + tab completion
      let hIdx = history.length;
      let draft = '';
      const common = (xs: string[]) => xs.reduce((a, b) => {
        let i = 0;
        while (i < a.length && i < b.length && a[i] === b[i]) i++;
        return a.slice(0, i);
      });
      const complete = () => {
        const v = input.value;
        const parts = v.split(/\s+/);
        const lead = v.length - v.trimStart().length;
        if (lead) return;
        if (parts.length === 1) {
          const names = Object.keys(COMMANDS).filter((n) => !HIDDEN.has(n) && !HIDDEN_LINKS.has(n) && n.startsWith(parts[0].toLowerCase()));
          if (!names.length) return;
          if (names.length === 1) input.value = names[0] + (COMMANDS[names[0]].args ? ' ' : '');
          else {
            input.value = common(names);
            line(names.join('   '), 'tm__dim');
          }
        } else if (parts.length === 2) {
          const c = ALIASES[parts[0].toLowerCase()] ?? parts[0].toLowerCase();
          const opts = (COMMANDS[c]?.args ?? []).filter((a) => a.startsWith(parts[1].toLowerCase()));
          if (!opts.length) return;
          if (opts.length === 1) input.value = `${parts[0]} ${opts[0]}`;
          else {
            input.value = `${parts[0]} ${common([...opts])}`;
            line(opts.join('   '), 'tm__dim');
          }
        }
      };
      // Tab completes (Shift+Tab and Esc still leave). Registered before the panel's own focus trap, so it wins.
      const tabGuard = (e: KeyboardEvent) => {
        if (e.key !== 'Tab' || e.shiftKey || document.activeElement !== input) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        complete();
      };
      document.addEventListener('keydown', tabGuard, true);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (hIdx === history.length) draft = input.value;
          if (hIdx > 0) input.value = history[--hIdx];
          input.setSelectionRange(input.value.length, input.value.length);
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (hIdx < history.length) hIdx++;
          input.value = hIdx === history.length ? draft : history[hIdx];
        } else if (e.key === 'l' && e.ctrlKey) {
          e.preventDefault();
          handlers.clear(undefined, '');
        }
      });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const v = input.value;
        input.value = '';
        run(v);
        hIdx = history.length;
        draft = '';
      });
      // clicking the log (not selecting text) puts the cursor back in the prompt
      log.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('a') || window.getSelection()?.toString()) return;
        input.focus({ preventScroll: true });
      });

      line(`${content.site.name}'s room · mini terminal`);
      line("Type 'help' for commands. Tab completes, Up/Down is history, Esc closes (Shift+Tab leaves the prompt).", 'tm__dim');
      input.focus({ preventScroll: true });

      return () => {
        document.removeEventListener('keydown', tabGuard, true);
        timers.forEach((t) => window.clearTimeout(t));
      };
    },
  });
}
