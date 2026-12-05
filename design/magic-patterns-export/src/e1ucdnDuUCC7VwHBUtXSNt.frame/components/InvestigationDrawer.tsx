import React from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { X } from 'lucide-react'

import { CLUES, HISTORY, INVENTORY, PEOPLE, type HistoryEntry } from '../../shared/unwritten/story'

const TABS = [
  { id: 'clues', label: 'clues', count: CLUES.length },
  { id: 'inventory', label: 'inventory', count: INVENTORY.length },
  { id: 'people', label: 'people', count: PEOPLE.length },
  { id: 'history', label: 'history', count: null },
]

type Props = {
  open: boolean
  tab: string
  history?: HistoryEntry[]
  onClose: () => void
  onTab: (tab: string) => void
}

export function InvestigationDrawer({ open, tab, history = HISTORY, onClose, onTab }: Props) {
  const reduce = useReducedMotion()
  return (
    <AnimatePresence initial={false}>
      {open && (
        <>
          <motion.div
            key="scrim"
            aria-hidden
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="fixed inset-0 z-30 bg-ink/70 lg:hidden"
          />
          <motion.aside
            key="drawer"
            aria-label="Casebook"
            initial={reduce ? { opacity: 0 } : { x: 24, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { x: 24, opacity: 0 }}
            transition={{ duration: 0.26, ease: [0.23, 1, 0.32, 1] }}
            className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[420px] flex-col border-l border-hair bg-ink-2 lg:sticky lg:top-0 lg:h-screen lg:w-[400px] lg:shrink-0"
          >
            <div className="flex items-center justify-between px-6 pt-6 pb-4">
              <h2 className="font-display text-[28px] font-medium">Casebook</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close casebook"
                className="-mr-2 flex h-10 w-10 items-center justify-center text-ivory-dim transition-colors duration-150 ease-out hover:text-ivory focus-visible:outline focus-visible:outline-1 focus-visible:outline-amber"
              >
                <X className="h-5 w-5" strokeWidth={1.25} />
              </button>
            </div>

            <div role="tablist" className="flex border-b border-hair px-6">
              {TABS.map((t) => {
                const active = t.id === tab
                return (
                  <button
                    key={t.id}
                    role="tab"
                    aria-selected={active}
                    onClick={() => onTab(t.id)}
                    className={`relative -mb-px flex flex-1 items-baseline justify-center gap-1.5 border-b py-3 whitespace-nowrap transition-colors duration-150 ease-out ${
                      active ? 'border-amber text-ivory' : 'border-transparent text-ivory-faint hover:text-ivory-dim'
                    }`}
                  >
                    <span className="label-sc text-[14px] tracking-[0.12em]">{t.label}</span>
                    {t.count !== null && <span className="font-display text-[13px] text-amber tabular-nums">{t.count}</span>}
                  </button>
                )
              })}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
              {tab === 'clues' && <Clues />}
              {tab === 'inventory' && <Inventory />}
              {tab === 'people' && <People />}
              {tab === 'history' && <History entries={history} />}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}

function Clues() {
  return (
    <ul className="divide-y divide-hair">
      {CLUES.map((c) => (
        <li key={c.id} className="py-4 first:pt-0">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="font-display text-[20px] leading-tight">{c.title}</h3>
            <span className="shrink-0 text-[11px] text-ivory-faint tabular-nums">Turn {c.turn}</span>
          </div>
          <p className="mt-1.5 text-[13px] leading-[1.6] text-ivory-dim">{c.note}</p>
          {c.key && <p className="label-sc mt-2 text-[12px] text-amber">key evidence</p>}
        </li>
      ))}
    </ul>
  )
}

function Inventory() {
  return (
    <ul className="divide-y divide-hair">
      {INVENTORY.map((it) => (
        <li key={it.id} className="py-4 first:pt-0">
          <h3 className="font-display text-[20px] leading-tight">{it.name}</h3>
          <p className="mt-1.5 text-[13px] leading-[1.6] text-ivory-dim">{it.detail}</p>
        </li>
      ))}
    </ul>
  )
}

function People() {
  return (
    <ul className="divide-y divide-hair">
      {PEOPLE.map((p) => {
        const missing = p.trust === 0
        return (
          <li key={p.id} className="flex gap-4 py-4 first:pt-0">
            <div className="h-[72px] w-[60px] shrink-0 overflow-hidden bg-ink-3">
              <img
                src={p.portrait}
                alt={p.name}
                className={`h-full w-full scale-[1.3] object-cover object-[50%_30%] ${missing ? 'opacity-50 grayscale' : ''}`}
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="truncate font-display text-[20px] leading-tight">{p.name}</h3>
              </div>
              <p className="text-[12px] text-ivory-faint">{p.role}</p>
              {!missing && (
                <div className="mt-2 flex items-center gap-2" aria-label={`Trust ${p.trust} of 5`}>
                  <span className="label-sc text-[11px] text-ivory-faint">trust</span>
                  <div className="flex gap-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <span
                        key={i}
                        className={`h-[3px] w-4 ${i < p.trust ? (p.trust <= 1 ? 'bg-burgundy-bright' : 'bg-amber') : 'bg-ivory/15'}`}
                      />
                    ))}
                  </div>
                </div>
              )}
              <p className="mt-2 text-[13px] leading-[1.55] text-ivory-dim">{p.note}</p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function History({ entries }: { entries: HistoryEntry[] }) {
  if (entries.length === 0) {
    return <p className="font-display text-[19px] text-ivory-faint italic">Nothing yet. Your first choice will be written here.</p>
  }
  return (
    <ol className="relative">
      {entries.map((h, i) => (
        <li key={i} className="relative grid grid-cols-[2.25rem_1fr] gap-x-2 pb-6 last:pb-0">
          <span className="font-display text-[22px] leading-none text-amber italic tabular-nums">{h.turn}</span>
          <div className="min-w-0 border-l border-hair pl-4">
            <p className="font-display text-[19px] leading-snug">{h.action}</p>
            <p className="mt-1.5 text-[13px] leading-[1.6] text-ivory-dim">{h.consequence}</p>
            {h.result !== 'neutral' && (
              <p className={`label-sc mt-2 text-[12px] ${h.result === 'success' ? 'text-amber' : 'text-burgundy-bright'}`}>
                {h.result === 'success' ? 'it worked' : 'it cost you'}
              </p>
            )}
          </div>
        </li>
      ))}
    </ol>
  )
}
