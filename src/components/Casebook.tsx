import { X } from 'lucide-react';
import type { PublicView } from '../game/types';

/** In-game evidence board — Direction B. Shows only what the player has legitimately discovered. */
export type Tab = 'evidence' | 'people' | 'places' | 'history';

const TILT = ['-rotate-2', 'rotate-1', '-rotate-1', 'rotate-2', 'rotate-0', '-rotate-[1.5deg]'];

export function Casebook({ view, open, tab, onClose, onTab }: { view: PublicView; open: boolean; tab: Tab; onClose: () => void; onTab: (t: Tab) => void }) {
  if (!open) return null;
  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: 'evidence', label: 'Evidence', count: view.clues.length + view.items.length },
    { id: 'people', label: 'People', count: view.characters.length },
    { id: 'places', label: 'Places', count: view.knownLocations.length },
    { id: 'history', label: 'History', count: view.state.history.length },
  ];
  return (
    <>
      <div aria-hidden onClick={onClose} className="fixed inset-0 z-30 bg-ink/60" />
      <aside aria-label="Casebook" data-testid="casebook" className="paper-open fixed inset-y-0 right-0 z-40 flex w-full max-w-[560px] flex-col border-l-[4px] border-ink bg-ink text-bone">
        <div className="flex items-center justify-between px-5 pt-5">
          <h2 className="display text-[40px]">Casebook</h2>
          <button type="button" onClick={onClose} aria-label="Close casebook" className="grid h-10 w-10 place-items-center border-2 border-bone hover:bg-blood">
            <X className="h-5 w-5" strokeWidth={2.5} />
          </button>
        </div>
        <div role="tablist" className="mt-4 flex gap-1 px-5">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={t.id === tab}
              onClick={() => onTab(t.id)}
              className={`press flex-1 border-2 border-b-0 px-2 py-2 font-display text-[13px] uppercase transition-colors ${t.id === tab ? 'border-bone bg-bone text-ink' : 'border-bone/40 text-bone/70 hover:text-bone'}`}
            >
              {t.label} <span className={t.id === tab ? 'text-blood' : ''}>{t.count}</span>
            </button>
          ))}
        </div>
        <div className="paper min-h-0 flex-1 overflow-y-auto border-t-2 border-bone p-5 text-ink">
          {tab === 'evidence' && <Evidence view={view} />}
          {tab === 'people' && <People view={view} />}
          {tab === 'places' && <Places view={view} />}
          {tab === 'history' && <History view={view} />}
        </div>
      </aside>
    </>
  );
}

function Evidence({ view }: { view: PublicView }) {
  return (
    <div>
      <ul className="grid grid-cols-2 gap-5">
        {view.clues.map((c, i) => (
          <li key={c.id} style={{ animationDelay: `${120 + i * 70}ms` }} className={`snap-in relative border-[3px] border-ink bg-bone p-2 shadow-[4px_4px_0_#0b0b0c] ${TILT[i % TILT.length]}`}>
            <span className="absolute -top-2 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full border-2 border-ink bg-blood" />
            {c.asset ? <img src={c.asset} alt="" className="aspect-video w-full object-cover grayscale-[30%]" /> : <div className="halftone grid aspect-video w-full place-items-center bg-bone-2"><span className="font-display text-[28px] text-blood">?</span></div>}
            <p className="mt-1.5 font-display text-[14px] uppercase leading-tight">{c.name}</p>
            <p className="mt-0.5 text-[12px] leading-snug">{c.description}</p>
          </li>
        ))}
      </ul>
      {view.items.length > 0 && (
        <>
          <h3 className="display mt-8 text-[22px]">In your pockets</h3>
          <ul className="mt-2 space-y-2">
            {view.items.map((it) => (
              <li key={it.id} className="flex items-center gap-3 border-2 border-ink bg-bone p-2">
                {it.asset && <img src={it.asset} alt="" className="h-12 w-16 object-cover" />}
                <div>
                  <p className="font-display text-[14px] uppercase">{it.name}</p>
                  <p className="text-[12px]">{it.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      <h3 className="display mt-8 text-[22px]">What you know</h3>
      {view.facts.length === 0 ? (
        <p className="mt-2 font-mono text-[13px] text-smoke">Nothing certain yet.</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {view.facts.map((f) => (
            <li key={f.id} className="border-l-[6px] border-blood bg-bone px-3 py-2 font-mono text-[13px] leading-snug shadow-[3px_3px_0_#0b0b0c]">
              {f.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function People({ view }: { view: PublicView }) {
  return (
    <ul className="space-y-4">
      {view.characters.map((p) => {
        const low = p.trust < 30;
        return (
          <li key={p.id} className="flex border-[3px] border-ink bg-bone shadow-[4px_4px_0_#0b0b0c]" data-testid={`trust-${p.id}`} data-trust={p.trust}>
            <div className="w-28 shrink-0 overflow-hidden border-r-[3px] border-ink bg-blood">
              <img src={p.portrait} alt={p.name} className="h-full w-full scale-[1.5] object-cover object-[25%_30%] mix-blend-multiply grayscale contrast-125" />
            </div>
            <div className="min-w-0 flex-1 p-3">
              <p className="font-display text-[20px] uppercase leading-none">{p.name}</p>
              <p className="tag mt-1 text-[10px] text-smoke">{p.role}</p>
              <div className="mt-2 flex items-center gap-2" aria-label={`Trust ${p.trust} of 100`}>
                <span className="tag text-[10px]">Trust</span>
                <div className="relative h-3 flex-1 border-2 border-ink">
                  <div className={`absolute inset-y-0 left-0 transition-[width] duration-700 ${low ? 'bg-blood' : 'bg-ink'}`} style={{ width: `${p.trust}%` }} />
                </div>
                <span className="font-display text-[16px] tabular-nums">{p.trust}</span>
              </div>
              <p className="mt-2 text-[12px] leading-snug">{p.bio}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Places({ view }: { view: PublicView }) {
  return (
    <ul className="space-y-2">
      {view.knownLocations.map((l) => (
        <li key={l.id} className={`relative flex items-center justify-between border-[3px] border-ink px-3 py-2.5 ${l.current ? 'bg-ink text-bone' : 'bg-bone'}`}>
          <span className="font-display text-[16px] uppercase">{l.name}</span>
          {l.current ? (
            <span className="tag text-blood">You are here</span>
          ) : l.accessible ? (
            <span className="tag text-smoke">Open</span>
          ) : (
            <span className="stamp text-[13px] text-blood">Locked</span>
          )}
        </li>
      ))}
    </ul>
  );
}

function History({ view }: { view: PublicView }) {
  const entries = view.state.history;
  if (!entries.length) return <p className="font-mono text-[13px] text-smoke">Nothing yet. Your first move will be inked here.</p>;
  return (
    <ol className="grid grid-cols-2 gap-3">
      {entries.map((h) => {
        const bad = !h.valid || h.category === 'ineffective' || h.category === 'risky';
        return (
          <li key={h.turn} className="relative border-[3px] border-ink bg-bone p-3 shadow-[3px_3px_0_#0b0b0c]">
            <span className="absolute -top-3 -left-2 border-2 border-ink bg-ink px-1.5 font-display text-[14px] text-bone">{h.turn}</span>
            <p className="font-mono text-[12px] leading-snug text-smoke">“{h.action}”</p>
            <p className="mt-1.5 font-display text-[15px] uppercase leading-tight">{h.title}</p>
            <p className={`mt-1.5 tag text-[10px] ${bad ? 'text-blood' : ''}`}>{h.valid ? h.category : 'impossible'}</p>
          </li>
        );
      })}
    </ol>
  );
}
