/**
 * Character voices. Providers, in order: pre-generated local files (Kokoro, made offline) → browser
 * SpeechSynthesis with local voices → silence. Only one line plays at a time; any new line, scene change,
 * restart or toggle-off cancels the previous one. Nothing here ever blocks rendering.
 */
import { audio, trace } from './engine';

export type Speaker = 'narrator' | 'evelyn' | 'marcus' | 'arthur' | 'nora';

/** Voice casting: preferred local voices by name (first match wins), then rate/pitch to shape character. */
const CAST: Record<Speaker, { prefer: string[]; rate: number; pitch: number }> = {
  narrator: { prefer: ['Daniel', 'Reed (English (United Kingdom))', 'Reed (English (UK))', 'Rocko (English (United Kingdom))', 'Google UK English Male'], rate: 0.9, pitch: 0.85 },
  evelyn: { prefer: ['Moira', 'Karen', 'Flo (English (United Kingdom))', 'Flo (English (UK))', 'Samantha', 'Google UK English Female'], rate: 0.92, pitch: 0.95 },
  marcus: { prefer: ['Eddy (English (United States))', 'Eddy (English (US))', 'Reed (English (United States))', 'Fred', 'Google US English'], rate: 1.16, pitch: 1.05 },
  arthur: { prefer: ['Grandpa (English (United Kingdom))', 'Grandpa (English (UK))', 'Ralph', 'Rocko (English (United States))'], rate: 0.82, pitch: 0.8 },
  nora: { prefer: ['Shelley (English (United States))', 'Shelley (English (US))', 'Tessa', 'Samantha'], rate: 1.02, pitch: 1.1 },
};

let voices: SpeechSynthesisVoice[] = [];
const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
function refreshVoices() {
  voices = (synth?.getVoices() ?? []).filter((v) => v.lang.toLowerCase().startsWith('en'));
}
if (synth) {
  refreshVoices();
  synth.addEventListener?.('voiceschanged', refreshVoices);
}

const chosen = new Map<Speaker, SpeechSynthesisVoice | null>();
export function voiceFor(who: Speaker): SpeechSynthesisVoice | null {
  if (chosen.has(who)) return chosen.get(who)!;
  if (!voices.length) refreshVoices();
  const local = voices.filter((v) => v.localService);
  const pool = local.length ? local : voices;
  const cast = CAST[who];
  let v = cast.prefer.map((n) => pool.find((x) => x.name === n)).find(Boolean) ?? null;
  if (!v) {
    // Deterministic fallback so each character keeps a distinct voice.
    const idx = (['narrator', 'evelyn', 'marcus', 'arthur', 'nora'] as Speaker[]).indexOf(who);
    v = pool[idx % Math.max(pool.length, 1)] ?? null;
  }
  if (pool.length) chosen.set(who, v);
  return v;
}

export function voiceInventory() {
  refreshVoices();
  return voices.map((v) => ({ name: v.name, lang: v.lang, local: v.localService }));
}

let fileSrc: AudioBufferSourceNode | null = null;
const fileCache = new Map<string, Promise<AudioBuffer>>();
let lastLine: { text?: string; file?: string; who: Speaker } | null = null;
let token = 0;

export function stopVoice() {
  token++;
  trace('voice', 'cancel');
  try {
    synth?.cancel();
  } catch {
    /* ignore */
  }
  try {
    fileSrc?.stop();
  } catch {
    /* ignore */
  }
  fileSrc = null;
  audio.duck(false);
}

function canSpeak() {
  return audio.settings.master && audio.settings.dialogue;
}

/** Speak a line with a character's voice using browser SpeechSynthesis. */
export function speak(text: string, who: Speaker) {
  lastLine = { text, who };
  if (!canSpeak() || !synth) return;
  stopVoice();
  const my = ++token;
  try {
    const u = new SpeechSynthesisUtterance(text);
    const cast = CAST[who];
    const v = voiceFor(who);
    if (v) u.voice = v;
    u.rate = cast.rate;
    u.pitch = cast.pitch;
    u.volume = Math.min(1, audio.settings.volume * audio.settings.channels.dialogue);
    u.onstart = () => my === token && audio.duck(true);
    u.onend = u.onerror = () => my === token && audio.duck(false);
    trace('speak', `${who} [${v?.name ?? 'default'}] ${text}`);
    synth.speak(u);
  } catch {
    audio.duck(false);
  }
}

/** Play a pre-generated local voice file (Kokoro), falling back to SpeechSynthesis text if it fails. */
export function playLine(file: string, who: Speaker, fallbackText?: string) {
  lastLine = { file, text: fallbackText, who };
  if (!canSpeak() || !audio.ready) return;
  stopVoice();
  const my = token;
  const c = audio.ctx!;
  if (!fileCache.has(file)) {
    fileCache.set(file, fetch(file).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.arrayBuffer();
    }).then((b) => c.decodeAudioData(b)));
  }
  fileCache.get(file)!.then((buf) => {
    if (my !== token || !canSpeak()) return;
    const src = c.createBufferSource();
    src.buffer = buf;
    src.connect(audio.channels.dialogue);
    src.onended = () => my === token && audio.duck(false);
    audio.duck(true);
    trace('voice-file', `${who} ${file}`);
    src.start();
    fileSrc = src;
  }).catch(() => {
    fileCache.delete(file);
    if (my === token && fallbackText) speak(fallbackText, who);
  });
}

export function replayLast() {
  if (!lastLine) return;
  if (lastLine.file) playLine(lastLine.file, lastLine.who, lastLine.text);
  else if (lastLine.text) speak(lastLine.text, lastLine.who);
}

export function hasLastLine() {
  return !!lastLine;
}
