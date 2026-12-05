import { motion, useReducedMotion } from 'framer-motion';
import { RotateCcw } from 'lucide-react';
import { Grain } from '../components/Grain';
import { Wordmark } from '../components/Wordmark';
import type { Game } from '../hooks/useGame';

/** Ending screen, adapted from the Magic Patterns "Ending" frame. */
export function EndingScreen({ game }: { game: Game }) {
  const view = game.view!;
  const s = view.state;
  const e = s.ending!;
  const reduce = useReducedMotion();
  const failed = e.id === 'last_guest';
  const eyebrow = e.id === 'truth_revealed' ? 'the truth, revealed' : e.id === 'partial_truth' ? 'half the truth' : 'the vesper keeps its secret';
  const keyChoices = s.history.filter((h) => h.changes.length > 0 || h.category === 'risky' || h.category === 'clever');

  return (
    <main className="relative min-h-screen w-full bg-ink text-ivory" data-testid="ending">
      <div className="relative isolate flex min-h-[78vh] w-full flex-col overflow-hidden sm:min-h-[74vh]">
        <motion.div className="absolute inset-0 -z-10 overflow-hidden" initial={reduce ? false : { opacity: 0, scale: 1.03 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.6, ease: [0.23, 1, 0.32, 1] }}>
          <img src={e.asset} alt="" className="kenburns h-full w-full object-cover" />
        </motion.div>
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgba(11,10,9,0)_35%,rgba(11,10,9,0.8)_100%)]" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,#0b0a09_0%,rgba(11,10,9,0.7)_35%,rgba(11,10,9,0.1)_70%,rgba(11,10,9,0.5)_100%)]" />
        <Grain />
        <header className="relative z-10 flex items-center justify-between px-5 pt-6 sm:px-12 sm:pt-10">
          <Wordmark />
          <span className="label-sc text-[13px] text-ivory-faint">story complete · {s.turn} turns</span>
        </header>
        <div className="relative z-10 mx-auto mt-auto w-full max-w-[1100px] px-5 pb-10 sm:px-12 sm:pb-14">
          <p className={`label-sc text-[14px] ${failed ? 'text-burgundy-bright' : 'text-amber'}`}>{eyebrow}</p>
          <h1 className="mt-3 max-w-[14ch] font-display text-[52px] leading-[0.98] font-medium sm:text-[80px] lg:text-[92px]" data-testid="ending-title">
            {e.title}
          </h1>
          <p className="mt-6 max-w-[62ch] font-display text-[20px] leading-[1.55] text-ivory-dim sm:text-[22px]">{e.narrative}</p>
        </div>
      </div>

      <section className="mx-auto grid w-full max-w-[1100px] grid-cols-1 gap-12 border-t border-hair px-5 py-12 sm:px-12 md:grid-cols-[1.2fr_1fr] md:gap-16 md:py-16">
        <div>
          <h2 className="label-sc text-[14px] text-ivory-faint">the choices that shaped it</h2>
          <ol className="mt-5">
            {(keyChoices.length ? keyChoices : s.history).map((c) => (
              <li key={c.turn} className="grid grid-cols-[2.25rem_1fr] items-baseline border-b border-hair py-3.5">
                <span className="font-display text-[22px] text-amber italic tabular-nums">{c.turn}</span>
                <span>
                  <span className="block font-display text-[20px] leading-snug">{c.action}</span>
                  <span className="mt-1 block text-[13px] text-ivory-faint">{c.title}{c.changes.length ? ` — ${c.changes.join(', ')}` : ''}</span>
                </span>
              </li>
            ))}
          </ol>
          {view.missed && view.missed.length > 0 && (
            <>
              <h2 className="label-sc mt-10 text-[14px] text-ivory-faint">roads not taken</h2>
              <ul className="mt-4 space-y-2">
                {view.missed.map((m) => (
                  <li key={m} className="font-display text-[19px] text-ivory-dim italic">{m}</li>
                ))}
              </ul>
            </>
          )}
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <h2 className="label-sc text-[14px] text-ivory-faint">clues found</h2>
            <span className="font-display text-[17px] text-ivory-dim tabular-nums">{view.clues.length} <span className="text-ivory-faint">of</span> 9</span>
          </div>
          <ul className="mt-5">
            {view.clues.map((c) => (
              <li key={c.id} className="border-b border-hair py-3.5">
                <p className="font-display text-[20px] leading-snug">{c.name}</p>
                <p className="mt-1 text-[13px] leading-[1.6] text-ivory-dim">{c.description}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto flex w-full max-w-[1100px] flex-col gap-3 px-5 pb-16 sm:flex-row sm:items-center sm:px-12 sm:pb-20">
        <button
          type="button"
          onClick={game.begin}
          disabled={game.busy}
          data-testid="replay"
          className="flex h-14 items-center justify-center gap-3 bg-ivory px-8 whitespace-nowrap text-ink transition-colors hover:bg-[#f6efe1] disabled:cursor-wait sm:min-w-[240px]"
        >
          <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
          <span className="font-sc text-[15px] font-semibold tracking-[0.22em]">{game.busy ? 'Opening…' : 'Play again'}</span>
        </button>
        <button type="button" onClick={game.toTitle} className="flex h-14 items-center justify-center px-6 font-sc text-[15px] font-semibold tracking-[0.22em] whitespace-nowrap text-ivory-dim transition-colors hover:text-ivory">
          Back to title
        </button>
        <p className="text-[13px] text-ivory-faint sm:ml-auto">Every choice creates a new reality. The next night at the Vesper will not go the same way.</p>
      </section>
    </main>
  );
}
