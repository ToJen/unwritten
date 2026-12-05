/**
 * Procedural location ambience for the Vesper Hotel. No audio files: rain, room tone, electrical hum, ticking,
 * drips, creaks, footsteps and rare distant thunder are all synthesized, so there is nothing to license.
 * Profiles crossfade over ~2s when the player moves. Silence is part of the design: one-shots are sparse.
 */
import { audio, trace } from './engine';
import { noise, tone } from './sounds';

export type Profile = 'title' | 'lobby' | 'corridor' | 'room_204' | 'archive' | 'service_passage' | 'entrance' | 'dawn' | 'silence';

interface Layer { rain?: number; muffled?: boolean; room?: number; hum?: number; tick?: number; wind?: number; events?: OneShot[] }
type OneShot = { kind: 'thunder' | 'creak' | 'steps' | 'drip' | 'door'; every: [number, number]; level: number };

const PROFILES: Record<Profile, Layer> = {
  title: { rain: 0.9, room: 0.2, events: [{ kind: 'thunder', every: [18, 32], level: 0.5 }] },
  lobby: { rain: 0.55, muffled: true, room: 0.5, events: [{ kind: 'thunder', every: [45, 80], level: 0.35 }, { kind: 'creak', every: [25, 45], level: 0.25 }] },
  corridor: { rain: 0.25, muffled: true, room: 0.4, hum: 0.5, events: [{ kind: 'steps', every: [20, 35], level: 0.35 }, { kind: 'creak', every: [18, 30], level: 0.3 }, { kind: 'door', every: [40, 70], level: 0.25 }] },
  room_204: { rain: 0.8, room: 0.3, tick: 0.35, events: [{ kind: 'thunder', every: [35, 60], level: 0.4 }] },
  archive: { room: 0.8, hum: 0.35, events: [{ kind: 'drip', every: [4, 9], level: 0.3 }, { kind: 'creak', every: [30, 50], level: 0.2 }] },
  service_passage: { rain: 0.15, muffled: true, room: 0.7, hum: 0.6, events: [{ kind: 'drip', every: [3, 7], level: 0.35 }] },
  entrance: { rain: 1, wind: 0.6, room: 0.15, events: [{ kind: 'thunder', every: [25, 45], level: 0.5 }, { kind: 'door', every: [50, 90], level: 0.2 }] },
  dawn: { wind: 0.3, room: 0.15 },
  silence: {},
};

interface Running { gain: GainNode; stop: () => void }
let current: { name: Profile; run: Running } | null = null;

function loop(buf: AudioBuffer, dest: AudioNode, setup: (src: AudioBufferSourceNode) => AudioNode) {
  const c = audio.ctx!;
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  setup(src).connect(dest);
  src.start(0, Math.random() * buf.duration);
  return src;
}

