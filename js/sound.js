// Every sound in the game is made here from oscillators and filtered noise: no audio files to load.
// Each realm has a short sting of its own that plays when a token lands there, and the dice, cards,
// coins and stamps have theirs. The same patches can be rendered offline, which is how they are tested.
import { STOPS } from './data.js?v=046161ce';

const NOTE = (n) => 440 * 2 ** ((n - 69) / 12); // MIDI note number to hertz

export class Sound {
  constructor(ctx) {
    this.ctx = ctx;
    this.out = ctx.createGain(); this.out.gain.value = 1.5;
    // A gentle limiter so two patches landing together never clip.
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 6; comp.attack.value = 0.004; comp.release.value = 0.2;
    this.out.connect(comp).connect(ctx.destination);
    const len = Math.floor(ctx.sampleRate * 2), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let seed = 22222; for (let i = 0; i < len; i++) { seed = (seed * 16807) % 2147483647; d[i] = seed / 1073741823.5 - 1; }
    this.noiseBuf = buf;
  }
  // One enveloped oscillator. f1 glides the pitch; a is the attack and d the decay, in seconds.
  tone(t, { f, f1, type = 'sine', a = 0.005, d = 0.3, g = 0.1, detune = 0 }) {
    const o = this.ctx.createOscillator(), v = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + a + d); o.detune.value = detune;
    v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    o.connect(v).connect(this.out); o.start(t); o.stop(t + a + d + 0.03);
  }
  // A burst of filtered noise. f1 sweeps the filter.
  noise(t, { f = 1000, f1, q = 1, type = 'bandpass', a = 0.005, d = 0.2, g = 0.1 }) {
    const s = this.ctx.createBufferSource(), fl = this.ctx.createBiquadFilter(), v = this.ctx.createGain();
    s.buffer = this.noiseBuf; s.loop = true; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + a + d);
    v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    s.connect(fl).connect(v).connect(this.out); s.start(t, (t * 7919) % 1.5); s.stop(t + a + d + 0.03);
  }
  // A struck bar: a fundamental with two quieter overtones.
  mallet(t, f, d = 0.4, g = 0.1) { this.tone(t, { f, d, g }); this.tone(t, { f: f * 2, d: d * 0.5, g: g * 0.35 }); this.tone(t, { f: f * 3.01, d: d * 0.25, g: g * 0.12 }); }
  // A bell: overtones that are not whole multiples, which is what makes metal ring.
  bell(t, f, d = 1, g = 0.08) { for (const [m, k] of [[1, 1], [2.76, 0.45], [5.4, 0.22], [8.93, 0.1]]) this.tone(t, { f: f * m, d: d / Math.sqrt(m), g: g * k }); }
  pluck(t, f, d = 0.7, g = 0.09) { this.tone(t, { f, type: 'triangle', a: 0.002, d, g }); this.tone(t, { f: f * 2, a: 0.002, d: d * 0.3, g: g * 0.25 }); }
  play(name, delay = 0) { const fn = PATCH[name]; if (!fn) return false; fn(this, this.ctx.currentTime + 0.02 + delay); return true; }
  // The sting for the stop a token has just reached.
  land(stopId, delay = 0) { return this.play(stingOf(stopId), delay); }
}

export function stingOf(stopId) {
  const s = STOPS[stopId]; if (!s) return null;
  if (s.type === 'hold') return s.realm;
  return { gate: 'gate', works: 'works', exchange: 'bell', start: 'home', mists: 'mists' }[s.type] || null;
}

