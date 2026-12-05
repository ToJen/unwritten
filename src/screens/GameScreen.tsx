import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, BookOpen, Terminal } from 'lucide-react';
import { Grain } from '../components/Grain';
import { Wordmark } from '../components/Wordmark';
import { WritingLoader } from '../components/WritingLoader';
import { Casebook, type Tab } from '../components/Casebook';
import { Inspector } from '../components/Inspector';
import type { Game } from '../hooks/useGame';

const EASE = [0.23, 1, 0.32, 1] as const;

const CATEGORY: Record<string, { tag: string; tone: 'good' | 'bad' | 'neutral' }> = {
  clever: { tag: 'clever', tone: 'good' },
  plausible: { tag: 'it worked', tone: 'good' },
  risky: { tag: 'risky', tone: 'bad' },
  ineffective: { tag: 'it cost you', tone: 'bad' },
  impossible: { tag: 'impossible', tone: 'bad' },
};

/** Main gameplay screen, adapted from the Magic Patterns "Scene" frame and driven by server state. */
export function GameScreen({ game }: { game: Game }) {
  const view = game.view!;
  const s = view.state;
  const reduce = useReducedMotion();
  const [draft, setDraft] = useState('');
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('clues');
  const [inspector, setInspector] = useState(() => new URLSearchParams(location.search).has('inspector'));
  const last = s.history.at(-1);
  const writing = game.busy;
  const ended = s.status === 'ended';
  const turnShown = Math.min(s.turn + 1, s.maxTurns);

  const choose = (text: string, id?: string, type: 'suggested' | 'custom' = 'suggested') => {
    if (writing || ended) return;
    game.act({ type, id, text });
    if (type === 'custom') setDraft('');
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === '`') setInspector((v) => !v);
      const n = Number(e.key);
      const a = s.availableActions[n - 1];
      if (n >= 1 && a) choose(a.label, a.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const cat = last ? CATEGORY[last.valid ? last.category : 'impossible'] ?? CATEGORY.plausible : null;

  return (
    <main className="relative flex min-h-screen w-full bg-ink text-ivory">
      <div className="relative flex min-w-0 flex-1 flex-col">
        <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-4 px-5 pt-5 sm:px-10 sm:pt-8">
          <button type="button" onClick={game.toTitle} className="hidden sm:inline" aria-label="Back to title">
            <Wordmark />
          </button>
          <TurnTicks turn={s.turn} max={s.maxTurns} ended={ended} />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setInspector((v) => !v)}
              aria-label="Toggle game master inspector"
              title="Game master inspector (`)"
              className={`hidden h-10 w-10 items-center justify-center border transition-colors sm:flex ${inspector ? 'border-amber text-amber' : 'border-hair text-ivory-faint hover:text-ivory'}`}
            >
              <Terminal className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              data-testid="open-casebook"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              className="flex h-10 items-center gap-2.5 border border-hair-strong bg-ink/40 px-4 whitespace-nowrap text-ivory transition-[border-color,background-color] hover:border-ivory/50 hover:bg-ink/70 focus-visible:outline focus-visible:outline-1 focus-visible:outline-amber"
            >
              <BookOpen className="h-4 w-4 text-amber" strokeWidth={1.5} />
              <span className="label-sc text-[14px]">casebook</span>
              <span className="font-display text-[15px] text-amber tabular-nums">{view.clues.length}</span>
            </button>
          </div>
        </header>

        {/* Scene image */}
        <div className="relative isolate aspect-[4/5] w-full overflow-hidden sm:aspect-[16/9] lg:aspect-[21/9] lg:max-h-[52vh]">
          <AnimatePresence initial={false}>
            <motion.div
              key={s.scene.asset}
              className="absolute inset-0 -z-10 overflow-hidden"
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.1, ease: EASE }}
            >
              <img src={s.scene.asset} alt="" className="kenburns h-full w-full object-cover" onError={(e) => ((e.target as HTMLImageElement).src = '/assets/locations/lobby.jpg')} />
            </motion.div>
          </AnimatePresence>
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgba(11,10,9,0)_40%,rgba(11,10,9,0.75)_100%)]" />
          <div className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,#0b0a09_0%,rgba(11,10,9,0.55)_30%,rgba(11,10,9,0)_60%,rgba(11,10,9,0.6)_100%)]" />
          {writing && <div className="absolute inset-0 -z-10 bg-ink/40 transition-opacity" />}
          <Grain />
          <div className="absolute inset-x-0 bottom-0 z-10 mx-auto w-full max-w-[760px] px-5 pb-6 sm:px-10 sm:pb-10">
            <p className="label-sc text-[14px] text-amber" data-testid="location">{view.location.name}</p>
            <AnimatePresence mode="wait" initial={false}>
              <motion.h1
                key={s.scene.title}
                initial={reduce ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5, ease: EASE }}
                className="mt-2 font-display text-[40px] leading-[1] font-medium sm:text-[60px]"
                data-testid="scene-title"
              >
                {s.scene.title}
              </motion.h1>
            </AnimatePresence>
          </div>
        </div>

        {/* Reading column */}
        <section className="relative z-10 mx-auto w-full max-w-[760px] px-5 pb-16 sm:px-10">
          <AnimatePresence mode="wait" initial={false}>
            {writing ? (
              <motion.div key="writing" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                <ChosenEcho text={game.pendingAction ?? ''} />
                <WritingLoader className="mt-10" />
                <p className="mt-4 text-[12px] text-ivory-faint">The game master is weighing your action against the world.</p>
              </motion.div>
            ) : (
              <motion.div key={`turn-${s.turn}`} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.4, ease: EASE }}>
                {last && <ChosenEcho text={last.action} />}
                <div className={last ? `mt-6 border-l-2 pl-5 sm:pl-6 ${cat?.tone === 'bad' ? 'border-burgundy-bright' : 'border-amber'}` : ''}>
                  {last && cat && (
                    <p className={`label-sc text-[14px] ${cat.tone === 'bad' ? 'text-burgundy-bright' : 'text-amber'}`} data-testid="outcome-tag">
                      {cat.tag}
                    </p>
                  )}
                  <p className="mt-2 font-display text-[21px] leading-[1.55] text-ivory sm:text-[23px]" data-testid="narrative">
                    {s.scene.description}
                  </p>
                  {last && last.changes.length > 0 && (
                    <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1" data-testid="changes">
                      {last.changes.map((c) => (
                        <li key={c} className={`text-[12px] ${/trust -/.test(c) || /removed/i.test(c) ? 'text-burgundy-bright' : 'text-ivory-faint'}`}>
                          {c.replace('trust +', 'trust ▲ ').replace('trust -', 'trust ▼ ')}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {game.error && (
                  <p className="mt-6 border-l-2 border-burgundy-bright pl-4 text-[14px] text-ivory-dim" role="alert">
                    {game.error}
                  </p>
                )}

                {ended ? (
                  <button
                    type="button"
                    onClick={game.showEnding}
                    data-testid="see-ending"
                    className="group mt-10 flex h-14 w-full items-center justify-between bg-ivory px-6 whitespace-nowrap text-ink transition-colors hover:bg-[#f6efe1] sm:w-auto sm:min-w-[300px]"
                  >
                    <span className="font-sc text-[15px] font-semibold tracking-[0.2em]">See how it ends</span>
                    <ArrowRight className="ml-6 h-4 w-4 transition-transform group-hover:translate-x-1" strokeWidth={1.5} />
                  </button>
                ) : (
                  <div className="mt-12">
                    <div className="flex items-baseline justify-between border-b border-hair pb-3">
                      <h2 className="label-sc text-[14px] text-ivory-faint">
                        what do you do{' '}
                        <span className="text-ivory-faint/70">
                          · turn {turnShown} of {s.maxTurns}
                          {s.maxTurns - s.turn === 1 ? ' · last chance' : ''}
                        </span>
                      </h2>
                      <span className="hidden text-[12px] text-ivory-faint sm:inline">Press 1–3</span>
                    </div>
                    <ol data-testid="choices">
                      {s.availableActions.map((c, i) => (
                        <li key={c.id + i} className="border-b border-hair">
                          <button
                            type="button"
                            onClick={() => choose(c.label, c.id)}
                            className="group grid w-full grid-cols-[2rem_1fr_auto] items-start gap-x-3 py-5 text-left focus-visible:bg-ivory/[0.04] focus-visible:outline-none sm:grid-cols-[2.75rem_1fr_auto] sm:py-6"
                          >
                            <span className="font-display text-[26px] leading-[1.1] text-amber italic">{i + 1}</span>
                            <span className="block font-display text-[21px] leading-[1.3] text-ivory transition-colors group-hover:text-amber sm:text-[23px]">{c.label}</span>
                            <ArrowRight className="mt-1.5 h-5 w-5 -translate-x-1 text-amber opacity-0 transition-[opacity,transform] group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:opacity-100" strokeWidth={1.25} />
                          </button>
                        </li>
                      ))}
                    </ol>
                    <form
                      className="mt-8 flex items-center gap-3 border-b border-hair-strong pb-2 transition-[border-color] focus-within:border-amber"
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (draft.trim()) choose(draft.trim(), undefined, 'custom');
                      }}
                    >
                      <span className="font-display text-[22px] text-ivory-faint italic">—</span>
                      <input
                        value={draft}
                        maxLength={280}
                        onChange={(e) => setDraft(e.target.value)}
                        placeholder="Or do something else…"
                        aria-label="Attempt your own action"
                        data-testid="custom-action"
                        className="h-12 min-w-0 flex-1 bg-transparent font-display text-[21px] text-ivory placeholder:text-ivory-faint placeholder:italic focus:outline-none sm:text-[22px]"
                      />
                      <button
                        type="submit"
                        disabled={!draft.trim()}
                        data-testid="attempt"
                        className="h-10 shrink-0 px-4 font-sc text-[14px] font-semibold tracking-[0.2em] whitespace-nowrap text-amber transition-[color,opacity] enabled:hover:text-ivory disabled:cursor-not-allowed disabled:text-ivory-faint disabled:opacity-50"
                      >
                        Attempt
                      </button>
                    </form>
                    <p className="mt-2 text-[12px] text-ivory-faint">Anything you can imagine. Not everything will work — the world keeps its rules.</p>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </div>

      <Casebook view={view} open={open} tab={tab} onClose={() => setOpen(false)} onTab={setTab} />
      {inspector && <Inspector game={game} onClose={() => setInspector(false)} />}
    </main>
  );
}

function TurnTicks({ turn, max, ended }: { turn: number; max: number; ended: boolean }) {
  const current = Math.min(turn + 1, max);
  return (
    <div className="flex items-center gap-3" aria-label={`Turn ${current} of ${max}`} data-testid="turns">
      <div className="flex items-center gap-1.5">
        {Array.from({ length: max }).map((_, i) => (
          <span key={i} className={`h-[2px] w-6 transition-colors duration-700 sm:w-8 ${i < turn ? 'bg-amber-dim' : i === turn && !ended ? 'bg-amber' : 'bg-ivory/20'}`} />
        ))}
      </div>
      <span className="font-display text-[15px] whitespace-nowrap text-ivory-dim tabular-nums">
        {ended ? 'dawn' : (
          <>
            {current} <span className="text-ivory-faint">of</span> {max}
          </>
        )}
      </span>
    </div>
  );
}

function ChosenEcho({ text }: { text: string }) {
  return (
    <div className="flex gap-4 pt-2">
      <span className="label-sc shrink-0 pt-1 text-[13px] text-ivory-faint">you</span>
      <p className="font-display text-[20px] leading-[1.45] text-ivory-dim italic sm:text-[21px]">{text}</p>
    </div>
  );
}