function build(p: Layer): Running {
  const c = audio.ctx!;
  const gain = c.createGain();
  gain.gain.value = 0.0001;
  gain.connect(audio.channels.ambience);
  const sources: AudioScheduledSourceNode[] = [];
  const timers: number[] = [];

  if (p.rain) {
    // Rain: hiss band + low body, slow intensity wobble.
    sources.push(loop(audio.whiteNoise(), gain, (s) => {
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 500;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = p.muffled ? 1400 : 6000;
      const g = c.createGain(); g.gain.value = 0.09 * p.rain!;
      const lfo = c.createOscillator(); lfo.frequency.value = 0.07; const lg = c.createGain(); lg.gain.value = 0.025 * p.rain!;
      lfo.connect(lg).connect(g.gain); lfo.start(); sources.push(lfo);
      return s.connect(hp).connect(lp).connect(g);
    }));
    sources.push(loop(audio.brownNoise(), gain, (s) => {
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = p.muffled ? 300 : 500;
      const g = c.createGain(); g.gain.value = 0.25 * p.rain!;
      return s.connect(lp).connect(g);
    }));
  }
  if (p.room) {
    sources.push(loop(audio.brownNoise(), gain, (s) => {
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160;
      const g = c.createGain(); g.gain.value = 0.22 * p.room!;
      return s.connect(lp).connect(g);
    }));
  }
  if (p.wind) {
    sources.push(loop(audio.whiteNoise(), gain, (s) => {
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.6;
      const lfo = c.createOscillator(); lfo.frequency.value = 0.11; const lg = c.createGain(); lg.gain.value = 220;
      lfo.connect(lg).connect(bp.frequency); lfo.start(); sources.push(lfo);
      const g = c.createGain(); g.gain.value = 0.05 * p.wind!;
      return s.connect(bp).connect(g);
    }));
  }
  if (p.hum) {
    // Mains hum with a faint flicker (unstable power).
    const hg = c.createGain(); hg.gain.value = 0.012 * p.hum; hg.connect(gain);
    for (const [f, a] of [[60, 1], [120, 0.5], [180, 0.25]] as const) {
      const o = c.createOscillator(); o.frequency.value = f; const og = c.createGain(); og.gain.value = a;
      o.connect(og).connect(hg); o.start(); sources.push(o);
    }
    const lfo = c.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 0.37; const lg = c.createGain(); lg.gain.value = 0.004 * p.hum;
    lfo.connect(lg).connect(hg.gain); lfo.start(); sources.push(lfo);
  }
  if (p.tick) {
    const id = window.setInterval(() => audio.ready && tone('ambience', { freq: 3200, type: 'triangle', peak: 0.05 * p.tick!, decay: 0.02, filter: 5000 }), 1000);
    timers.push(id);
  }
  for (const e of p.events ?? []) {
    const schedule = () => {
      const wait = (e.every[0] + Math.random() * (e.every[1] - e.every[0])) * 1000;
      timers.push(window.setTimeout(() => { oneShot(e.kind, e.level); schedule(); }, wait));
    };
    schedule();
  }

  return {
    gain,
    stop: () => {
      timers.forEach((t) => { clearTimeout(t); clearInterval(t); });
      const t = c.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(gain.gain.value, t);
      gain.gain.linearRampToValueAtTime(0.0001, t + 2);
      sources.forEach((s) => { try { s.stop(t + 2.1); } catch { /* already stopped */ } });
      setTimeout(() => gain.disconnect(), 2300);
    },
  };
}

function oneShot(kind: OneShot['kind'], level: number) {
  if (!audio.ready || document.hidden) return;
  try {
    if (kind === 'thunder') {
      noise('ambience', { type: 'lowpass', freq: 260, sweepTo: 60, peak: 0.45 * level, attack: 0.4, decay: 3.2, reverb: 0.5 });
      tone('ambience', { freq: 48, to: 32, peak: 0.25 * level, attack: 0.3, decay: 2.6 });
    } else if (kind === 'creak') {
      tone('ambience', { freq: 180 + Math.random() * 60, to: 140, type: 'sawtooth', peak: 0.05 * level, attack: 0.25, decay: 0.8, filter: 700, q: 8 });
    } else if (kind === 'steps') {
      const n = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) {
        tone('ambience', { freq: 110, to: 70, peak: 0.25 * level * (1 - i * 0.12), decay: 0.09, delay: i * 0.55, filter: 400 });
        noise('ambience', { freq: 700, q: 2, peak: 0.06 * level, decay: 0.05, delay: i * 0.55 });
      }
    } else if (kind === 'drip') {
      tone('ambience', { freq: 1400 + Math.random() * 600, to: 700, peak: 0.08 * level, decay: 0.09, reverb: 0.6 });
    } else if (kind === 'door') {
      tone('ambience', { freq: 140, to: 95, type: 'sawtooth', peak: 0.04 * level, attack: 0.3, decay: 0.7, filter: 500, q: 6 });
      tone('ambience', { freq: 90, to: 50, peak: 0.35 * level, decay: 0.25, delay: 1.0, reverb: 0.4 });
    }
  } catch {
    /* ignore */
  }
}

/** Switch to a location profile, crossfading from whatever is playing. */
export function setAmbience(name: Profile) {
  if (!audio.ready) return;
  if (current?.name === name) return;
  try {
    current?.run.stop();
    trace('ambience', name);
    const run = build(PROFILES[name] ?? {});
    const t = audio.ctx!.currentTime;
    run.gain.gain.setValueAtTime(0.0001, t);
    run.gain.gain.linearRampToValueAtTime(1, t + 2);
    current = { name, run };
  } catch {
    current = null;
  }
}

export function stopAmbience() {
  current?.run.stop();
  current = null;
}

export function ambienceFor(location: string): Profile {
  if (location === 'reception') return 'lobby';
  return (location in PROFILES ? location : 'lobby') as Profile;
}
