import { useCallback, useEffect, useRef, useState } from 'react';
import type { PlayerAction } from '../game/schemas';
import type { PublicView, TurnDebug } from '../game/types';
import { api, type Health } from '../providers/client';

const KEY = 'unwritten:session';
const PREF = 'unwritten:prefs';

export type Phase = 'title' | 'playing' | 'ending';

/** Only the session id and the last public view are cached locally; the hidden truth never leaves the server. */
function loadSaved(): { id: string; view: PublicView } | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) || 'null');
  } catch {
    return null;
  }
}

export function useGame() {
  const [saved, setSaved] = useState(loadSaved);
  const [view, setView] = useState<PublicView | null>(null);
  const [phase, setPhase] = useState<Phase>('title');
  const [busy, setBusy] = useState(false);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [debugLog, setDebugLog] = useState<TurnDebug[]>([]);
  const [health, setHealth] = useState<Health | null>(null);
  const [prefs, setPrefs] = useState<{ provider: string; simulateFailure: boolean }>(() => {
    try {
      return { provider: 'auto', simulateFailure: false, ...JSON.parse(localStorage.getItem(PREF) || '{}') };
    } catch {
      return { provider: 'auto', simulateFailure: false };
    }
  });
  const inFlight = useRef(false);

  useEffect(() => {
    api.health().then(setHealth).catch(() => setHealth(null));
  }, []);
  useEffect(() => localStorage.setItem(PREF, JSON.stringify(prefs)), [prefs]);

  const persist = (v: PublicView) => {
    const s = { id: v.state.sessionId, view: v };
    localStorage.setItem(KEY, JSON.stringify(s));
    setSaved(s);
  };

  const begin = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const { view } = await api.create();
      setView(view);
      persist(view);
      setDebugLog([]);
      setPhase('playing');
    } catch (e: any) {
      setError(`Could not reach the game server. ${e?.message ?? ''}`);
    } finally {
      setBusy(false);
    }
  }, []);

  const resume = useCallback(async () => {
    if (!saved) return;
    setBusy(true);
    setError(null);
    try {
      const { view } = await api.get(saved.id);
      setView(view);
      persist(view);
      setPhase(view.state.status === 'ended' ? 'ending' : 'playing');
    } catch (e: any) {
      if (e?.status === 404) {
        localStorage.removeItem(KEY);
        setSaved(null);
        setError('That story was lost when the server reset. Begin a new one.');
      } else setError(`Could not reach the game server. ${e?.message ?? ''}`);
    } finally {
      setBusy(false);
    }
  }, [saved]);

  const act = useCallback(
    async (action: PlayerAction) => {
      if (!view || inFlight.current || view.state.status !== 'playing') return;
      inFlight.current = true;
      setBusy(true);
      setPendingAction(action.text);
      setError(null);
      try {
        const { view: next, debug } = await api.turn(view.state.sessionId, action, view.state.version, prefs.provider, prefs.simulateFailure);
        setView(next);
        persist(next);
        setDebugLog((d) => [...d, debug]);
      } catch (e: any) {
        if (e?.view) {
          setView(e.view);
          persist(e.view);
        }
        setError(e?.name === 'AbortError' ? 'The game master took too long. Try again.' : e?.message || 'Something went wrong.');
      } finally {
        inFlight.current = false;
        setBusy(false);
        setPendingAction(null);
      }
    },
    [view, prefs],
  );

  const toTitle = useCallback(() => {
    setPhase('title');
    setSaved(loadSaved());
  }, []);
  const showEnding = useCallback(() => setPhase('ending'), []);

  return { saved, view, phase, busy, pendingAction, error, setError, debugLog, health, prefs, setPrefs, begin, resume, act, toTitle, showEnding };
}

export type Game = ReturnType<typeof useGame>;