const PATCH = {
  // ---- the table ----
  turn: (s, t) => { s.mallet(t, NOTE(72), 0.3, 0.07); s.mallet(t + 0.12, NOTE(79), 0.4, 0.07); },
  dice: (s, t) => { for (const [dt, f] of [[0, 2600], [0.06, 3100], [0.13, 2300], [0.19, 3400], [0.27, 2700], [0.36, 2400]]) { s.noise(t + dt, { f, q: 4, d: 0.035, g: 0.16 }); s.tone(t + dt, { f: 190 + (f % 90), f1: 120, d: 0.04, g: 0.07 }); } },
  coin: (s, t) => { s.tone(t, { f: 1568, type: 'triangle', d: 0.12, g: 0.09 }); s.tone(t + 0.07, { f: 2349, type: 'triangle', d: 0.26, g: 0.09 }); s.tone(t + 0.07, { f: 4699, d: 0.1, g: 0.025 }); s.noise(t, { f: 6000, type: 'highpass', d: 0.02, g: 0.04 }); },
  card: (s, t) => { s.noise(t, { f: 900, f1: 3400, q: 1.4, d: 0.17, g: 0.11 }); s.noise(t + 0.16, { f: 3000, type: 'highpass', d: 0.03, g: 0.1 }); },
  toll: (s, t) => { s.mallet(t, NOTE(67), 0.3, 0.09); s.mallet(t + 0.16, NOTE(62), 0.45, 0.09); s.tone(t + 0.16, { f: 110, f1: 70, d: 0.2, g: 0.12 }); },
  claim: (s, t) => { s.tone(t, { f: 150, f1: 55, d: 0.16, g: 0.3 }); s.noise(t, { f: 420, type: 'lowpass', d: 0.07, g: 0.2 }); s.bell(t + 0.13, NOTE(88), 0.6, 0.06); },
  sold: (s, t) => { for (const dt of [0, 0.17]) { s.noise(t + dt, { f: 900, type: 'lowpass', d: 0.05, g: 0.22 }); s.tone(t + dt, { f: 230, f1: 110, d: 0.08, g: 0.2 }); } s.bell(t + 0.36, NOTE(84), 0.7, 0.06); },
  bid: (s, t) => { s.mallet(t, NOTE(81), 0.12, 0.12); },
  build: (s, t) => { for (const dt of [0, 0.13, 0.26]) { s.noise(t + dt, { f: 1900, q: 3, d: 0.03, g: 0.16 }); s.tone(t + dt, { f: 320, f1: 200, d: 0.05, g: 0.1 }); } s.mallet(t + 0.42, NOTE(76), 0.3, 0.07); s.mallet(t + 0.52, NOTE(83), 0.4, 0.07); },
  bad: (s, t) => { s.tone(t, { f: NOTE(55), type: 'triangle', a: 0.02, d: 0.8, g: 0.12 }); s.tone(t, { f: NOTE(58), type: 'triangle', a: 0.02, d: 0.8, g: 0.09 }); s.tone(t + 0.4, { f: NOTE(50), type: 'triangle', a: 0.02, d: 0.9, g: 0.12 }); },
  win: (s, t) => { [72, 76, 79, 84].forEach((n, i) => { s.mallet(t + i * 0.15, NOTE(n), 0.45, 0.09); s.tone(t + i * 0.15, { f: NOTE(n), type: 'triangle', d: 0.4, g: 0.05 }); }); for (const n of [72, 76, 79, 84]) s.tone(t + 0.66, { f: NOTE(n), type: 'triangle', a: 0.02, d: 1.3, g: 0.06 }); },
  // ---- special stops and moments ----
  home: (s, t) => { [76, 79, 83, 88].forEach((n, i) => s.mallet(t + i * 0.09, NOTE(n), 0.35, 0.07)); PATCH.coin(s, t + 0.42); },
  favor: (s, t) => { [79, 83, 86, 91].forEach((n, i) => s.tone(t + i * 0.06, { f: NOTE(n), type: 'triangle', d: 0.35, g: 0.06 })); },
  fate: (s, t) => { s.tone(t, { f: NOTE(57), a: 0.15, d: 1.1, g: 0.09 }); s.tone(t, { f: NOTE(58), a: 0.15, d: 1.1, g: 0.06 }); s.bell(t + 0.3, NOTE(93), 0.8, 0.035); },
  levy: (s, t) => { [91, 88, 84].forEach((n, i) => { s.tone(t + i * 0.11, { f: NOTE(n), type: 'triangle', d: 0.14, g: 0.08 }); s.noise(t + i * 0.11, { f: 6000, type: 'highpass', d: 0.02, g: 0.03 }); }); },
  bell: (s, t) => { s.bell(t, NOTE(81), 1.1, 0.09); s.bell(t + 0.24, NOTE(81), 1.2, 0.08); },
  gate: (s, t) => { s.noise(t, { f: 500, f1: 2600, q: 1.2, a: 0.1, d: 0.5, g: 0.07 }); [81, 88, 93].forEach((n, i) => s.tone(t + 0.1 + i * 0.09, { f: NOTE(n), d: 0.9, g: 0.045 })); },
  works: (s, t) => { s.tone(t, { f: 1500, f1: 110, type: 'sawtooth', d: 0.26, g: 0.05 }); for (const dt of [0.02, 0.09, 0.15, 0.2]) s.noise(t + dt, { f: 4500, type: 'highpass', d: 0.02, g: 0.08 }); s.tone(t + 0.26, { f: 60, d: 0.3, g: 0.14 }); },
  mists: (s, t) => { s.noise(t, { f: 700, f1: 220, type: 'lowpass', a: 0.4, d: 1.1, g: 0.17 }); s.tone(t + 0.1, { f: NOTE(63), f1: NOTE(62), a: 0.3, d: 1.1, g: 0.04 }); },
  twistdown: (s, t) => { s.noise(t, { f: 2200, f1: 350, q: 1.3, a: 0.08, d: 0.65, g: 0.15 }); s.tone(t, { f: 880, f1: 220, a: 0.05, d: 0.7, g: 0.08 }); },
  twistup: (s, t) => { s.noise(t, { f: 350, f1: 2400, q: 1.3, a: 0.08, d: 0.65, g: 0.16 }); s.tone(t, { f: 220, f1: 880, a: 0.05, d: 0.7, g: 0.08 }); },
  // ---- the eight realms ----
  // The Reedmere: two breathy reed-pipe notes and a drop of water.
  fen: (s, t) => { for (const [dt, n, d] of [[0, 67, 0.4], [0.28, 71, 0.6]]) { s.tone(t + dt, { f: NOTE(n), type: 'triangle', a: 0.07, d, g: 0.09 }); s.noise(t + dt, { f: NOTE(n) * 2, q: 9, a: 0.06, d, g: 0.05 }); } s.tone(t + 0.82, { f: 520, f1: 250, d: 0.09, g: 0.08 }); },
  // Sylvaine: a harp rising through a major chord.
  wood: (s, t) => { [60, 64, 67, 72, 76].forEach((n, i) => s.pluck(t + i * 0.085, NOTE(n), 0.8, 0.085)); },
  // The Mirror Sands: glass chimes, high and slightly out of tune with each other.
  glass: (s, t) => { [91, 96, 100, 103].forEach((n, i) => { s.tone(t + i * 0.07, { f: NOTE(n), d: 1.1, g: 0.045 }); s.tone(t + i * 0.07, { f: NOTE(n), detune: 14, d: 0.9, g: 0.03 }); }); },
  // Galehead: a gust of wind with a thin whistle in it.
  sky: (s, t) => { s.noise(t, { f: 500, f1: 1700, q: 1.1, a: 0.3, d: 0.5, g: 0.19 }); s.noise(t + 0.6, { f: 1500, f1: 600, q: 1.1, a: 0.05, d: 0.6, g: 0.13 }); s.tone(t + 0.1, { f: 1180, f1: 1560, a: 0.3, d: 0.6, g: 0.035 }); },
  // The Emberdeeps: two strikes on an anvil.
  forge: (s, t) => { for (const [dt, g] of [[0, 1], [0.21, 0.75]]) { for (const [f, k] of [[520, 1], [1240, 0.7], [1890, 0.5], [2710, 0.35], [3520, 0.2]]) s.tone(t + dt, { f, d: 0.34, g: 0.06 * k * g }); s.noise(t + dt, { f: 5000, type: 'highpass', d: 0.02, g: 0.12 * g }); s.tone(t + dt, { f: 115, f1: 70, d: 0.14, g: 0.18 * g }); } },
  // The Undertide: a swell of surf and three rising bubbles.
  tide: (s, t) => { s.noise(t, { f: 950, f1: 500, type: 'lowpass', a: 0.35, d: 0.9, g: 0.12 }); for (const [dt, f] of [[0.22, 320], [0.4, 430], [0.53, 540]]) s.tone(t + dt, { f, f1: f * 1.9, d: 0.075, g: 0.1 }); },
  // Xinghai Undercity: a synthesiser chord with two bright blips after it.
  neon: (s, t) => { for (const n of [57, 61, 64]) s.tone(t, { f: NOTE(n), type: 'sawtooth', a: 0.01, d: 0.5, g: 0.035 }); s.tone(t, { f: NOTE(45), type: 'triangle', d: 0.5, g: 0.09 }); s.tone(t + 0.3, { f: NOTE(81), type: 'square', d: 0.06, g: 0.03 }); s.tone(t + 0.4, { f: NOTE(88), type: 'square', d: 0.09, g: 0.03 }); },
  // The Nadir: one deep bell.
  nadir: (s, t) => { s.tone(t, { f: NOTE(43), a: 0.01, d: 1.9, g: 0.2 }); s.tone(t, { f: NOTE(55), d: 1.5, g: 0.09 }); s.tone(t, { f: NOTE(58), d: 1.2, g: 0.05 }); s.tone(t, { f: NOTE(43) * 5.4, d: 0.6, g: 0.02 }); s.noise(t, { f: 300, type: 'lowpass', d: 0.05, g: 0.1 }); },
};
export const SOUND_NAMES = Object.keys(PATCH);
