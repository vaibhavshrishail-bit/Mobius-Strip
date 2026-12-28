// Every sound in the game is made here from oscillators and filtered noise: no audio files to load.
// Each realm has a short sting of its own that plays when a token lands there, and the dice, cards,
// coins and stamps have theirs. The same patches can be rendered offline, which is how they are tested.
import { STOPS } from './data.js?v=fe77e36f';

const NOTE = (n) => 440 * 2 ** ((n - 69) / 12); // MIDI note number to hertz

// The shape of a note's fade, from 1 down to 0 over its (longer) length: quick at first, then a tail that rings on.
const RING = 1.5, TAIL = (() => { const n = 32, c = []; for (let i = 0; i < n; i++) { const x = i / (n - 1); c.push(Math.exp(-3.2 * x) * (1 - x * x * x * x)); } c[n - 1] = 0; return c; })();
export class Sound {
  constructor(ctx) {
    this.ctx = ctx;
    this.out = ctx.createGain(); this.out.gain.value = 1.5;
    // A gentle limiter so two patches landing together never clip.
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 6; comp.attack.value = 0.004; comp.release.value = 0.2;
    this.out.connect(comp).connect(ctx.destination);
    // A soundbar, an HDMI link or a Bluetooth speaker goes to sleep when the output is perfectly silent, and then loses the
    // first instant of the next sound while it wakes: the start of every effect is clipped. A tone far too low and too quiet
    // to hear keeps the output awake for as long as the game is open.
    try { const hum = ctx.createOscillator(), low = ctx.createGain(); hum.frequency.value = 24; low.gain.value = 0.0012; hum.connect(low).connect(ctx.destination); hum.start(); } catch (e) { /* not needed to play */ }
    const len = Math.floor(ctx.sampleRate * 2), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let seed = 22222; for (let i = 0; i < len; i++) { seed = (seed * 16807) % 2147483647; d[i] = seed / 1073741823.5 - 1; }
    this.noiseBuf = buf;
  }
  // One enveloped oscillator. f1 glides the pitch; a is the attack and d the decay, in seconds.
  tone(t, { f, f1, type = 'sine', a = 0.005, d = 0.3, g = 0.1, detune = 0 }) {
    const o = this.ctx.createOscillator(), v = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + a + d); o.detune.value = detune;
    v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(g, t + a);
    // The fade. A note used to fall straight to silence (a straight line in decibels) by the end of its length, so most
    // of it was too quiet to hear and every sound seemed cut short. Now it keeps more of its level through the middle
    // and runs half as long again: where it was 30 dB down at the old half-way point, it is about 9.
    let end = t + a + d * RING;
    try { const c = new Float32Array(TAIL.length); for (let i = 0; i < c.length; i++) c[i] = g * TAIL[i]; v.gain.setValueCurveAtTime(c, t + a, d * RING); }
    catch (e) { end = t + a + d; v.gain.exponentialRampToValueAtTime(0.0001, end); } // a browser without curves keeps the old fade
    o.connect(v).connect(this.out); o.start(t); o.stop(end + 0.03);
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
  // A house's own few notes, played when its turn begins.
  jingle(id, delay = 0) { const fn = JINGLE[id] || PATCH.turn; fn(this, this.ctx.currentTime + 0.02 + delay); return !!JINGLE[id]; }
  // The sting for the stop a token has just reached.
  land(stopId, delay = 0) { return this.play(stingOf(stopId), delay); }
}

