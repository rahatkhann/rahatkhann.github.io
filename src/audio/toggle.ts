/**
 * The global sound toggle (speaker + "Sound"). Mounted in the room header and on the homepage; both
 * follow the same roomState.sound, so flipping one flips the other. Off by default, remembered.
 */
import { roomState } from '../room/state';
import { audio } from './index';
import './toggle.css';

export function mountSoundToggle(host: HTMLElement, opts: { text?: boolean } = {}): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'sound-btn';
  btn.setAttribute('aria-label', 'Sound on/off');
  btn.innerHTML =
    '<svg class="sound-btn__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
    '<path class="sound-btn__body" d="M4 9.5h3.6L12.5 5.5v13L7.6 14.5H4z"/>' +
    '<path class="sound-btn__wave" d="M15.6 9.2a4 4 0 0 1 0 5.6M18.2 6.8a7.4 7.4 0 0 1 0 10.4"/>' +
    '<path class="sound-btn__slash" d="M15.4 9.6l5 4.8M20.4 9.6l-5 4.8"/></svg>' +
    (opts.text === false ? '' : '<span class="sound-btn__text t-label">Sound</span>');
  host.append(btn);
  const sync = () => {
    const on = roomState.get().sound;
    btn.setAttribute('aria-pressed', String(on));
    btn.title = on ? 'Sound on' : 'Sound off';
  };
  btn.addEventListener('click', () => {
    audio.setEnabled(!roomState.get().sound);
    if (roomState.get().sound) audio.click();
  });
  roomState.on('sound', sync);
  sync();
  return btn;
}
