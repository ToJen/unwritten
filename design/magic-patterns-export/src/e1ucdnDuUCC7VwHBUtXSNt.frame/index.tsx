import React, { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, BookOpen } from 'lucide-react'

import { Grain } from '../shared/unwritten/Grain'
import { Wordmark } from '../shared/unwritten/Wordmark'
import { WritingLoader } from '../shared/unwritten/WritingLoader'
import { CLUES, IMAGES, OUTCOMES, SCENE, STORY, type HistoryEntry } from '../shared/unwritten/story'
import { InvestigationDrawer } from './components/InvestigationDrawer'

type Props = Partial<typeof args> & {
  history?: HistoryEntry[]
  onChoose?: (text: string) => void
  onContinue?: () => void
  onToggleDrawer?: () => void
  onTab?: (tab: string) => void
}

const EASE = [0.23, 1, 0.32, 1] as const

export default function Scene(props: Props) {
  const { state, turn, chosenAction, drawer, tab, history } = { ...args, ...props }
  const reduce = useReducedMotion()
  const [draft, setDraft] = useState('')
  const [open, setOpen] = useState(drawer)
  const [activeTab, setActiveTab] = useState(tab)
  useEffect(() => setOpen(drawer), [drawer])
  useEffect(() => setActiveTab(tab), [tab])

  const writing = state === 'writing'
  const resolved = state === 'success' || state === 'failure'
  const locked = writing || resolved
  const outcome = state === 'failure' ? OUTCOMES.failure : OUTCOMES.success
  const isLastTurn = turn >= STORY.totalTurns

  const choose = (text: string) => {
    if (locked) return
    props.onChoose?.(text)
  }
  const toggleDrawer = () => {
    setOpen((o) => !o)
    props.onToggleDrawer?.()
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return
      const n = Number(e.key)
      if (n >= 1 && n <= SCENE.choices.length) choose(SCENE.choices[n - 1].text)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <main className="relative flex min-h-screen w-full bg-ink text-ivory">
      <div className="relative flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-4 px-5 pt-5 sm:px-10 sm:pt-8">
          <Wordmark className="hidden sm:inline" />
          <TurnTicks turn={turn} />
          <button
            type="button"
            onClick={toggleDrawer}
            aria-expanded={open}
            className="flex h-10 items-center gap-2.5 border border-hair-strong bg-ink/40 px-4 whitespace-nowrap text-ivory transition-[border-color,background-color] duration-150 ease-out hover:border-ivory/50 hover:bg-ink/70 focus-visible:outline focus-visible:outline-1 focus-visible:outline-amber"
          >
            <BookOpen className="h-4 w-4 text-amber" strokeWidth={1.5} />
            <span className="label-sc text-[14px]">casebook</span>
            <span className="font-display text-[15px] text-amber tabular-nums">{CLUES.length}</span>
          </button>
        </header>

        {/* Scene image */}
        <div className="relative isolate aspect-[4/5] w-full overflow-hidden sm:aspect-[16/9] lg:aspect-[21/9] lg:max-h-[62vh]">
          <img src={IMAGES.cottage} alt="Lamplit desk with an open logbook in the keeper’s cottage" className="absolute inset-0 -z-10 h-full w-full object-cover" />
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgba(11,10,9,0)_40%,rgba(11,10,9,0.75)_100%)]" />
          <div className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,#0b0a09_0%,rgba(11,10,9,0.55)_30%,rgba(11,10,9,0)_60%,rgba(11,10,9,0.6)_100%)]" />
          <Grain />
          <div className="absolute inset-x-0 bottom-0 z-10 mx-auto w-full max-w-[760px] px-5 pb-6 sm:px-10 sm:pb-10">
            <p className="label-sc text-[14px] text-amber">{SCENE.location}</p>
            <h1 className="mt-2 font-display text-[40px] leading-[1] font-medium sm:text-[60px]">{SCENE.title}</h1>
          </div>
        </div>

        {/* Reading column */}
        <section className="relative z-10 mx-auto w-full max-w-[760px] px-5 pb-16 sm:px-10">
          <div className="space-y-4 font-display text-[21px] leading-[1.55] text-ivory sm:text-[23px]">
            {SCENE.narrative.map((p, i) => (
              <p key={i} className={i === 0 ? '' : 'text-ivory-dim'}>{p}</p>
            ))}
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {writing && (
              <motion.div
                key="writing"
                initial={reduce ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={reduce ? undefined : { opacity: 0 }}
                transition={{ duration: 0.2, ease: EASE }}
                className="mt-12"
              >
                <ChosenEcho text={chosenAction} />
                <WritingLoader className="mt-10" />
              </motion.div>
            )}

            {resolved && (
              <motion.div
                key="resolved"
                initial={reduce ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0 }}
                transition={{ duration: 0.28, ease: EASE }}
                className="mt-12"
              >
                <ChosenEcho text={chosenAction} />
                <div className={`mt-8 border-l-2 pl-5 sm:pl-6 ${state === 'failure' ? 'border-burgundy-bright' : 'border-amber'}`}>
                  <p className={`label-sc text-[14px] ${state === 'failure' ? 'text-burgundy-bright' : 'text-amber'}`}>{outcome.tag}</p>
                  <p className="mt-2 font-display text-[21px] leading-[1.55] sm:text-[23px]">{outcome.text}</p>
                  <p className="mt-4 text-[13px] text-ivory-faint">{outcome.gained}</p>
                </div>
                <button
                  type="button"
                  onClick={props.onContinue}
                  className="group mt-10 flex h-14 w-full items-center justify-between bg-ivory px-6 whitespace-nowrap text-ink transition-[background-color] duration-150 ease-out hover:bg-[#f6efe1] focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-amber sm:w-auto sm:min-w-[300px]"
                >
                  <span className="font-sc text-[15px] font-semibold tracking-[0.2em]">
                    {isLastTurn ? 'See how it ends' : `Continue to turn ${turn + 1}`}
                  </span>
                  <ArrowRight className="ml-6 h-4 w-4 transition-transform duration-150 ease-out group-hover:translate-x-1" strokeWidth={1.5} />
                </button>
              </motion.div>
            )}

            {!locked && (
              <motion.div
                key="choosing"
                initial={reduce ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={reduce ? undefined : { opacity: 0 }}
                transition={{ duration: 0.2, ease: EASE }}
                className="mt-12"
              >
                <div className="flex items-baseline justify-between border-b border-hair pb-3">
                  <h2 className="label-sc text-[14px] text-ivory-faint">what do you do</h2>
                  <span className="hidden text-[12px] text-ivory-faint sm:inline">Press 1–3</span>
                </div>
                <ol>
                  {SCENE.choices.map((c, i) => (
                    <li key={c.id} className="border-b border-hair">
                      <button
                        type="button"
                        onClick={() => choose(c.text)}
                        className="group grid w-full grid-cols-[2rem_1fr_auto] items-start gap-x-3 py-5 text-left focus-visible:bg-ivory/[0.04] focus-visible:outline-none sm:grid-cols-[2.75rem_1fr_auto] sm:py-6"
                      >
                        <span className="font-display text-[26px] leading-[1.1] text-amber italic">{i + 1}</span>
                        <span className="min-w-0">
                          <span className="block font-display text-[21px] leading-[1.3] text-ivory transition-colors duration-150 ease-out group-hover:text-amber sm:text-[23px]">
                            {c.text}
                          </span>
                          <span className="mt-1.5 block text-[13px] text-ivory-faint">{c.hint}</span>
                        </span>
                        <ArrowRight
                          className="mt-1.5 h-5 w-5 -translate-x-1 text-amber opacity-0 transition-[opacity,transform] duration-150 ease-out group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                          strokeWidth={1.25}
                        />
                      </button>
                    </li>
                  ))}
                </ol>

                <form
                  className="mt-8 flex items-center gap-3 border-b border-hair-strong pb-2 transition-[border-color] duration-150 ease-out focus-within:border-amber"
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (draft.trim()) choose(draft.trim())
                  }}
                >
                  <span className="font-display text-[22px] text-ivory-faint italic">—</span>
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Or do something else…"
                    aria-label="Attempt your own action"
                    className="h-12 min-w-0 flex-1 bg-transparent font-display text-[21px] text-ivory placeholder:text-ivory-faint placeholder:italic focus:outline-none sm:text-[22px]"
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim()}
                    className="h-10 shrink-0 px-4 font-sc text-[14px] font-semibold tracking-[0.2em] whitespace-nowrap text-amber transition-[color,opacity] duration-150 ease-out enabled:hover:text-ivory disabled:cursor-not-allowed disabled:text-ivory-faint disabled:opacity-50"
                  >
                    Attempt
                  </button>
                </form>
                <p className="mt-2 text-[12px] text-ivory-faint">Unlisted actions can fail. The story will tell you why.</p>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </div>

      <InvestigationDrawer
        open={open}
        tab={activeTab}
        history={history}
        onClose={toggleDrawer}
        onTab={(t) => {
          setActiveTab(t)
          props.onTab?.(t)
        }}
      />
    </main>
  )
}

