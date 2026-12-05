import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { PublicView } from '../game/types';
import { audio } from './engine';
import { ambienceFor, setAmbience, stopAmbience } from './ambience';
import { play, playMostImportant, tensionStart, tensionStop, type SoundEvent } from './sounds';
import { playLine, speak, stopVoice, type Speaker } from './voice';

export function useAudioSettings() {
  return useSyncExternalStore((cb) => audio.subscribe(cb), () => audio.settings);
}

/** Characters whose pre-generated intro line has played this game. */
const introduced = new Set<string>();
export function resetAudioStory() {
  introduced.clear();
  stopVoice();
  tensionStop();
}

/** First-meeting lines, spoken in the same browser voice the character uses for every later line. */
const INTRO: Record<string, string> = {
  evelyn: 'No one has checked in tonight. I am quite certain.',
  marcus: 'My car died on the coast road. I am just waiting for the road to open.',
  arthur: 'Storms do strange things to an old building.',
};

/**
 * Derives semantic sound events from *validated server state transitions* (version changes), never from re-renders.
 * Timings line up with the CSS: page flip at 0ms, stamps land at ~350ms, speech bubble at ~450ms.
 */
export function useGameAudio(view: PublicView, busy: boolean, focusId: string | null, quote: string | null) {
  const prev = useRef<PublicView | null>(null);
  const timers = useRef<number[]>([]);
  const s = view.state;

  // Turn processing bed.
  useEffect(() => {
    if (busy) tensionStart();
    else tensionStop();
  }, [busy]);

  useEffect(() => {
    const p = prev.current;
    prev.current = view;
    const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));

    if (!p || p.state.sessionId !== s.sessionId) {
      // Fresh mount or new game: set the room, introduce whoever is on panel.
      setAmbience(ambienceFor(s.location));
      return;
    }
    if (s.version === p.state.version) return;

    // A new, validated turn arrived.
    stopVoice();
    timers.current.forEach(clearTimeout);
    timers.current = [];
    play('TURN_COMPLETE');
    if (s.location !== p.state.location) setAmbience(ambienceFor(s.location));

    const events: SoundEvent[] = [];
    const last = s.history.at(-1);
    if (s.discoveredClues.length > p.state.discoveredClues.length) events.push('CLUE_DISCOVERED');
    if (s.inventory.length > p.state.inventory.length) events.push('ITEM_ACQUIRED');
    if (s.revealedFacts.length > p.state.revealedFacts.length) events.push('FACT_REVEALED');
    const deltas = Object.keys(s.trust).map((k) => s.trust[k] - (p.state.trust[k] ?? s.trust[k]));
    if (deltas.some((d) => d < 0)) events.push('TRUST_DECREASED');
    else if (deltas.some((d) => d > 0)) events.push('TRUST_INCREASED');
    if (last && (!last.valid || last.decisionType === 'INVALID_ACTION')) events.push('INVALID_ACTION');
    if (s.status === 'playing' && s.maxTurns - s.turn === 1) events.push('FINAL_TURN');
    later(340, () => playMostImportant(events));

    // Dialogue: the speech-bubble line in the speaker's voice; otherwise a first-meeting intro line.
    if (s.status === 'playing') {
      if (quote && focusId) {
        introduced.add(focusId);
        later(650, () => speak(quote, focusId as Speaker));
      } else if (focusId && INTRO[focusId] && !introduced.has(focusId)) {
        introduced.add(focusId);
        later(900, () => speak(INTRO[focusId], focusId as Speaker));
      }
    }
  }, [s.version, s.sessionId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => {
    timers.current.forEach(clearTimeout);
    stopVoice();
    tensionStop();
  }, []);
}

export function startStoryAudio(isNewGame: boolean) {
  audio.unlock();
  resetAudioStory();
  if (isNewGame) {
    play('GAME_START');
    setTimeout(() => playLine('/assets/audio/voice/opening.mp3', 'narrator'), 1100);
  }
}

export function endingAudio(endingId: string, summary: string) {
  stopVoice();
  tensionStop();
  const ev: SoundEvent = endingId === 'truth_revealed' ? 'ENDING_SUCCESS' : endingId === 'partial_truth' ? 'ENDING_PARTIAL' : 'ENDING_FAILURE';
  play(ev);
  if (endingId === 'last_guest') stopAmbience();
  else setAmbience(endingId === 'truth_revealed' ? 'dawn' : 'archive');
  setTimeout(() => playLine(`/assets/audio/voice/end_${endingId}.mp3`, 'narrator', summary), endingId === 'last_guest' ? 2600 : 1800);
}

export function titleAudio() {
  stopVoice();
  tensionStop();
  setAmbience('title');
}
