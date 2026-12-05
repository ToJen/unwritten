import React, { useState } from 'react'

import TitleScreen from '../pgk14UXZwn4ihbEDdtkZH1.frame'
import Scene from '../e1ucdnDuUCC7VwHBUtXSNt.frame'
import Ending from '../hBNU6QPQjzTyJW1Sagz3HL.frame'

import { HISTORY, OUTCOMES, STORY, type HistoryEntry } from '../shared/unwritten/story'

const TITLE = 'pgk14UXZwn4ihbEDdtkZH1'
const SCENE = 'e1ucdnDuUCC7VwHBUtXSNt'
const ENDING = 'hBNU6QPQjzTyJW1Sagz3HL'

/** The size every frame draws at, unless one exports its own. */
export const viewport = 'web'

export const args = {
  luck: 'mixed',
  savedGame: true,
}

export const argTypes = {
  luck: { control: 'radio', options: ['mixed', 'favourable', 'unfavourable'] },
  savedGame: { control: 'boolean' },
}

type Props = Partial<typeof args> & { start?: string }
type SceneState = 'choosing' | 'writing' | 'success' | 'failure'

export default function Unwritten(props: Props) {
  const { luck, savedGame, start } = { ...args, ...props }
  const [step, setStep] = useState(() => start ?? TITLE)
  const [starting, setStarting] = useState(false)
  const [turn, setTurn] = useState(2)
  const [sceneState, setSceneState] = useState<SceneState>('choosing')
  const [chosen, setChosen] = useState('')
  const [history, setHistory] = useState<HistoryEntry[]>(HISTORY)
  const [wins, setWins] = useState(1)

  const resolve = (text: string): 'success' | 'failure' => {
    if (luck === 'favourable') return 'success'
    if (luck === 'unfavourable') return 'failure'
    return /hale|else|shout|run|break/i.test(text) ? 'failure' : 'success'
  }

  const enterScene = (fresh: boolean) => {
    if (fresh) {
      setTurn(1)
      setHistory([])
      setWins(0)
    }
    setSceneState('writing')
    setChosen(fresh ? 'You step off the evening coach into the rain.' : 'You return to the keeper’s cottage.')
    setStep(SCENE)
    setTimeout(() => setSceneState('choosing'), 900)
  }

  if (step === ENDING) {
    return (
      <Ending
        outcome={wins >= 3 ? 'success' : 'failure'}
        cluesFound={Math.min(3, wins + 1)}
        onReplay={() => enterScene(true)}
        onTitle={() => setStep(TITLE)}
      />
    )
  }

  if (step === SCENE) {
    return (
      <Scene
        state={sceneState}
        turn={turn}
        chosenAction={chosen}
        history={history}
        onChoose={(text) => {
          setChosen(text)
          setSceneState('writing')
          setTimeout(() => setSceneState(resolve(text)), 1400)
        }}
        onContinue={() => {
          const result = sceneState === 'failure' ? 'failure' : 'success'
          const o = OUTCOMES[result]
          setHistory((h) => [...h, { turn, action: chosen, consequence: o.text, result }])
          if (result === 'success') setWins((w) => w + 1)
          if (turn >= STORY.totalTurns) {
            setStep(ENDING)
            return
          }
          setTurn((t) => t + 1)
          setSceneState('choosing')
        }}
      />
    )
  }

  return (
    <TitleScreen
      state={starting ? 'starting' : savedGame ? 'default' : 'no-save'}
      savedTurn={2}
      onBegin={() => {
        setStarting(true)
        setTimeout(() => {
          setStarting(false)
          enterScene(true)
        }, 900)
      }}
      onContinue={() => {
        setTurn(2)
        setHistory(HISTORY)
        setWins(1)
        enterScene(false)
      }}
    />
  )
}
