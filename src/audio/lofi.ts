/**
 * The built-in loop: an original ambient lo-fi bed generated with the Web Audio API.
 * Soft chord pads with a little tape wobble, a warm bass, sparse echoing keys, a barely-there kick and
 * brush, and gentle vinyl crackle. Nothing is sampled; every note is synthesised here.
 *
 *   const l = startLofi(ctx, destination);  l.position(); l.stop();
 */

const BPM = 70;
const STEP = 60 / BPM / 2; // an eighth note
const STEPS_PER_CHORD = 8; // one chord = 4 beats
// bass (midi) + upper voicing (midi)
const CHORDS: { bass: number; notes: number[] }[] = [
  { bass: 36, notes: [52, 55, 59, 62] }, // Cmaj9
  { bass: 33, notes: [52, 55, 59, 60] }, // Am9
  { bass: 41, notes: [52, 57, 60, 64] }, // Fmaj9
  { bass: 43, notes: [53, 57, 59, 64] }, // G13
  { bass: 40, notes: [50, 55, 59, 62] }, // Em9
  { bass: 33, notes: [52, 55, 60, 64] }, // Am7
  { bass: 38, notes: [53, 57, 60, 64] }, // Dm9
  { bass: 43, notes: [50, 53, 57, 60] }, // G9sus
];
const PENTA = [0, 2, 4, 7, 9]; // major pentatonic over C, for the keys
export const LOFI_CYCLE = CHORDS.length * STEPS_PER_CHORD * STEP; // seconds

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export interface Lofi {
  /** Seconds into the loop (0 .. LOFI_CYCLE). */
  position(): number;
  stop(): void;
}

