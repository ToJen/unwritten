/**
 * Unwritten audio engine — one shared AudioContext, five channels, procedural synthesis.
 *
 * Architecture adapted from sensory-ui (MIT, github.com/shadcn-labs/sensory-ui): a single lazily-created
 * AudioContext, synthesizer functions instead of decoded files, re-trigger de-duplication, and its
 * "instrument" presets (industrial / organic / crisp / minimal) expressed as filter/Q/waveform/decay params.
 * Everything is optional: if Web Audio is missing or fails, every call is a silent no-op.
 */

export type Channel = 'ui' | 'ambience' | 'fx' | 'dialogue' | 'music';

export interface AudioSettings {
  master: boolean;
  dialogue: boolean;
  volume: number; // 0..1 master volume
  channels: Record<Channel, number>;
}

const KEY = 'unwritten:audio';
const DEFAULTS: AudioSettings = {
  master: true,
  dialogue: true,
  volume: 0.8,
  channels: { ui: 0.7, ambience: 0.55, fx: 0.85, dialogue: 1, music: 0.6 },
};

/** Instrument presets ported from sensory-ui's InstrumentConfig values. */
export const INSTRUMENTS = {
  industrial: { filterFreq: 3000, q: 12, osc: 'sawtooth' as OscillatorType, decay: 0.6, gain: 1.0, pitch: 0.7 },
  organic: { filterFreq: 2500, q: 3, osc: 'triangle' as OscillatorType, decay: 1.3, gain: 0.85, pitch: 0.9 },
  crisp: { filterFreq: 5500, q: 4, osc: 'triangle' as OscillatorType, decay: 0.6, gain: 1.0, pitch: 1.1 },
  minimal: { filterFreq: 2000, q: 1, osc: 'sine' as OscillatorType, decay: 0.8, gain: 0.4, pitch: 1.0 },
};

type Listener = (s: AudioSettings) => void;

class AudioEngine {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private limiter!: DynamicsCompressorNode;
  channels = {} as Record<Channel, GainNode>;
  reverbSend!: GainNode;
  private noise: AudioBuffer | null = null;
  private brown: AudioBuffer | null = null;
  private ducked = false;
  private listeners = new Set<Listener>();
  settings: AudioSettings = load();

  get ready() {
    return !!this.ctx && this.ctx.state === 'running';
  }

  /** Must be called from a user gesture (autoplay policy). Safe to call repeatedly. */
  unlock() {
    try {
      if (!this.ctx) this.build();
      if (this.ctx && this.ctx.state !== 'running' && this.settings.master) void this.ctx.resume();
    } catch {
      this.ctx = null;
    }
    return this.ready;
  }

  private build() {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC({ latencyHint: 'interactive' });
    this.ctx = ctx;
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -10;
    this.limiter.knee.value = 6;
    this.limiter.ratio.value = 12;
    this.limiter.attack.value = 0.003;
    this.limiter.release.value = 0.25;
    this.master = ctx.createGain();
    this.master.connect(this.limiter).connect(ctx.destination);
    for (const ch of ['ui', 'ambience', 'fx', 'dialogue', 'music'] as Channel[]) {
      const g = ctx.createGain();
      g.connect(this.master);
      this.channels[ch] = g;
    }
    // Shared algorithmic reverb (noise impulse response), as in sensory-ui's effects chain.
    const conv = ctx.createConvolver();
    conv.buffer = impulse(ctx, 2.4, 2.6);
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.35;
    this.reverbSend.connect(conv).connect(this.channels.fx);
    this.applyGains(0);
    if (!this.settings.master) void ctx.suspend();
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  private onVisibility = () => {
    if (!this.ctx) return;
    if (document.hidden) {
      this.ramp(this.channels.ambience.gain, 0, 0.4);
      window.speechSynthesis?.pause?.();
      setTimeout(() => document.hidden && this.ctx?.suspend(), 450);
    } else if (this.settings.master) {
      void this.ctx.resume();
      this.applyGains(0.8);
      window.speechSynthesis?.resume?.();
    }
  };

  private ramp(p: AudioParam, v: number, t: number) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    p.cancelScheduledValues(now);
    p.setValueAtTime(p.value, now);
    p.linearRampToValueAtTime(v, now + Math.max(0.01, t));
  }

  private applyGains(t = 0.15) {
    if (!this.ctx) return;
    const s = this.settings;
    this.ramp(this.master.gain, s.master ? s.volume : 0, t);
    for (const ch of Object.keys(this.channels) as Channel[]) {
      let v = s.channels[ch];
      if (ch === 'ambience' && this.ducked) v *= 0.35;
      if (ch === 'dialogue' && !s.dialogue) v = 0;
      this.ramp(this.channels[ch].gain, v, t);
    }
  }

  /** Lower ambience while a character speaks. */
  duck(on: boolean) {
    if (this.ducked === on) return;
    this.ducked = on;
    this.applyGains(on ? 0.25 : 1.2);
  }

  update(patch: Partial<AudioSettings>) {
    this.settings = { ...this.settings, ...patch, channels: { ...this.settings.channels, ...(patch.channels ?? {}) } };
    try {
      localStorage.setItem(KEY, JSON.stringify(this.settings));
    } catch {
      /* private mode */
    }
    if (this.settings.master) {
      this.unlock();
      void this.ctx?.resume();
    }
    this.applyGains();
    if (!this.settings.master && this.ctx) setTimeout(() => !this.settings.master && this.ctx?.suspend(), 200);
    this.listeners.forEach((l) => l(this.settings));
  }

  subscribe(l: Listener) {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  }

  /** Cached 2s white-noise and brown-noise buffers shared by every effect. */
  whiteNoise() {
    if (!this.noise && this.ctx) {
      const len = this.ctx.sampleRate * 2;
      const b = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = b;
    }
    return this.noise!;
  }
  brownNoise() {
    if (!this.brown && this.ctx) {
      const len = this.ctx.sampleRate * 4;
      const b = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = b.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
        d[i] = last * 3.5;
      }
      this.brown = b;
    }
    return this.brown!;
  }
}

function impulse(ctx: AudioContext, duration: number, decay: number) {
  const len = Math.floor(ctx.sampleRate * duration);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

function load(): AudioSettings {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    return s ? { ...DEFAULTS, ...s, channels: { ...DEFAULTS.channels, ...(s.channels ?? {}) } } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

export const audio = new AudioEngine();

/** Dev-only trace of audio decisions, for QA (window.__unwrittenAudio). */
export const audioLog: { t: number; kind: string; detail: string }[] = [];
export function trace(kind: string, detail = '') {
  if (!import.meta.env.DEV) return;
  audioLog.push({ t: Math.round(performance.now()), kind, detail });
  if (audioLog.length > 200) audioLog.shift();
}
if (import.meta.env.DEV && typeof window !== 'undefined') (window as any).__unwrittenAudio = { audio, log: audioLog };
