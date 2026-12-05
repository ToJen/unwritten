/** Semantic sound events → procedural synthesizers. Tuned for a physical, inked, analogue world: paper, metal, wood, low impacts. */
import { audio, INSTRUMENTS, trace, type Channel } from './engine';

export type SoundEvent =
  | 'GAME_START' | 'ACTION_SELECT' | 'ACTION_SUBMIT' | 'TURN_COMPLETE'
  | 'CASEBOOK_OPEN' | 'CASEBOOK_CLOSE' | 'CASEBOOK_TAB_CHANGE'
  | 'CLUE_DISCOVERED' | 'ITEM_ACQUIRED' | 'FACT_REVEALED' | 'TRUST_INCREASED' | 'TRUST_DECREASED'
  | 'INVALID_ACTION' | 'FINAL_TURN' | 'ENDING_SUCCESS' | 'ENDING_PARTIAL' | 'ENDING_FAILURE';

/** Higher wins when several gameplay events land on the same turn. */
export const PRIORITY: Partial<Record<SoundEvent, number>> = {
  CLUE_DISCOVERED: 90, ITEM_ACQUIRED: 80, INVALID_ACTION: 75, FACT_REVEALED: 70,
  TRUST_DECREASED: 60, TRUST_INCREASED: 55, FINAL_TURN: 50,
};

type Ctx = AudioContext;
const at = (c: Ctx, d = 0) => c.currentTime + d;

function env(_c: Ctx, g: GainNode, t: number, peak: number, attack: number, decay: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function out(ch: Channel, reverb = 0) {
  const c = audio.ctx!;
  const g = c.createGain();
  g.connect(audio.channels[ch]);
  if (reverb > 0) {
    const s = c.createGain();
    s.gain.value = reverb;
    g.connect(s).connect(audio.reverbSend);
  }
  return g;
}

/** Filtered noise burst — paper, shutters, rain drops, knocks. */
export function noise(ch: Channel, o: { type?: BiquadFilterType; freq: number; q?: number; peak: number; attack?: number; decay: number; delay?: number; sweepTo?: number; reverb?: number }) {
  const c = audio.ctx!;
  const t = at(c, o.delay);
  const src = c.createBufferSource();
  src.buffer = audio.whiteNoise();
  src.loop = true;
  src.playbackRate.value = 0.9 + Math.random() * 0.2;
  const f = c.createBiquadFilter();
  f.type = o.type ?? 'bandpass';
  f.frequency.setValueAtTime(o.freq, t);
  if (o.sweepTo) f.frequency.exponentialRampToValueAtTime(o.sweepTo, t + (o.attack ?? 0.005) + o.decay);
  f.Q.value = o.q ?? 1;
  const g = c.createGain();
  env(c, g, t, o.peak, o.attack ?? 0.004, o.decay);
  src.connect(f).connect(g).connect(out(ch, o.reverb));
  src.start(t, Math.random() * 1.5);
  src.stop(t + (o.attack ?? 0.004) + o.decay + 0.05);
}

/** Oscillator tone with optional pitch glide — impacts, tonal cues, chords. */
export function tone(ch: Channel, o: { freq: number; to?: number; type?: OscillatorType; peak: number; attack?: number; decay: number; delay?: number; filter?: number; q?: number; reverb?: number }) {
  const c = audio.ctx!;
  const t = at(c, o.delay);
  const osc = c.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.freq, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.attack ?? 0.005) + o.decay);
  const g = c.createGain();
  env(c, g, t, o.peak, o.attack ?? 0.005, o.decay);
  let node: AudioNode = osc;
  if (o.filter) {
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = o.filter;
    f.Q.value = o.q ?? 0.7;
    node = node.connect(f);
  }
  node.connect(g).connect(out(ch, o.reverb));
  osc.start(t);
  osc.stop(t + (o.attack ?? 0.005) + o.decay + 0.05);
}

