import React from 'react'
import { motion, useReducedMotion } from 'framer-motion'

import { Grain } from '../shared/unwritten/Grain'
import { Wordmark } from '../shared/unwritten/Wordmark'
import { IMAGES, STORY } from '../shared/unwritten/story'

type Props = Partial<typeof args> & { onBegin?: () => void; onContinue?: () => void }

export default function TitleScreen(props: Props) {
  const { state, savedTurn } = { ...args, ...props }
  const reduce = useReducedMotion()
  const hasSave = state !== 'no-save'
  const starting = state === 'starting'

  const rise = (delay: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 8 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.3, delay, ease: [0.23, 1, 0.32, 1] },
        }

  return (
    <main className="relative isolate flex min-h-screen w-full flex-col overflow-hidden bg-ink text-ivory">
      <img src={IMAGES.harbour} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover object-[60%_center]" />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#0b0a09_0%,rgba(11,10,9,0.86)_34%,rgba(11,10,9,0.25)_70%,rgba(11,10,9,0.55)_100%)]" />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,#0b0a09_0%,rgba(11,10,9,0)_45%)]" />
      <Grain />

      <header className="relative z-10 flex items-center justify-between px-6 pt-6 sm:px-12 sm:pt-10">
        <Wordmark />
        <span className="label-sc hidden text-[13px] text-ivory-faint sm:block">an interactive mystery</span>
      </header>

      <section className="relative z-10 mt-auto flex max-w-[640px] flex-col px-6 pb-10 sm:px-12 sm:pb-16 lg:pb-20">
        <motion.p {...rise(0)} className="label-sc text-[14px] text-amber">
          a story in five turns
        </motion.p>
        <motion.h1
          {...rise(0.05)}
          className="mt-3 font-display text-[52px] leading-[0.95] font-medium tracking-[-0.01em] sm:text-[80px] lg:text-[96px]"
        >
          {STORY.title}
        </motion.h1>
        <motion.p {...rise(0.1)} className="mt-6 max-w-[52ch] text-[15px] leading-[1.7] text-ivory-dim sm:text-[16px]">
          {STORY.premise}
        </motion.p>

        <motion.div {...rise(0.15)} className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-stretch">
          <button
            type="button"
            onClick={onBeginSafe(props.onBegin, starting)}
            disabled={starting}
            className="group relative flex h-14 min-w-[200px] items-center justify-center overflow-hidden bg-ivory px-8 font-sc text-[15px] font-semibold tracking-[0.24em] whitespace-nowrap text-ink transition-[background-color,opacity] duration-150 ease-out hover:bg-[#f6efe1] focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-amber disabled:cursor-wait"
          >
            {starting ? 'Opening the story…' : 'Begin'}
            {starting && (
              <span className="absolute inset-x-0 bottom-0 h-px overflow-hidden bg-ink/15">
                <span className="animate-writing block h-full w-1/3 bg-ink" />
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={props.onContinue}
            disabled={!hasSave || starting}
            className="flex h-14 min-w-[200px] flex-col items-center justify-center border border-hair-strong px-8 whitespace-nowrap text-ivory transition-[border-color,background-color] duration-150 ease-out enabled:hover:border-ivory/60 enabled:hover:bg-ivory/5 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-amber disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span className="font-sc text-[15px] font-semibold tracking-[0.24em]">Continue</span>
            <span className="text-[11px] text-ivory-faint">
              {hasSave ? `Turn ${savedTurn} of ${STORY.totalTurns}` : 'No story in progress'}
            </span>
          </button>
        </motion.div>
      </section>
    </main>
  )
}

function onBeginSafe(handler: (() => void) | undefined, starting: boolean) {
  return () => {
    if (!starting) handler?.()
  }
}

export const args = {
  state: 'default',
  savedTurn: 2,
}

export const argTypes = {
  state: { control: 'select', options: ['default', 'no-save', 'starting'] },
  savedTurn: { control: 'range', min: 1, max: 5, step: 1 },
}
