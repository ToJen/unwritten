import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import type { PublicView } from '../game/types';

/** Investigation drawer, adapted from the Magic Patterns "InvestigationDrawer"; shows only legitimately discovered information. */
export type Tab = 'clues' | 'inventory' | 'people' | 'history';

export function Casebook({ view, open, tab, onClose, onTab }: { view: PublicView; open: boolean; tab: Tab; onClose: () => void; onTab: (t: Tab) => void }) {
  const reduce = useReducedMotion();
  const tabs: { id: Tab; label: string; count: number | null }[] = [
    { id: 'clues', label: 'clues', count: view.clues.length + view.facts.length },
    { id: 'inventory', label: 'inventory', count: view.items.length },
    { id: 'people', label: 'people', count: view.characters.length },
    { id: 'history', label: 'history', count: view.state.history.length },
  ];
  return (
    <AnimatePresence initial={false}>
      {open && (
        <>
          <motion.div key="scrim" aria-hidden onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="fixed inset-0 z-30 bg-ink/70 lg:hidden" />
          <motion.aside
            key="drawer"
            aria-label="Casebook"
            data-testid="casebook"
            initial={reduce ? { opacity: 0 } : { x: 24, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { x: 24, opacity: 0 }}
            transition={{ duration: 0.26, ease: [0.23, 1, 0.32, 1] }}
            className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[420px] flex-col border-l border-hair bg-ink-2 lg:sticky lg:top-0 lg:h-screen lg:w-[400px] lg:shrink-0"
          >
            <div className="flex items-center justify-between px-6 pt-6 pb-4">
              <h2 className="font-display text-[28px] font-medium">Casebook</h2>
              <button type="button" onClick={onClose} aria-label="Close casebook" className="-mr-2 flex h-10 w-10 items-center justify-center text-ivory-dim transition-colors hover:text-ivory focus-visible:outline focus-visible:outline-1 focus-visible:outline-amber">
                <X className="h-5 w-5" strokeWidth={1.25} />
              </button>
            </div>
            <div role="tablist" className="flex border-b border-hair px-6">
              {tabs.map((t) => {
                const active = t.id === tab;
                return (
                  <button
                    key={t.id}
                    role="tab"
                    aria-selected={active}
                    onClick={() => onTab(t.id)}
                    className={`relative -mb-px flex flex-1 items-baseline justify-center gap-1.5 border-b py-3 whitespace-nowrap transition-colors ${active ? 'border-amber text-ivory' : 'border-transparent text-ivory-faint hover:text-ivory-dim'}`}
                  >
                    <span className="label-sc text-[14px] tracking-[0.12em]">{t.label}</span>
                    {t.count !== null && <span className="font-display text-[13px] text-amber tabular-nums">{t.count}</span>}
                  </button>
                );
              })}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
              {tab === 'clues' && <Clues view={view} />}
              {tab === 'inventory' && <Inventory view={view} />}
              {tab === 'people' && <People view={view} />}
              {tab === 'history' && <History view={view} />}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

const Empty = ({ children }: { children: string }) => <p className="font-display text-[19px] text-ivory-faint italic">{children}</p>;

function Clues({ view }: { view: PublicView }) {
  return (
    <div>
      <ul className="divide-y divide-hair">
        {view.clues.map((c) => (
          <li key={c.id} className="flex gap-4 py-4 first:pt-0">
            {c.asset && <img src={c.asset} alt="" className="h-14 w-20 shrink-0 object-cover opacity-90" />}
            <div className="min-w-0">
              <h3 className="font-display text-[20px] leading-tight">{c.name}</h3>
              <p className="mt-1.5 text-[13px] leading-[1.6] text-ivory-dim">{c.description}</p>
            </div>
          </li>
        ))}
      </ul>
      <h3 className="label-sc mt-8 border-b border-hair pb-2 text-[13px] text-ivory-faint">what you know</h3>
      {view.facts.length === 0 ? (
        <p className="mt-3 text-[13px] text-ivory-faint italic">Nothing certain yet.</p>
      ) : (
        <ul className="mt-2 space-y-3">
          {view.facts.map((f) => (
            <li key={f.id} className="border-l-2 border-amber pl-3 font-display text-[18px] leading-snug">
              {f.text}
            </li>
          ))}
        </ul>
      )}
      <h3 className="label-sc mt-8 border-b border-hair pb-2 text-[13px] text-ivory-faint">places</h3>
      <ul className="mt-2 space-y-1.5">
        {view.knownLocations.map((l) => (
          <li key={l.id} className="flex items-baseline justify-between text-[13px]">
            <span className={l.current ? 'text-amber' : 'text-ivory-dim'}>{l.name}</span>
            <span className="text-ivory-faint">{l.current ? 'you are here' : l.accessible ? 'open' : 'locked'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Inventory({ view }: { view: PublicView }) {
  if (!view.items.length) return <Empty>Your pockets are empty.</Empty>;
  return (
    <ul className="divide-y divide-hair">
      {view.items.map((it) => (
        <li key={it.id} className="flex gap-4 py-4 first:pt-0">
          {it.asset && <img src={it.asset} alt="" className="h-14 w-20 shrink-0 object-cover" />}
          <div>
            <h3 className="font-display text-[20px] leading-tight">{it.name}</h3>
            <p className="mt-1.5 text-[13px] leading-[1.6] text-ivory-dim">{it.description}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function People({ view }: { view: PublicView }) {
  return (
    <ul className="divide-y divide-hair">
      {view.characters.map((p) => {
        const low = p.trust < 30;
        return (
          <li key={p.id} className="flex gap-4 py-4 first:pt-0" data-testid={`trust-${p.id}`} data-trust={p.trust}>
            <div className="h-[84px] w-[68px] shrink-0 overflow-hidden bg-ink-3">
              <img src={p.portrait} alt={p.name} className="h-full w-full scale-[1.6] object-cover object-[60%_30%]" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="truncate font-display text-[20px] leading-tight">{p.name}</h3>
              <p className="text-[12px] text-ivory-faint">{p.role}</p>
              <div className="mt-2 flex items-center gap-2" aria-label={`Trust ${p.trust} of 100`}>
                <span className="label-sc text-[11px] text-ivory-faint">trust</span>
                <div className="relative h-[3px] w-28 bg-ivory/15">
                  <motion.div className={`absolute inset-y-0 left-0 ${low ? 'bg-burgundy-bright' : 'bg-amber'}`} initial={false} animate={{ width: `${p.trust}%` }} transition={{ duration: 0.6 }} />
                </div>
                <span className="font-display text-[14px] text-ivory-dim tabular-nums">{p.trust}</span>
              </div>
              <p className="mt-2 text-[13px] leading-[1.55] text-ivory-dim">{p.bio}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function History({ view }: { view: PublicView }) {
  const entries = view.state.history;
  if (!entries.length) return <Empty>Nothing yet. Your first choice will be written here.</Empty>;
  return (
    <ol>
      {entries.map((h) => (
        <li key={h.turn} className="grid grid-cols-[2.25rem_1fr] gap-x-2 pb-6 last:pb-0">
          <span className="font-display text-[22px] leading-none text-amber italic tabular-nums">{h.turn}</span>
          <div className="min-w-0 border-l border-hair pl-4">
            <p className="font-display text-[19px] leading-snug">{h.action}</p>
            <p className="mt-1 text-[13px] font-medium text-ivory">{h.title}</p>
            <p className="mt-1 text-[13px] leading-[1.6] text-ivory-dim">{h.description}</p>
            <p className={`label-sc mt-2 text-[12px] ${!h.valid || h.category === 'ineffective' ? 'text-burgundy-bright' : 'text-amber'}`}>{h.valid ? h.category : 'impossible'}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