const thump = (ch: Channel, delay = 0, peak = 0.6, f = 120, to = 55) => tone(ch, { freq: f, to, peak, decay: 0.22, delay });
const tick = (ch: Channel, delay = 0, peak = 0.25, f = 2400) => {
  const i = INSTRUMENTS.crisp;
  tone(ch, { freq: f * i.pitch, type: i.osc, peak: peak * i.gain, decay: 0.03, delay, filter: i.filterFreq, q: i.q });
  noise(ch, { type: 'highpass', freq: 3000, peak: peak * 0.6, decay: 0.012, delay });
};
const metal = (ch: Channel, delay = 0, base = 1240, peak = 0.12) => {
  const i = INSTRUMENTS.industrial;
  for (const r of [1, 1.51, 2.12, 2.93]) tone(ch, { freq: base * r * i.pitch, type: 'sine', peak: peak / r, decay: 0.9 * i.decay + 0.3 / r, delay, reverb: 0.2 });
};

const SYNTHS: Record<SoundEvent, () => void> = {
  GAME_START: () => {
    tone('fx', { freq: 95, to: 38, peak: 0.9, decay: 1.6, reverb: 0.5 });
    noise('fx', { type: 'lowpass', freq: 900, sweepTo: 120, peak: 0.35, attack: 0.02, decay: 1.4, reverb: 0.4 });
    const i = INSTRUMENTS.industrial;
    tone('fx', { freq: 220 * i.pitch, type: i.osc, peak: 0.12, decay: 2.2, filter: 900, q: 6, delay: 0.05, reverb: 0.6 });
  },
  ACTION_SELECT: () => {
    tick('ui', 0, 0.3, 1900);
    thump('ui', 0.012, 0.18, 260, 140);
  },
  ACTION_SUBMIT: () => {
    tick('ui', 0, 0.22, 1500);
    thump('ui', 0.02, 0.35, 150, 70);
  },
  TURN_COMPLETE: () => {
    // Page flip: rising swish then a soft settle.
    noise('fx', { freq: 900, sweepTo: 4200, q: 0.8, peak: 0.28, attack: 0.05, decay: 0.22 });
    noise('fx', { type: 'lowpass', freq: 1400, peak: 0.16, decay: 0.12, delay: 0.24 });
  },
  CASEBOOK_OPEN: () => {
    thump('ui', 0, 0.3, 110, 60);
    [0.03, 0.11, 0.2].forEach((d, i) => noise('ui', { freq: 1800 + i * 500, q: 1.2, peak: 0.18, attack: 0.01, decay: 0.07, delay: d }));
  },
  CASEBOOK_CLOSE: () => {
    noise('ui', { freq: 1600, q: 1, peak: 0.14, decay: 0.06 });
    thump('ui', 0.06, 0.45, 130, 55);
  },
  CASEBOOK_TAB_CHANGE: () => tick('ui', 0, 0.16, 2600),
  CLUE_DISCOVERED: () => {
    // Camera shutter (two-part click) then a restrained low impact in sync with the EVIDENCE stamp.
    noise('fx', { type: 'highpass', freq: 2500, peak: 0.4, decay: 0.018 });
    noise('fx', { freq: 1200, q: 2, peak: 0.3, decay: 0.03, delay: 0.045 });
    tone('fx', { freq: 80, to: 42, peak: 0.75, decay: 0.7, delay: 0.09, reverb: 0.45 });
    noise('fx', { type: 'lowpass', freq: 600, peak: 0.3, decay: 0.35, delay: 0.09, reverb: 0.3 });
  },
  ITEM_ACQUIRED: () => {
    tick('fx', 0, 0.15, 3200);
    metal('fx', 0.02, 1240, 0.14);
    metal('fx', 0.11, 1610, 0.08);
  },
  FACT_REVEALED: () => {
    const i = INSTRUMENTS.organic;
    tone('fx', { freq: 110 * i.pitch, type: 'sawtooth', peak: 0.12, attack: 0.08, decay: 1.4, filter: 700, reverb: 0.6 });
    tone('fx', { freq: 165 * i.pitch, type: 'sawtooth', peak: 0.08, attack: 0.12, decay: 1.3, filter: 900, reverb: 0.6 });
  },
  TRUST_INCREASED: () => {
    const i = INSTRUMENTS.organic;
    [329.6, 440].forEach((f, k) => tone('ui', { freq: f * i.pitch, type: i.osc, peak: 0.16, decay: 0.35 * i.decay, delay: k * 0.09, filter: i.filterFreq }));
  },
  TRUST_DECREASED: () => {
    const i = INSTRUMENTS.organic;
    [220, 164.8].forEach((f, k) => tone('ui', { freq: f * i.pitch, type: i.osc, peak: 0.17, decay: 0.4 * i.decay, delay: k * 0.1, filter: 1400 }));
  },
  INVALID_ACTION: () => {
    // Muted double knock on wood.
    [0, 0.13].forEach((d) => {
      tone('fx', { freq: 190, to: 120, peak: 0.4, decay: 0.08, delay: d, filter: 600 });
      noise('fx', { freq: 500, q: 3, peak: 0.18, decay: 0.05, delay: d });
    });
  },
  FINAL_TURN: () => {
    [0, 0.85].forEach((d) => {
      tone('fx', { freq: 62, to: 45, peak: 0.6, decay: 0.16, delay: d });
      tone('fx', { freq: 58, to: 42, peak: 0.42, decay: 0.2, delay: d + 0.22 });
    });
  },
  ENDING_SUCCESS: () => {
    tone('music', { freq: 70, to: 40, peak: 0.6, decay: 1.4, reverb: 0.5 });
    [110, 164.8, 220, 277.2, 329.6].forEach((f, k) => tone('music', { freq: f, type: 'triangle', peak: 0.09, attack: 0.25 + k * 0.05, decay: 3.4, filter: 2200, delay: 0.15, reverb: 0.7 }));
  },
  ENDING_PARTIAL: () => {
    tone('music', { freq: 65, to: 45, peak: 0.45, decay: 1.2, reverb: 0.5 });
    [110, 146.8, 164.8, 246.9].forEach((f, k) => tone('music', { freq: f, type: 'triangle', peak: 0.08, attack: 0.4 + k * 0.08, decay: 3.8, filter: 1500, delay: 0.2, reverb: 0.75 }));
  },
  ENDING_FAILURE: () => {
    tone('music', { freq: 55, to: 28, peak: 0.95, decay: 2.2, reverb: 0.6 });
    noise('music', { type: 'lowpass', freq: 400, sweepTo: 60, peak: 0.4, decay: 1.6, reverb: 0.5 });
  },
};