function TurnTicks({ turn }: { turn: number }) {
  return (
    <div className="flex items-center gap-3" aria-label={`Turn ${turn} of ${STORY.totalTurns}`}>
      <div className="flex items-center gap-1.5">
        {Array.from({ length: STORY.totalTurns }).map((_, i) => (
          <span
            key={i}
            className={`h-[2px] w-6 sm:w-8 ${i + 1 < turn ? 'bg-amber-dim' : i + 1 === turn ? 'bg-amber' : 'bg-ivory/20'}`}
          />
        ))}
      </div>
      <span className="font-display text-[15px] whitespace-nowrap text-ivory-dim tabular-nums">
        {turn} <span className="text-ivory-faint">of</span> {STORY.totalTurns}
      </span>
    </div>
  )
}

function ChosenEcho({ text }: { text: string }) {
  return (
    <div className="flex gap-4">
      <span className="label-sc shrink-0 pt-1 text-[13px] text-ivory-faint">you</span>
      <p className="font-display text-[20px] leading-[1.45] text-ivory-dim italic sm:text-[21px]">{text}</p>
    </div>
  )
}

export const args = {
  state: 'choosing',
  turn: 2,
  chosenAction: 'Search the wet oilskin coat hanging by the door.',
  drawer: false,
  tab: 'clues',
}

export const argTypes = {
  state: { control: 'select', options: ['choosing', 'writing', 'success', 'failure'] },
  turn: { control: 'range', min: 1, max: 5, step: 1 },
  chosenAction: { control: 'text' },
  drawer: { control: 'boolean' },
  tab: { control: 'radio', options: ['clues', 'inventory', 'people', 'history'] },
}
