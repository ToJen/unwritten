import { useEffect, useRef } from 'react';
import { useGame } from './hooks/useGame';
import { TitleScreen } from './screens/TitleScreen';
import { GameScreen } from './screens/GameScreen';
import { EndingScreen } from './screens/EndingScreen';
import { audio } from './audio/engine';
import { endingAudio, startStoryAudio, titleAudio } from './audio/useGameAudio';
import { ambienceFor, setAmbience, stopAmbience } from './audio/ambience';
import { stopVoice } from './audio/voice';

export default function App() {
  const game = useGame();
  const phaseRef = useRef(game.phase);
  phaseRef.current = game.phase;

  // Audio starts only after an explicit user gesture (browser autoplay policy).
  useEffect(() => {
    const unlock = () => {
      if (audio.unlock() && phaseRef.current === 'title') titleAudio();
    };
    const onKey = (e: KeyboardEvent) => {
      unlock();
      const t = e.target as HTMLElement;
      if (e.key.toLowerCase() === 'm' && t.tagName !== 'INPUT' && t.tagName !== 'TEXTAREA') {
        if (audio.settings.master) stopVoice();
        audio.update({ master: !audio.settings.master });
      }
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // Re-establish the right ambience when sound is switched back on; silence it when muted.
  const viewRef = useRef(game.view);
  viewRef.current = game.view;
  useEffect(() => {
    let wasOn = audio.settings.master;
    return audio.subscribe((st) => {
      if (st.master === wasOn) return;
      wasOn = st.master;
      if (!st.master) return stopAmbience();
      setTimeout(() => {
        const v = viewRef.current;
        if (phaseRef.current === 'title') setAmbience('title');
        else if (phaseRef.current === 'playing' && v) setAmbience(ambienceFor(v.state.location));
        else if (phaseRef.current === 'ending' && v?.state.ending?.id !== 'last_guest') setAmbience(v?.state.ending?.id === 'truth_revealed' ? 'dawn' : 'archive');
      }, 60);
    });
  }, []);

  // Phase transitions drive the big cues (never re-renders).
  const sessionId = game.view?.state.sessionId;
  useEffect(() => {
    try {
      if (game.phase === 'title') titleAudio();
      else if (game.phase === 'playing' && game.view) startStoryAudio(game.view.state.turn === 0 && game.view.state.history.length === 0);
      else if (game.phase === 'ending' && game.view?.state.ending) endingAudio(game.view.state.ending.id, game.view.state.ending.summary);
    } catch {
      /* audio is optional */
    }
  }, [game.phase, sessionId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (game.phase === 'playing' && game.view) return <GameScreen game={game} />;
  if (game.phase === 'ending' && game.view?.state.ending) return <EndingScreen game={game} />;
  return <TitleScreen game={game} />;
}