// Low-key background music for the big screen, made here from a few oscillators: no recording, nothing to download.
// It is deliberately slight. Four soft chords turn over every eight seconds, a low note sits under each, and now and
// then a quiet plucked note from the same five-note scale falls on top, so nothing in it can clash with itself.
// It sits well under the dice and the jingles, and dips further while a jingle plays.
const midiHz = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI note number to Hz
const MUSIC_CHORDS = [ // root (bass), then the pad
  [36, [55, 60, 64, 71]],  // C major 7
  [45, [57, 60, 64, 67]],  // A minor 7
  [41, [57, 60, 65, 69]],  // F major 7
  [43, [55, 62, 67, 71]],  // G
  [45, [55, 60, 64, 69]],  // A minor
  [41, [53, 60, 65, 69]],  // F
  [36, [55, 60, 64, 67]],  // C
  [43, [55, 59, 62, 67]],  // G
];
const MUSIC_NOTES = [72, 74, 76, 79, 81, 84]; // C D E G A C, an octave up
export class Music {
  constructor(ctx) {
    this.ctx = ctx; this.on = false; this.level = 0.55; this.step = 0; this.nextChord = 0; this.nextNote = 0; this.seed = 4242;
    this.bus = ctx.createGain(); this.bus.gain.value = 0.0001;
    const soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 1700; soft.Q.value = 0.4;
    // A little echo gives the plucked notes somewhere to go.
    const echo = ctx.createDelay(1); echo.delayTime.value = 0.42; const back = ctx.createGain(); back.gain.value = 0.28;
    this.bus.connect(soft); soft.connect(ctx.destination); soft.connect(echo); echo.connect(back); back.connect(soft);
  }
  rand() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  voice(t, f, { type = 'sine', a = 2.5, hold = 4, r = 3.5, g = 0.02, detune = 0 }) {
    const o = this.ctx.createOscillator(), v = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
    v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.setValueAtTime(g, t + a + hold); v.gain.linearRampToValueAtTime(0.0001, t + a + hold + r);
    o.connect(v); v.connect(this.bus); o.start(t); o.stop(t + a + hold + r + 0.05);
  }
  chord(t) {
    const [root, pad] = MUSIC_CHORDS[this.step % MUSIC_CHORDS.length]; this.step++;
    // The low note sits an octave up from where it began and no louder than the pad: on a soundbar the deeper, louder one
    // boomed, and the level swung from chord to chord.
    this.voice(t, midiHz(root + 12), { type: 'triangle', g: 0.02, a: 2, hold: 4.5, r: 3.5 });
    pad.forEach((n, i) => { this.voice(t + i * 0.12, midiHz(n), { type: i % 2 ? 'triangle' : 'sine', g: 0.017, detune: i % 2 ? 4 : -4 }); });
  }
  pluck(t) {
    const n = MUSIC_NOTES[Math.floor(this.rand() * MUSIC_NOTES.length)];
    this.voice(t, midiHz(n), { type: 'triangle', a: 0.01, hold: 0.05, r: 1.6, g: 0.02 });
  }
  // Called twice a second: writes the next second and a half of music onto the audio clock.
  tick() {
    const c = this.ctx; if (!this.on || c.state !== 'running') return;
    const now = c.currentTime; if (this.nextChord < now) this.nextChord = now + 0.1; if (this.nextNote < now) this.nextNote = now + 3;
    while (this.nextChord < now + 1.5) { this.chord(this.nextChord); this.nextChord += 8; }
    while (this.nextNote < now + 1.5) { if (this.rand() < 0.6) this.pluck(this.nextNote); this.nextNote += 2 + Math.floor(this.rand() * 3); }
  }
  fade(to, secs) { const g = this.bus.gain, t = this.ctx.currentTime; try { g.cancelScheduledValues(t); g.setValueAtTime(Math.max(0.0001, g.value), t); g.linearRampToValueAtTime(Math.max(0.0001, to), t + secs); } catch (e) { g.value = to; } }
  start() { if (this.on) return; this.on = true; this.fade(this.level, 3); clearInterval(this.timer); this.timer = setInterval(() => this.tick(), 500); if (this.timer && this.timer.unref) this.timer.unref(); this.tick(); }
  stop() { if (!this.on) return; this.on = false; clearInterval(this.timer); this.fade(0, 1.2); }
  // Step back a little while a jingle plays. It used to drop to a third for two and a half seconds on every turn, which on
  // a soundbar sounded like the music cutting out and coming back; now it leans back by a quarter and returns sooner.
  duck(secs = 1.4) { if (!this.on) return; this.fade(this.level * 0.75, 0.4); clearTimeout(this.duckT); this.duckT = setTimeout(() => { if (this.on) this.fade(this.level, 0.9); }, secs * 1000); }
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
// ---- small sounds for the moments on the big screen ----
Object.assign(PATCH, {
  // A token tapping down on the next stop, and the dice coming to rest. Both are kept soft: they play often.
  hop: (s, t) => { s.tone(t, { f: 520, f1: 300, type: 'triangle', d: 0.05, g: 0.085 }); s.noise(t, { f: 1800, q: 2, d: 0.02, g: 0.05 }); },
  settle: (s, t) => { s.tone(t, { f: 210, f1: 120, d: 0.09, g: 0.1 }); s.noise(t, { f: 2400, q: 3, d: 0.03, g: 0.1 }); s.tone(t + 0.07, { f: 180, f1: 110, d: 0.07, g: 0.06 }); },
  rattle: (s, t) => { for (const [dt, f] of [[0, 2900], [0.05, 2300], [0.11, 3300]]) { s.noise(t + dt, { f, q: 5, d: 0.03, g: 0.09 }); s.tone(t + dt, { f: 170 + (f % 70), f1: 120, d: 0.03, g: 0.04 }); } },
  gavel: (s, t) => { s.tone(t, { f: 210, f1: 90, d: 0.09, g: 0.26 }); s.noise(t, { f: 1400, type: 'lowpass', d: 0.04, g: 0.2 }); },
  goal: (s, t) => { [76, 81, 84, 88].forEach((n, i) => s.bell(t + i * 0.1, NOTE(n), 0.6, 0.045)); s.mallet(t + 0.44, NOTE(93), 0.5, 0.06); PATCH.coin(s, t + 0.62); },
  omen: (s, t) => { s.bell(t, NOTE(67), 1.1, 0.06); s.bell(t + 0.2, NOTE(74), 0.9, 0.05); s.tone(t + 0.4, { f: NOTE(79), type: 'triangle', d: 0.5, g: 0.04 }); },
  crown: (s, t) => { [84, 88, 91, 96].forEach((n, i) => s.bell(t + i * 0.07, NOTE(n), 0.5, 0.04)); },
  pop: (s, t) => { s.tone(t, { f: 300, f1: 900, d: 0.09, g: 0.12 }); s.noise(t + 0.02, { f: 2600, q: 2, d: 0.03, g: 0.07 }); },
  rain: (s, t) => { for (let i = 0; i < 7; i++) { const dt = i * 0.075, f = [1568, 1976, 2349, 1760, 2637, 2093, 3136][i]; s.tone(t + dt, { f, type: 'triangle', d: 0.14, g: 0.06 }); s.noise(t + dt, { f: 6500, type: 'highpass', d: 0.015, g: 0.025 }); } },
  round: (s, t) => { s.noise(t, { f: 600, f1: 2400, q: 1.1, a: 0.08, d: 0.3, g: 0.08 }); s.mallet(t + 0.16, NOTE(67), 0.3, 0.07); s.mallet(t + 0.3, NOTE(74), 0.45, 0.07); },
  flip: (s, t) => { s.noise(t, { f: 1200, f1: 4200, q: 1.3, d: 0.12, g: 0.12 }); s.tone(t + 0.1, { f: NOTE(86), type: 'triangle', d: 0.16, g: 0.05 }); },
  finale: (s, t) => { for (const n of [48, 55]) s.tone(t, { f: NOTE(n), type: 'triangle', a: 0.3, d: 1.6, g: 0.07 }); s.bell(t + 0.5, NOTE(79), 1.2, 0.04); },
});

// ---- the 24 house jingles ----
// Each is a handful of notes, under a second and a bit, with its own instrument and its own shape, so that
// no two sound alike even from the next room. The names are in data.js (JINGLES).
const seq = (s, t, voice, notes, g = 0.08) => notes.forEach(([n, dt, d = 0.35]) => voice(s, t + dt, NOTE(n), d, g));
const V = {
  mallet: (s, t, f, d, g) => s.mallet(t, f, d, g),
  bell: (s, t, f, d, g) => s.bell(t, f, d * 1.6, g * 0.8),
  pluck: (s, t, f, d, g) => s.pluck(t, f, d * 1.4, g),
  horn: (s, t, f, d, g) => { s.tone(t, { f, type: 'sawtooth', a: 0.02, d, g: g * 0.42 }); s.tone(t, { f, type: 'triangle', a: 0.02, d, g: g * 0.8 }); },
  flute: (s, t, f, d, g) => { s.tone(t, { f, type: 'triangle', a: 0.04, d, g }); s.noise(t, { f: f * 2, q: 8, a: 0.04, d: d * 0.6, g: g * 0.3 }); },
  pipe: (s, t, f, d, g) => s.tone(t, { f, type: 'square', a: 0.01, d, g: g * 0.36 }),
};
const JINGLE = {
  fanfare: (s, t) => seq(s, t, V.horn, [[67, 0, 0.14], [72, 0.13, 0.14], [76, 0.26, 0.14], [79, 0.39, 0.6]]),
  lullaby: (s, t) => seq(s, t, V.bell, [[76, 0, 0.5], [72, 0.24, 0.5], [69, 0.48, 0.5], [72, 0.74, 0.8]], 0.07),
  march: (s, t) => { seq(s, t, V.mallet, [[60, 0, 0.16], [60, 0.16, 0.16], [67, 0.32, 0.2], [64, 0.54, 0.45]], 0.1); for (const dt of [0, 0.16, 0.32, 0.54]) s.noise(t + dt, { f: 3200, type: 'highpass', d: 0.03, g: 0.05 }); },
  skylark: (s, t) => seq(s, t, V.flute, [[84, 0, 0.1], [88, 0.09, 0.1], [86, 0.18, 0.1], [91, 0.28, 0.4]], 0.07),
  musicbox: (s, t) => seq(s, t, V.bell, [[88, 0, 0.3], [84, 0.11, 0.3], [91, 0.22, 0.3], [88, 0.33, 0.3], [96, 0.46, 0.6]], 0.05),
  bugle: (s, t) => seq(s, t, V.horn, [[67, 0, 0.16], [72, 0.16, 0.1], [72, 0.27, 0.1], [76, 0.4, 0.6]]),
  riddle: (s, t) => seq(s, t, V.pipe, [[64, 0, 0.14], [66, 0.17, 0.14], [63, 0.34, 0.14], [67, 0.55, 0.4]], 0.09),
  waltz: (s, t) => { s.pluck(t, NOTE(48), 0.6, 0.11); for (const dt of [0.22, 0.44]) { s.pluck(t + dt, NOTE(64), 0.4, 0.06); s.pluck(t + dt, NOTE(67), 0.4, 0.06); s.pluck(t + dt, NOTE(72), 0.4, 0.06); } },
  hop: (s, t) => { s.mallet(t, NOTE(72), 0.14, 0.1); s.tone(t + 0.13, { f: NOTE(72), f1: NOTE(84), d: 0.1, g: 0.07 }); s.mallet(t + 0.22, NOTE(84), 0.45, 0.1); },
  cascade: (s, t) => seq(s, t, V.bell, [[96, 0, 0.3], [91, 0.07, 0.3], [88, 0.14, 0.3], [84, 0.21, 0.3], [79, 0.28, 0.7]], 0.05),
  climb: (s, t) => seq(s, t, V.mallet, [[60, 0, 0.2], [64, 0.08, 0.2], [67, 0.16, 0.2], [72, 0.24, 0.2], [76, 0.32, 0.5]], 0.09),
  echo: (s, t) => [0.09, 0.055, 0.032, 0.018].forEach((g, i) => s.tone(t + i * 0.17, { f: NOTE(79), type: 'triangle', d: 0.16, g })),
  cuckoo: (s, t) => { for (const dt of [0, 0.5]) { s.tone(t + dt, { f: NOTE(79), type: 'triangle', a: 0.02, d: 0.16, g: 0.09 }); s.tone(t + dt + 0.2, { f: NOTE(75), type: 'triangle', a: 0.02, d: 0.24, g: 0.09 }); } },
  knock: (s, t) => { for (const dt of [0, 0.17]) { s.tone(t + dt, { f: 170, f1: 80, d: 0.07, g: 0.24 }); s.noise(t + dt, { f: 900, type: 'lowpass', d: 0.03, g: 0.14 }); } s.bell(t + 0.42, NOTE(88), 0.6, 0.05); },
  whistle: (s, t) => { s.tone(t, { f: 880, f1: 1480, a: 0.04, d: 0.3, g: 0.07 }); s.tone(t + 0.36, { f: 1480, f1: 1320, a: 0.02, d: 0.3, g: 0.06 }); },
  swoop: (s, t) => { s.tone(t, { f: 1300, f1: 280, a: 0.03, d: 0.42, g: 0.08 }); s.mallet(t + 0.46, NOTE(60), 0.4, 0.1); },
  clockwork: (s, t) => { for (const dt of [0, 0.1, 0.2, 0.3]) { s.noise(t + dt, { f: 5200, type: 'highpass', d: 0.02, g: 0.09 }); s.tone(t + dt, { f: 1900, d: 0.02, g: 0.03 }); } s.bell(t + 0.43, NOTE(93), 0.7, 0.05); },
  shanty: (s, t) => seq(s, t, V.pluck, [[62, 0, 0.2], [65, 0.12, 0.2], [69, 0.24, 0.2], [65, 0.36, 0.2], [62, 0.5, 0.5]], 0.09),
  gong: (s, t) => { s.bell(t, NOTE(45), 1.5, 0.14); s.tone(t, { f: NOTE(33), a: 0.01, d: 1.2, g: 0.12 }); s.noise(t, { f: 500, type: 'lowpass', d: 0.08, g: 0.1 }); },
  sparkle: (s, t) => [[100, 0], [103, 0.05], [98, 0.1], [105, 0.15], [108, 0.21]].forEach(([n, dt]) => { s.tone(t + dt, { f: NOTE(n), d: 0.4, g: 0.04 }); s.tone(t + dt, { f: NOTE(n), detune: 16, d: 0.3, g: 0.025 }); }),
  stomp: (s, t) => { for (const dt of [0, 0.19]) { s.tone(t + dt, { f: NOTE(43), type: 'sawtooth', a: 0.005, d: 0.12, g: 0.07 }); s.tone(t + dt, { f: 90, f1: 55, d: 0.1, g: 0.2 }); } s.mallet(t + 0.4, NOTE(67), 0.4, 0.1); },
  yodel: (s, t) => { s.tone(t, { f: NOTE(67), type: 'triangle', a: 0.02, d: 0.14, g: 0.09 }); s.tone(t + 0.13, { f: NOTE(67), f1: NOTE(76), type: 'triangle', d: 0.12, g: 0.09 }); s.tone(t + 0.27, { f: NOTE(72), type: 'triangle', d: 0.13, g: 0.09 }); s.tone(t + 0.4, { f: NOTE(72), f1: NOTE(79), type: 'triangle', d: 0.4, g: 0.09 }); },
  drumroll: (s, t) => { [0, 0.11, 0.2, 0.28, 0.35, 0.41, 0.46, 0.5].forEach((dt, i) => s.noise(t + dt, { f: 1800 + i * 90, q: 2, d: 0.035, g: 0.1 + i * 0.008 })); s.tone(t + 0.56, { f: 130, f1: 65, d: 0.22, g: 0.24 }); s.noise(t + 0.56, { f: 5000, type: 'highpass', d: 0.25, g: 0.06 }); },
  doorbell: (s, t) => { s.bell(t, NOTE(76), 0.9, 0.08); s.bell(t + 0.32, NOTE(72), 1.1, 0.08); },
};
export const JINGLE_IDS = Object.keys(JINGLE);
export const SOUND_NAMES = Object.keys(PATCH);
