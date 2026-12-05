import React from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { RotateCcw } from 'lucide-react'

import { Grain } from '../shared/unwritten/Grain'
import { Wordmark } from '../shared/unwritten/Wordmark'
import { CLUES, ENDINGS, KEY_CHOICES, STORY } from '../shared/unwritten/story'

type Props = Partial<typeof args> & { onReplay?: () => void; onTitle?: () => void }

export default function Ending(props: Props) {
  const { outcome, cluesFound } = { ...args, ...props }
  const reduce = useReducedMotion()
  const ending = outcome === 'failure' ? ENDINGS.failure : ENDINGS.success
  const failed = outcome === 'failure'
  const found = CLUES.slice(0, Math.max(0, Math.min(cluesFound, CLUES.length)))
  const missed = CLUES.length - found.length

  return (
    <main className="relative min-h-screen w-full bg-ink text-ivory">
      <div className="relative isolate flex min-h-[78vh] w-full flex-col overflow-hidden sm:min-h-[72vh]">
        <motion.img
          src={ending.image}
          alt=""
          initial={reduce ? false : { opacity: 0, scale: 1.02 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
          className="absolute inset-0 -z-10 h-full w-full object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgba(11,10,9,0)_35%,rgba(11,10,9,0.8)_100%)]" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,#0b0a09_0%,rgba(11,10,9,0.7)_35%,rgba(11,10,9,0.1)_70%,rgba(11,10,9,0.5)_100%)]" />
        <Grain />

        <header className="relative z-10 flex items-center justify-between px-5 pt-6 sm:px-12 sm:pt-10">
          <Wordmark />
          <span className="label-sc text-[13px] text-ivory-faint">story complete</span>
        </header>

        <div className="relative z-10 mx-auto mt-auto w-full max-w-[1100px] px-5 pb-10 sm:px-12 sm:pb-14">
          <p className={`label-sc text-[14px] ${failed ? 'text-burgundy-bright' : 'text-amber'}`}>{ending.eyebrow}</p>
          <h1 className="mt-3 max-w-[14ch] font-display text-[48px] leading-[0.98] font-medium sm:text-[76px] lg:text-[88px]">
            {ending.title}
          </h1>
          <p className="mt-6 max-w-[60ch] font-display text-[20px] leading-[1.55] text-ivory-dim sm:text-[22px]">
            {ending.explanation}
          </p>
        </div>
      </div>

      <section className="mx-auto grid w-full max-w-[1100px] grid-cols-1 gap-12 border-t border-hair px-5 py-12 sm:px-12 md:grid-cols-[1.2fr_1fr] md:gap-16 md:py-16">
        <div>
          <h2 className="label-sc text-[14px] text-ivory-faint">the choices that shaped it</h2>
          <ol className="mt-5">
            {KEY_CHOICES.map((c) => (
              <li key={c.turn} className="grid grid-cols-[2.25rem_1fr] items-baseline border-b border-hair py-3.5">
                <span className="font-display text-[22px] text-amber italic tabular-nums">{c.turn}</span>
                <span className="font-display text-[20px] leading-snug">{c.text}</span>
              </li>
            ))}
          </ol>
        </div>

        <div>
          <div className="flex items-baseline justify-between">
            <h2 className="label-sc text-[14px] text-ivory-faint">clues found</h2>
            <span className="font-display text-[17px] text-ivory-dim tabular-nums">
              {found.length} <span className="text-ivory-faint">of</span> {CLUES.length}
            </span>
          </div>
          <ul className="mt-5">
            {found.map((c) => (
              <li key={c.id} className="border-b border-hair py-3.5">
                <p className="font-display text-[20px] leading-snug">{c.title}</p>
                <p className="mt-1 text-[13px] leading-[1.6] text-ivory-dim">{c.note}</p>
              </li>
            ))}
            {missed > 0 && (
              <li className="border-b border-hair py-3.5">
                <p className="font-display text-[19px] text-ivory-faint italic">
                  {missed} {missed === 1 ? 'clue' : 'clues'} left unfound
                </p>
              </li>
            )}
          </ul>
        </div>
      </section>

      <section className="mx-auto flex w-full max-w-[1100px] flex-col gap-3 px-5 pb-16 sm:flex-row sm:items-center sm:px-12 sm:pb-20">
        <button
          type="button"
          onClick={props.onReplay}
          className="flex h-14 items-center justify-center gap-3 bg-ivory px-8 whitespace-nowrap text-ink transition-[background-color] duration-150 ease-out hover:bg-[#f6efe1] focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-amber sm:min-w-[240px]"
        >
          <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
          <span className="font-sc text-[15px] font-semibold tracking-[0.22em]">Play again</span>
        </button>
        <button
          type="button"
          onClick={props.onTitle}
          className="flex h-14 items-center justify-center px-6 font-sc text-[15px] font-semibold tracking-[0.22em] whitespace-nowrap text-ivory-dim transition-colors duration-150 ease-out hover:text-ivory focus-visible:outline focus-visible:outline-1 focus-visible:outline-amber"
        >
          Back to title
        </button>
        <p className="text-[13px] text-ivory-faint sm:ml-auto">
          {failed ? 'Another path leads to the crypt stair.' : `Solved in ${STORY.totalTurns} turns.`}
        </p>
      </section>
    </main>
  )
}

export const args = {
  outcome: 'success',
  cluesFound: 3,
}

export const argTypes = {
  outcome: { control: 'radio', options: ['success', 'failure'] },
  cluesFound: { control: 'range', min: 0, max: 3, step: 1 },
}
