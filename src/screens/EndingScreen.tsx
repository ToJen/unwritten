import { RotateCcw } from 'lucide-react';
import { Wordmark } from '../components/Wordmark';
import { AudioControls } from '../components/AudioControls';
import type { Game } from '../hooks/useGame';

/** Ending splash — Direction B. One treatment per outcome. */
const TREATMENT = {
  truth_revealed: { stamp: 'Case closed', stampColor: 'text-blood bg-bone', bg: 'bg-ink', img: '', title: 'text-bone', accent: 'bg-blood' },
  partial_truth: { stamp: 'Unresolved', stampColor: 'text-ink bg-bone', bg: 'bg-ink', img: 'grayscale contrast-125', title: 'text-bone', accent: 'bg-bone' },
  last_guest: { stamp: 'Case gone cold', stampColor: 'text-blood bg-bone', bg: 'bg-blood', img: 'grayscale contrast-150 mix-blend-multiply', title: 'text-bone', accent: 'bg-ink' },
} as const;

export function EndingScreen({ game }: { game: Game }) {
  const view = game.view!;
  const s = view.state;
  const e = s.ending!;
  const t = TREATMENT[e.id as keyof typeof TREATMENT] ?? TREATMENT.last_guest;
  const key = s.history.filter((h) => h.changes.length > 0 || h.category === 'risky' || h.category === 'clever');
  const decisions = (key.length ? key : s.history).slice(-5);

  return (
    <main className="paper min-h-screen w-full p-3 text-ink sm:p-5" data-testid="ending">
      {/* Splash panel */}
      <section className={`relative min-h-[80vh] overflow-hidden border-[3px] border-ink ${t.bg}`}>
        <img src={e.asset} alt="" className={`drift absolute inset-0 h-full w-full object-cover ${t.img}`} />
        {e.id !== 'last_guest' && <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-transparent" />}
        <div className="absolute top-0 inset-x-0 flex items-center justify-between border-b-[3px] border-ink bg-bone px-4 py-2.5">
          <Wordmark />
          <div className="flex items-center gap-3">
            <p className="tag hidden text-[11px] sm:block">Dawn · {s.turn} turns · {view.clues.length} of 9 clues</p>
            <AudioControls replay />
          </div>
        </div>
        <span className={`stamp stamp-in absolute top-20 right-6 text-[30px] sm:text-[44px] ${t.stampColor}`} style={{ animationDelay: '.6s', mixBlendMode: 'normal' }}>
          {t.stamp}
        </span>
        <div className="absolute bottom-6 left-5 right-5 sm:bottom-10 sm:left-8">
          <h1 className={`display ink-wipe text-[64px] [text-shadow:6px_6px_0_#0b0b0c] sm:text-[120px] xl:text-[150px] ${t.title}`} data-testid="ending-title">
            {e.title}
          </h1>
          <p className="mt-5 max-w-[640px] border-2 border-ink bg-bone px-4 py-3 text-[15px] leading-snug font-medium shadow-[5px_5px_0_#0b0b0c] sm:text-[16px]">
            {e.narrative}
          </p>
        </div>
      </section>

      {/* Decisions strip */}
      <section className="mt-6">
        <h2 className="display text-[30px]">The moves that wrote it</h2>
        <ol className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-5">
          {decisions.map((h) => {
            const bad = !h.valid || h.category === 'ineffective' || h.category === 'risky';
            return (
              <li key={h.turn} className="relative border-[3px] border-ink bg-bone p-3 shadow-[4px_4px_0_#0b0b0c]">
                <span className="absolute -top-3 -left-2 border-2 border-ink bg-ink px-1.5 font-display text-[14px] text-bone">{h.turn}</span>
                <p className="font-mono text-[12px] leading-snug text-smoke">“{h.action}”</p>
                <p className="mt-1.5 font-display text-[15px] uppercase leading-tight">{h.title}</p>
                {h.changes.length > 0 && <p className="mt-1 text-[11px] leading-snug">{h.changes.slice(0, 3).join(' · ')}</p>}
                <p className={`mt-1.5 tag text-[10px] ${bad ? 'text-blood' : ''}`}>{h.valid ? h.category : 'impossible'}</p>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Evidence + roads not taken + replay */}
      <section className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div>
          <div className="flex items-baseline justify-between">
            <h2 className="display text-[30px]">Evidence</h2>
            <p className="display text-[30px]"><span className="text-blood">{view.clues.length}</span>/9</p>
          </div>
          <ul className="mt-3 flex flex-wrap gap-2">
            {view.clues.map((c) => (
              <li key={c.id} className="border-2 border-ink bg-bone px-2.5 py-1 font-display text-[13px] uppercase">{c.name}</li>
            ))}
            {Array.from({ length: Math.max(0, 9 - view.clues.length) }).map((_, i) => (
              <li key={`m${i}`} className="border-2 border-dashed border-smoke px-2.5 py-1 font-display text-[13px] text-smoke">?</li>
            ))}
          </ul>
          {view.missed && view.missed.length > 0 && (
            <>
              <h2 className="display mt-6 text-[22px]">Roads not taken</h2>
              <ul className="mt-2 space-y-1.5">
                {view.missed.map((m) => (
                  <li key={m} className="border-l-[6px] border-blood pl-3 font-mono text-[13px]">{m}</li>
                ))}
              </ul>
            </>
          )}
        </div>
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={game.begin}
            disabled={game.busy}
            data-testid="replay"
            className="press flex min-h-[130px] flex-col justify-end border-[3px] border-ink bg-blood p-5 text-left text-bone shadow-[6px_6px_0_#0b0b0c] transition-transform hover:-translate-y-1 disabled:cursor-wait"
          >
            <RotateCcw className="mb-auto h-6 w-6" strokeWidth={2.5} />
            <span className="tag text-[11px]">Every choice creates a new reality</span>
            <span className="display text-[48px]">{game.busy ? 'Opening…' : 'Play again'}</span>
          </button>
          <button type="button" onClick={game.toTitle} className="border-[3px] border-ink bg-bone p-3 text-left font-display text-[18px] uppercase transition-colors hover:bg-ink hover:text-bone">
            Back to title
          </button>
        </div>
      </section>
    </main>
  );
}