export function startLofi(c: AudioContext, dest: AudioNode): Lofi {
  const out = c.createGain();
  out.gain.value = 0;
  out.gain.setTargetAtTime(1, c.currentTime, 0.4);
  // warm, slightly dull tone for everything
  const tone = c.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 4200;
  tone.Q.value = 0.4;
  out.connect(tone).connect(dest);

  // tape wobble: one slow LFO bends the pitch of every pad voice by a few cents
  const lfo = c.createOscillator();
  lfo.frequency.value = 0.35;
  const lfoAmt = c.createGain();
  lfoAmt.gain.value = 7;
  lfo.connect(lfoAmt);
  lfo.start();

  // echo for the keys
  const echo = c.createDelay(1);
  echo.delayTime.value = STEP * 3;
  const fb = c.createGain();
  fb.gain.value = 0.38;
  const echoTone = c.createBiquadFilter();
  echoTone.type = 'lowpass';
  echoTone.frequency.value = 1800;
  echo.connect(echoTone).connect(fb).connect(echo);
  echoTone.connect(out);

  // ---- vinyl: a looped noise buffer of hiss + sparse pops ----
  const len = Math.floor(c.sampleRate * 5);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.05;
  for (let i = 0; i < 38; i++) {
    const at = Math.floor(Math.random() * (len - 400));
    const amp = 0.25 + Math.random() * 0.6;
    const w = 6 + Math.floor(Math.random() * 40);
    for (let j = 0; j < w; j++) d[at + j] += (Math.random() * 2 - 1) * amp * Math.pow(1 - j / w, 3);
  }
  const crackle = c.createBufferSource();
  crackle.buffer = buf;
  crackle.loop = true;
  const hp = c.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 1400;
  const crackleGain = c.createGain();
  crackleGain.gain.value = 0.2;
  crackle.connect(hp).connect(crackleGain).connect(out);
  crackle.start();

  // ---- voices ----
  const env = (g: GainNode, t: number, peak: number, attack: number, hold: number, release: number) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.setValueAtTime(peak, t + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
  };
  const osc = (type: OscillatorType, f: number, t: number, end: number, wobble: boolean) => {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.value = f;
    if (wobble) lfoAmt.connect(o.detune);
    o.start(t);
    o.stop(end);
    return o;
  };
  const pad = (notes: number[], t: number, dur: number) => {
    const padLp = c.createBiquadFilter();
    padLp.type = 'lowpass';
    padLp.frequency.value = 1100;
    padLp.connect(out);
    for (const m of notes) {
      for (const [type, det] of [['sine', -5], ['triangle', 6]] as const) {
        const g = c.createGain();
        env(g, t, type === 'sine' ? 0.04 : 0.018, 0.9, dur - 1.3, 1.4);
        const o = osc(type, hz(m), t, t + dur + 1.6, true);
        o.detune.value = det;
        o.connect(g).connect(padLp);
      }
    }
  };
  const bass = (m: number, t: number, len: number, peak: number) => {
    const g = c.createGain();
    env(g, t, peak, 0.04, len * 0.5, len * 0.6);
    osc('sine', hz(m), t, t + len * 1.3 + 0.1, false).connect(g).connect(out);
  };
  const key = (m: number, t: number) => {
    const g = c.createGain();
    env(g, t, 0.05, 0.006, 0.02, 0.9);
    const o = osc('triangle', hz(m), t, t + 1.1, false);
    o.connect(g);
    g.connect(out);
    const send = c.createGain();
    send.gain.value = 0.55;
    g.connect(send).connect(echo);
  };
  const kick = (t: number) => {
    const g = c.createGain();
    env(g, t, 0.16, 0.004, 0.02, 0.22);
    const o = osc('sine', 120, t, t + 0.3, false);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    o.connect(g).connect(out);
  };
  const noiseHit = (t: number, freq: number, peak: number, release: number) => {
    const s = c.createBufferSource();
    s.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = 0.8;
    const g = c.createGain();
    env(g, t, peak, 0.003, 0.004, release);
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random() * 3, release + 0.05);
  };

  // ---- scheduler: looks ~1.5 s ahead every 300 ms ----
  const t0 = c.currentTime + 0.15;
  let step = 0;
  let timer = 0;
  const schedule = () => {
    while (t0 + step * STEP < c.currentTime + 1.5) {
      const t = t0 + step * STEP;
      const ci = Math.floor(step / STEPS_PER_CHORD) % CHORDS.length;
      const pos = step % STEPS_PER_CHORD;
      const ch = CHORDS[ci];
      if (pos === 0) {
        pad(ch.notes, t, STEPS_PER_CHORD * STEP);
        bass(ch.bass, t, STEP * 3, 0.13);
        kick(t);
      }
      if (pos === 4) {
        bass(ch.bass + 12, t, STEP * 2, 0.045);
        kick(t);
      }
      if (pos === 3 && ci % 2 === 1) kick(t + STEP * 0.5);
      if (pos === 2 || pos === 6) noiseHit(t, 5200, 0.05, 0.07); // brush
      if (pos === 4) noiseHit(t, 1900, 0.04, 0.13); // soft snare-ish
      // sparse keys: a pentatonic note up the chord, never on every step
      if ((pos === 1 || pos === 3 || pos === 5 || pos === 7) && Math.random() < 0.34) {
        const base = 72 + PENTA[Math.floor(Math.random() * PENTA.length)];
        key(base, t + (Math.random() - 0.5) * 0.03);
      }
      step++;
    }
  };
  schedule();
  timer = window.setInterval(schedule, 300);

  return {
    position() {
      const x = (c.currentTime - t0) % LOFI_CYCLE;
      return x < 0 ? 0 : x;
    },
    stop() {
      window.clearInterval(timer);
      out.gain.cancelScheduledValues(c.currentTime);
      out.gain.setTargetAtTime(0, c.currentTime, 0.08);
      window.setTimeout(() => {
        try {
          crackle.stop();
          lfo.stop();
        } catch {
          /* already stopped */
        }
        out.disconnect();
        echo.disconnect();
      }, 700);
    },
  };
}
