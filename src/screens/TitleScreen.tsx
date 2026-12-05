import { motion, useReducedMotion } from 'framer-motion';
import { Grain } from '../components/Grain';
import { Wordmark } from '../components/Wordmark';
import type { Game } from '../hooks/useGame';

/** Adapted from the Magic Patterns "Title" frame; wired to real session state. */
export function TitleScreen({ game }: { game: Game }) {
  const reduce = useReducedMotion();
  const save = game.saved?.view;
  const hasSave = !!save;
  const saveLabel = !save
    ? 'No story in progress'
    : save.state.status === 'ended'
      ? `Ended: ${save.state.ending?.title}`
      : `Turn ${save.state.turn + 1} of ${save.state.maxTurns}`;
  const rise = (delay: number) =>
    reduce ? {} : { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, delay, ease: [0.23, 1, 0.32, 1] as const } };

  return (
    <main className="relative isolate flex min-h-screen w-full flex-col overflow-hidden bg-ink text-ivory">
      <div className="absolute inset-0 -z-10 overflow-hidden">
        <img src="/assets/locations/exterior.jpg" alt="" className="kenburns h-full w-full object-cover object-[65%_center]" />
      </div>
      <div className="rain pointer-events-none absolute inset-0 -z-10 opacity-60" />
      <div className="lightning pointer-events-none absolute inset-0 -z-10" />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#0b0a09_0%,rgba(11,10,9,0.86)_34%,rgba(11,10,9,0.2)_70%,rgba(11,10,9,0.5)_100%)]" />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,#0b0a09_0%,rgba(11,10,9,0)_45%)]" />
      <Grain />

      <header className="relative z-10 flex items-center justify-between px-6 pt-6 sm:px-12 sm:pt-10">
        <Wordmark />
        <span className="label-sc hidden text-[13px] text-ivory-faint sm:block">every choice creates a new reality</span>
      </header>

      <section className="relative z-10 mt-auto flex max-w-[680px] flex-col px-6 pb-10 sm:px-12 sm:pb-16 lg:pb-20">
        <motion.p {...rise(0.1)} className="label-sc text-[14px] text-amber">
          a story in five turns
        </motion.p>
        <motion.h1 {...rise(0.2)} className="mt-3 font-display text-[56px] leading-[0.95] font-medium tracking-[-0.01em] sm:text-[84px] lg:text-[104px]">
          The Last Guest
        </motion.h1>
        <motion.p {...rise(0.35)} className="mt-6 max-w-[54ch] text-[15px] leading-[1.75] text-ivory-dim sm:text-[16px]">
          Your friend Nora stopped answering tonight. Her last message placed her at the Vesper, an isolated hotel above the sea. You arrive shortly before
          midnight, in the worst storm in years. The receptionist insists that nobody checked in. But behind the desk hangs Nora's coat — and the clock has
          stopped at 11:47.
        </motion.p>

        <motion.div {...rise(0.5)} className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-stretch">
          <button
            type="button"
            onClick={() => !game.busy && game.begin()}
            disabled={game.busy}
            data-testid="begin"
            className="group relative flex h-14 min-w-[200px] items-center justify-center overflow-hidden bg-ivory px-8 font-sc text-[15px] font-semibold tracking-[0.24em] whitespace-nowrap text-ink transition-[background-color,opacity] duration-150 ease-out hover:bg-[#f6efe1] focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-amber disabled:cursor-wait"
          >
            {game.busy ? 'Opening the story…' : hasSave ? 'Begin anew' : 'Begin'}
            {game.busy && (
              <span className="absolute inset-x-0 bottom-0 h-px overflow-hidden bg-ink/15">
                <span className="animate-writing block h-full w-1/3 bg-ink" />
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={game.resume}
            disabled={!hasSave || game.busy}
            data-testid="continue"
            className="flex h-14 min-w-[200px] flex-col items-center justify-center border border-hair-strong px-8 whitespace-nowrap text-ivory transition-[border-color,background-color] duration-150 ease-out enabled:hover:border-ivory/60 enabled:hover:bg-ivory/5 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-amber disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span className="font-sc text-[15px] font-semibold tracking-[0.24em]">Continue</span>
            <span className="text-[11px] text-ivory-faint">{saveLabel}</span>
          </button>
        </motion.div>
        {game.error && <p className="mt-4 text-[13px] text-burgundy-bright">{game.error}</p>}
        <motion.p {...rise(0.7)} className="mt-8 text-[12px] text-ivory-faint">
          Game master: {game.health ? game.health.default : 'connecting…'}
        </motion.p>
      </section>
    </main>
  );
}
