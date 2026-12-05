import { X } from 'lucide-react';
import type { Game } from '../hooks/useGame';

/** Developer-facing inspector: shows which provider decided, latency, validation, and the raw structured decision. */
export function Inspector({ game, onClose }: { game: Game; onClose: () => void }) {
  const d = game.debugLog.at(-1);
  const s = game.view?.state;
  const providers = game.health?.providers ?? [];
  return (
    <aside className="fixed bottom-4 left-4 z-50 flex max-h-[70vh] w-[min(520px,calc(100vw-2rem))] flex-col border-[3px] border-bone bg-ink font-mono text-[11px] text-bone-2 shadow-[6px_6px_0_#e3170a]" data-testid="inspector">
      <div className="flex items-center justify-between border-b-2 border-bone/30 px-3 py-2">
        <span className="font-display text-[13px] uppercase text-blood">game master inspector</span>
        <button onClick={onClose} aria-label="Close inspector" className="text-bone-2 hover:text-bone">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="space-y-3 overflow-y-auto p-3">
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-smoke">provider</label>
          <select
            value={game.prefs.provider}
            onChange={(e) => game.setPrefs({ ...game.prefs, provider: e.target.value })}
            className="border border-bone/40 bg-ink px-1 py-0.5 text-bone"
            data-testid="provider-select"
          >
            <option value="auto">auto ({game.health?.default ?? '…'})</option>
            {providers.map((p) => (
              <option key={p.id} value={p.id} disabled={!p.available}>
                {p.label}
                {p.available ? '' : ' — unavailable'}
              </option>
            ))}
          </select>
          <label className="ml-2 flex items-center gap-1 text-smoke">
            <input type="checkbox" checked={game.prefs.simulateFailure} onChange={(e) => game.setPrefs({ ...game.prefs, simulateFailure: e.target.checked })} data-testid="simulate-failure" />
            simulate model failure
          </label>
        </div>
        {d ? (
          <>
            <div>
              <span className="text-smoke">decided by </span>
              <span className={d.fallbackReason ? 'text-blood' : 'text-bone'} data-testid="inspector-provider">{d.provider}</span>
              <span className="text-smoke"> · {d.latencyMs} ms · attempts {d.attempts}</span>
              {d.fallbackReason && <div className="mt-1 text-blood">fallback: {d.fallbackReason.slice(0, 220)}</div>}
            </div>
            <div>
              <div className="text-smoke">applied ({d.validation.applied.length})</div>
              {d.validation.applied.map((a) => (
                <div key={a} className="text-bone">+ {a}</div>
              ))}
            </div>
            <div>
              <div className="text-smoke">engine validation {d.validation.ok ? '✓ clean' : `— ${d.validation.issues.length} rejected/adjusted`}</div>
              {d.validation.issues.map((a) => (
                <div key={a} className="text-blood">✕ {a}</div>
              ))}
            </div>
            <details>
              <summary className="cursor-pointer text-smoke">raw model decision</summary>
              <pre className="mt-1 whitespace-pre-wrap text-[10px] text-bone-2">{JSON.stringify(d.rawDecision, null, 2)}</pre>
            </details>
          </>
        ) : (
          <div className="text-smoke">No turn resolved yet in this browser session.</div>
        )}
        {s && (
          <details>
            <summary className="cursor-pointer text-smoke">game state (turn {s.turn}/{s.maxTurns}, v{s.version})</summary>
            <pre className="mt-1 whitespace-pre-wrap text-[10px]">
              {JSON.stringify({ location: s.location, trust: s.trust, clues: s.discoveredClues, inventory: s.inventory, facts: s.revealedFacts, flags: s.flags, status: s.status }, null, 2)}
            </pre>
          </details>
        )}
      </div>
    </aside>
  );
}