const lastPlayed = new Map<SoundEvent, number>();

/** Play one semantic event. De-duplicated (same event within 120ms is dropped). Never throws. */
export function play(e: SoundEvent) {
  try {
    if (!audio.settings.master || !audio.ready) return;
    const now = performance.now();
    if (now - (lastPlayed.get(e) ?? 0) < 120) return;
    lastPlayed.set(e, now);
    trace('sfx', e);
    SYNTHS[e]();
  } catch {
    /* audio must never break the game */
  }
}

/** Of several simultaneous gameplay events, play only the most important. */
export function playMostImportant(events: SoundEvent[]) {
  const best = [...events].sort((a, b) => (PRIORITY[b] ?? 0) - (PRIORITY[a] ?? 0))[0];
  if (best) play(best);
}

/** Low tension bed while the game master thinks: fades in slowly, never loops audibly. */
let tension: { stop: () => void } | null = null;
export function tensionStart() {
  try {
    if (tension || !audio.settings.master || !audio.ready) return;
    trace('tension', 'start');
    const c = audio.ctx!;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, c.currentTime);
    g.gain.linearRampToValueAtTime(0.11, c.currentTime + 2.2);
    g.connect(audio.channels.fx);
    const oscs = [55, 55.6, 82.4].map((f) => {
      const o = c.createOscillator();
      o.frequency.value = f;
      const og = c.createGain();
      og.gain.value = f > 60 ? 0.25 : 0.5;
      o.connect(og).connect(g);
      o.start();
      return o;
    });
    const n = c.createBufferSource();
    n.buffer = audio.brownNoise();
    n.loop = true;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 220;
    const ng = c.createGain();
    ng.gain.value = 0.5;
    n.connect(lp).connect(ng).connect(g);
    n.start();
    tension = {
      stop: () => {
        const t = c.currentTime;
        g.gain.cancelScheduledValues(t);
        g.gain.setValueAtTime(g.gain.value, t);
        g.gain.linearRampToValueAtTime(0.0001, t + 0.5);
        [...oscs, n].forEach((s) => s.stop(t + 0.55));
      },
    };
  } catch {
    tension = null;
  }
}
export function tensionStop() {
  tension?.stop();
  tension = null;
}
