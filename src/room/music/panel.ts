/**
 * The record-sleeve player panel (lazy-loaded when the turntable is first opened).
 * Local tracks or the built-in loop: play/pause, previous/next, title, volume, progress.
 * Or, when content/room.json sets music.embed, a Spotify / YouTube embed loaded only on request.
 */
import { audio } from '../../audio';
import { currentTrack, initMusic, progress, seek, tracks, trackIndex } from '../../audio/music';
import type { RoomCtx } from '../ctx';

const ICON = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5.5h3.6v13H7zM13.4 5.5H17v13h-3.6z" fill="currentColor"/></svg>',
  prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5.5h2.4v13H6zM19 5.5v13L9.6 12z" fill="currentColor"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.6 5.5H18v13h-2.4zM5 5.5v13l9.4-6.5z" fill="currentColor"/></svg>',
};

/** Spotify / YouTube link → embeddable iframe URL (null if not recognised). */
export function embedUrl(raw: string): { src: string; height: number; provider: string } | null {
  try {
    const u = new URL(raw);
    const h = u.hostname.replace(/^www\./, '');
    if (h === 'open.spotify.com') {
      const path = u.pathname.replace(/^\/embed/, '').replace(/^\/intl-[a-z]+/, '');
      return { src: `https://open.spotify.com/embed${path}`, height: 352, provider: 'Spotify' };
    }
    if (h === 'youtube.com' || h === 'm.youtube.com' || h === 'music.youtube.com' || h === 'youtu.be') {
      const list = u.searchParams.get('list');
      const v = h === 'youtu.be' ? u.pathname.slice(1) : u.searchParams.get('v');
      const base = 'https://www.youtube-nocookie.com/embed';
      const src = v ? `${base}/${v}${list ? `?list=${list}` : ''}` : list ? `${base}/videoseries?list=${list}` : null;
      return src ? { src, height: 220, provider: 'YouTube' } : null;
    }
  } catch {
    /* fall through */
  }
  return null;
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function openPlayer(ctx: RoomCtx, anchor?: Element): void {
  const { roomState } = { roomState: ctx.state };
  initMusic();
  ctx.panel({
    id: 'music',
    title: 'Record player',
    className: 'pn-music',
    anchor,
    width: 340,
    render(body) {
      const emb = ctx.content.room.music.embed ? embedUrl(ctx.content.room.music.embed) : null;
      if (emb) return renderEmbed(body, emb);
      body.innerHTML = `
        <div class="mp">
          <div class="mp__sleeve" aria-hidden="true"><span class="mp__disc"><span class="mp__label"></span></span></div>
          <p class="mp__now t-label">Now playing</p>
          <p class="mp__title" data-t></p>
          <p class="mp__artist" data-a></p>
          <div class="mp__bar" role="progressbar" aria-label="Track progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span class="mp__fill"></span></div>
          <p class="mp__time" data-time></p>
          <div class="mp__ctl">
            <button type="button" class="mp__btn" data-prev aria-label="Previous track">${ICON.prev}</button>
            <button type="button" class="mp__btn mp__btn--main" data-play aria-label="Play">${ICON.play}</button>
            <button type="button" class="mp__btn" data-next aria-label="Next track">${ICON.next}</button>
          </div>
          <label class="mp__vol"><span class="t-label">Volume</span><input type="range" min="0" max="100" step="1" aria-label="Volume" data-vol></label>
          <p class="mp__note t-label" data-note hidden>Sound is off. Playing turns it on.</p>
        </div>`;
      const q = <T extends HTMLElement>(s: string) => body.querySelector<T>(s)!;
      const title = q('[data-t]'), artist = q('[data-a]'), time = q('[data-time]'), fill = q('.mp__fill');
      const bar = q('.mp__bar'), play = q<HTMLButtonElement>('[data-play]'), vol = q<HTMLInputElement>('[data-vol]');
      const multi = tracks().length > 1;
      q<HTMLButtonElement>('[data-prev]').hidden = !multi;
      q<HTMLButtonElement>('[data-next]').hidden = !multi;

      const sync = () => {
        const t = currentTrack();
        const on = roomState.get().musicPlaying;
        title.textContent = t.title;
        artist.textContent = t.artist ?? '';
        artist.hidden = !t.artist;
        play.innerHTML = on ? ICON.pause : ICON.play;
        play.setAttribute('aria-label', on ? 'Pause' : 'Play');
        body.querySelector('.mp')!.classList.toggle('is-playing', on);
        q('.mp__bar').classList.toggle('is-loop', t.src === null);
        tick();
      };
      const tick = () => {
        const p = progress();
        const on = roomState.get().musicPlaying;
        let frac = 0;
        if (p.dur) {
          frac = p.pos / p.dur;
          time.textContent = `${mmss(p.pos)} / ${mmss(p.dur)}`;
        } else if (p.cycle && on) {
          frac = p.pos / p.cycle;
          time.textContent = `${mmss(p.pos)} · loops`;
        } else time.textContent = on ? '' : 'Paused';
        fill.style.transform = `scaleX(${frac.toFixed(4)})`;
        bar.setAttribute('aria-valuenow', String(Math.round(frac * 100)));
        q('[data-note]').hidden = roomState.get().sound;
      };
      play.addEventListener('click', () => {
        if (!roomState.get().sound) audio.setEnabled(true);
        roomState.set({ musicPlaying: !roomState.get().musicPlaying });
      });
      q('[data-prev]').addEventListener('click', () => roomState.set({ track: trackIndex() - 1 }));
      q('[data-next]').addEventListener('click', () => roomState.set({ track: trackIndex() + 1 }));
      vol.value = String(Math.round(roomState.get().volume * 100));
      vol.addEventListener('input', () => roomState.set({ volume: Number(vol.value) / 100 }));
      bar.addEventListener('click', (e) => {
        const r = bar.getBoundingClientRect();
        seek((e.clientX - r.left) / r.width);
      });
      const offs = [roomState.on('musicPlaying', sync), roomState.on('track', sync), roomState.on('sound', tick), roomState.on('volume', (s) => (vol.value = String(Math.round(s.volume * 100))))];
      const iv = window.setInterval(tick, 250);
      sync();
      return () => {
        window.clearInterval(iv);
        offs.forEach((f) => f());
      };
    },
  });
}

function renderEmbed(body: HTMLElement, emb: { src: string; height: number; provider: string }) {
  body.innerHTML = `
    <div class="mp mp--embed">
      <div class="mp__sleeve" aria-hidden="true"><span class="mp__disc"><span class="mp__label"></span></span></div>
      <p class="mp__now t-label">${emb.provider} playlist</p>
      <p class="mp__artist">Loads from ${emb.provider}. Nothing is requested until you press the button.</p>
      <button type="button" class="mp__load t-label" data-load>Load player</button>
      <div class="mp__embed" data-slot></div>
    </div>`;
  const slot = body.querySelector<HTMLElement>('[data-slot]')!;
  const btn = body.querySelector<HTMLButtonElement>('[data-load]')!;
  btn.addEventListener('click', () => {
    const f = document.createElement('iframe');
    f.src = emb.src;
    f.height = String(emb.height);
    f.title = `${emb.provider} playlist`;
    f.loading = 'lazy';
    f.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    slot.append(f);
    btn.hidden = true;
  });
}
