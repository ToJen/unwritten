import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Terminal } from 'lucide-react';
import { Wordmark, TurnTally } from '../components/Wordmark';
import { Casebook, type Tab } from '../components/Casebook';
import { Inspector } from '../components/Inspector';
import { AudioControls } from '../components/AudioControls';
import { useGameAudio } from '../audio/useGameAudio';
import { play } from '../audio/sounds';
import type { Game } from '../hooks/useGame';
import type { PublicView } from '../game/types';

/** Gameplay screen — Direction B "Graphic Novel Thriller", from the Magic Patterns "B · Gameplay" frame. */

const OUTCOME: Record<string, { label: string; bad: boolean }> = {
  clever: { label: 'Clever', bad: false },
  plausible: { label: 'It worked', bad: false },
  risky: { label: 'Risky', bad: true },
  ineffective: { label: 'Wasted', bad: true },
  impossible: { label: 'Impossible', bad: true },
};

const FIRST = (n: string) => n.split(' ')[0].toLowerCase();

/** Who is "on panel" this turn: the first character named in the latest action/narrative, else by location. */
function focusCharacter(view: PublicView) {
  const s = view.state;
  const last = s.history.at(-1);
  const text = `${last?.action ?? ''} ${s.scene.description}`.toLowerCase();
  let best: { c: PublicView['characters'][number]; i: number } | null = null;
  for (const c of view.characters) {
    const i = text.indexOf(FIRST(c.name));
    if (i >= 0 && (!best || i < best.i)) best = { c, i };
  }
  if (best) return best.c;
  const byLoc: Record<string, string> = { reception: 'evelyn', lobby: 'evelyn', archive: 'arthur', corridor: 'arthur', entrance: 'marcus' };
  return view.characters.find((c) => c.id === byLoc[s.location]) ?? null;
}

/** Pull one line of quoted speech out of the narrative for the speech bubble. */
function splitSpeech(text: string) {
  const m = text.match(/[“"]([^”"]{6,140})[”"]/);
  const quote = m?.[1] ?? null;
  const rest = quote ? text.replace(m![0], '…').replace(/\s+…\s*/g, ' … ') : text;
  const sentences = rest.match(/[^.!?…]+[.!?…]+["”]?\s*/g) ?? [rest];
  const half = Math.ceil(sentences.length / 2);
  return { quote, a: sentences.slice(0, half).join('').trim(), b: sentences.slice(half).join('').trim() };
}

export function GameScreen({ game }: { game: Game }) {
  const view = game.view!;
  const s = view.state;
  const [draft, setDraft] = useState('');
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('evidence');
  const [inspector, setInspector] = useState(() => new URLSearchParams(location.search).has('inspector'));
  const last = s.history.at(-1);
  const writing = game.busy;
  const ended = s.status === 'ended';

  const focus = focusCharacter(view);
  const speech = useMemo(() => splitSpeech(s.scene.description), [s.scene.description]);
  const newClueName = last?.changes.find((c) => c.startsWith('Clue: '))?.slice(6);
  const newClue = newClueName ? view.clues.find((c) => c.name === newClueName) : undefined;
  const shownClue = newClue ?? [...view.clues].reverse().find((c) => c.asset) ?? view.clues.at(-1);
  const trustChange = focus ? last?.changes.find((c) => c.startsWith(focus.name) && c.includes('trust')) : undefined;
  const trustDelta = trustChange ? Number(trustChange.split('trust ')[1]) : 0;
  const outcome = last ? OUTCOME[last.valid ? last.category : 'impossible'] ?? OUTCOME.plausible : null;
  useGameAudio(view, writing, focus?.id ?? null, speech.quote);
  const toggleCasebook = (next: boolean) => {
    play(next ? 'CASEBOOK_OPEN' : 'CASEBOOK_CLOSE');
    setOpen(next);
  };
  const otherChanges = (last?.changes ?? []).filter((c) => c !== trustChange && !c.startsWith('Clue: '));

  const choose = (text: string, id?: string, type: 'suggested' | 'custom' = 'suggested') => {
    if (writing || ended) return;
    game.act({ type, id, text });
    if (type === 'custom') {
      play('ACTION_SUBMIT');
      setDraft('');
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === '`') setInspector((v) => !v);
      if (e.key.toLowerCase() === 'c') toggleCasebook(!open);
      const a = s.availableActions[Number(e.key) - 1];
      if (a) choose(a.label, a.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <main className="paper flex min-h-screen w-full flex-col gap-4 p-3 text-ink sm:p-5 lg:h-screen lg:min-h-[760px]">
      {/* Masthead */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-5">
          <button type="button" onClick={game.toTitle} aria-label="Back to title" className="hover:-rotate-1 transition-transform">
            <Wordmark />
          </button>
          <TurnTally turn={s.turn} max={s.maxTurns} ended={ended} />
        </div>
        <div className="flex items-stretch gap-2">
          <AudioControls replay />
          <button
            type="button"
            onClick={() => setInspector((v) => !v)}
            aria-label="Toggle game master inspector"
            title="Game master inspector (`)"
            className={`hidden w-10 items-center justify-center border-[3px] border-ink sm:flex ${inspector ? 'bg-ink text-bone' : 'bg-bone hover:bg-bone-2'}`}
          >
            <Terminal className="h-4 w-4" strokeWidth={2.5} />
          </button>
          <button
            type="button"
            data-testid="open-casebook"
            onClick={() => toggleCasebook(!open)}
            aria-expanded={open}
            className="flex items-center gap-3 border-[3px] border-ink bg-bone px-3 py-1.5 shadow-[4px_4px_0_#0b0b0c] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none"
          >
            <BookOpen className="h-4 w-4" strokeWidth={2.5} />
            <span className="font-display text-[15px] uppercase">Casebook</span>
            <span className="tag text-[11px]"><b className="text-blood">{view.clues.length}</b> clues</span>
            <span className="tag hidden text-[11px] sm:inline"><b className="text-blood">{view.items.length}</b> items</span>
            <span className="tag hidden text-[11px] sm:inline"><b className="text-blood">{view.facts.length}</b> facts</span>
          </button>
        </div>
      </header>

      {/* Panel grid */}
      <section className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(300px,30%)]">
        {/* Scene panel */}
        <div className="relative min-h-[34vh] overflow-hidden border-[3px] border-ink bg-ink sm:min-h-[46vh] lg:min-h-0" data-testid="scene-panel">
          <div key={view.location.asset ?? s.scene.asset} className="ink-wipe absolute inset-0">
            <img src={view.location.asset ?? s.scene.asset} alt="" className="drift h-full w-full object-cover" onError={(e) => ((e.target as HTMLImageElement).src = '/assets/locations/lobby.jpg')} />
          </div>
          <div className="pointer-events-none absolute inset-0 halftone opacity-40 mix-blend-multiply" />
          {s.version > 0 && !writing && <div key={`flip-${s.version}`} aria-hidden className="page-flip pointer-events-none absolute inset-0 z-20" />}

          <p className="absolute top-3 left-3 border-2 border-ink bg-bone px-2.5 py-1 tag text-[11px] text-ink shadow-[3px_3px_0_#0b0b0c]" data-testid="location">
            {view.location.name}. The Vesper Hotel.
          </p>

          {!writing && (
            <>
              <div key={`a-${s.version}`} className="ink-wipe absolute top-14 left-3 hidden sm:block max-w-[min(440px,58%)] border-2 border-ink bg-bone px-3.5 py-2.5 text-[15px] leading-snug font-medium text-ink shadow-[4px_4px_0_#0b0b0c] sm:text-[16px]" data-testid="narrative">
                {speech.a}
              </div>
              {speech.b && (
                <div key={`b-${s.version}`} className="ink-wipe absolute right-3 bottom-3 hidden sm:block max-w-[min(420px,55%)] border-2 border-bone bg-ink px-3.5 py-2.5 text-[15px] leading-snug font-medium text-bone shadow-[4px_4px_0_#e3170a] [animation-delay:.25s] sm:text-[16px]">
                  {speech.b}
                </div>
              )}
              {speech.quote && (
                <div key={`q-${s.version}`} className="stamp-in absolute bottom-24 hidden sm:block left-[12%] max-w-[320px] rounded-[50%] border-[3px] border-ink bg-bone px-7 py-4 text-center text-ink [transform:rotate(0)] sm:bottom-20" style={{ animationDelay: '.45s' }}>
                  {focus && <p className="tag text-[10px] text-blood">{focus.name}</p>}
                  <p className="text-[16px] font-bold leading-tight">“{speech.quote}”</p>
                  <span className="absolute -bottom-4 left-10 h-0 w-0 border-t-[18px] border-r-[12px] border-l-[4px] border-t-ink border-r-transparent border-l-transparent" />
                </div>
              )}
            </>
          )}

          {writing && (
            <div className="writing-sweep absolute inset-0 flex flex-col items-start justify-end bg-ink/70 p-6" role="status" aria-live="polite">
              <p className="tag text-blood">The game master is weighing your move</p>
              <p className="display mt-2 text-[44px] text-bone sm:text-[72px]">
                The story is<br />being written<span className="caret text-blood">_</span>
              </p>
            </div>
          )}
        </div>

        {!writing && (
          <div className="space-y-2 sm:hidden">
            <p className="border-2 border-ink bg-bone px-3 py-2 text-[15px] leading-snug font-medium shadow-[4px_4px_0_#0b0b0c]">{speech.a}</p>
            {speech.quote && <p className="border-2 border-ink bg-bone px-3 py-2 text-[15px] font-bold">{focus ? `${focus.name}: ` : ''}“{speech.quote}”</p>}
            {speech.b && <p className="border-2 border-bone bg-ink px-3 py-2 text-[15px] leading-snug font-medium text-bone">{speech.b}</p>}
          </div>
        )}

        {/* Right column: evidence + character */}
        <div className="grid min-h-0 grid-cols-2 gap-4 lg:grid-cols-1 lg:grid-rows-2">
          <div key={newClue ? `ev-${s.version}` : 'ev'} className={`relative min-h-[200px] overflow-hidden border-[3px] border-ink bg-bone ${newClue ? 'impact' : ''}`} data-testid="evidence-panel">
            {shownClue?.asset ? (
              <img key={`img-${shownClue.id}`} src={shownClue.asset} alt="" className="ink-wipe absolute inset-0 h-full w-full object-cover" />
            ) : (
              <div className="absolute inset-0 halftone" />
            )}
            <p className="absolute top-3 left-3 max-w-[75%] border-2 border-ink bg-bone px-2.5 py-1 text-[13px] leading-snug font-medium shadow-[3px_3px_0_#0b0b0c]">
              {shownClue ? shownClue.description : view.scenario.objective}
            </p>
            {newClue ? (
              <div key={`stamp-${newClue.id}`} className="stamp-in absolute right-3 bottom-4 border-[3px] border-ink bg-blood px-3 py-1.5 text-bone shadow-[4px_4px_0_#0b0b0c]" style={{ animationDelay: '.35s' }} data-testid="clue-found">
                <p className="tag text-[10px]">Evidence found</p>
                <p className="font-display text-[18px] uppercase leading-none">{newClue.name}</p>
              </div>
            ) : (
              shownClue && <p className="absolute right-3 bottom-3 bg-ink px-2 py-1 tag text-[10px] text-bone">Evidence · {shownClue.name}</p>
            )}
          </div>

          <div className="relative min-h-[200px] overflow-hidden border-[3px] border-ink bg-blood">
            {focus ? (
              <>
                <img key={focus.id} src={focus.portrait} alt={focus.name} className="ink-wipe absolute inset-0 h-full w-full object-cover object-[30%_30%] mix-blend-multiply grayscale contrast-125" />
                <div className="absolute inset-0 halftone opacity-50" />
                <div className="absolute bottom-0 left-0 bg-ink px-3 py-1.5 text-bone">
                  <p className="font-display text-[20px] uppercase leading-none">{focus.name}</p>
                  <p className="tag mt-0.5 text-[10px] text-bone-2">{focus.role} · trust {focus.trust}</p>
                </div>
                {trustDelta !== 0 && (
                  <div key={`t-${s.version}`} className="stamp-in absolute top-3 right-3 grid h-[86px] w-[86px] place-items-center bg-bone text-center text-ink [clip-path:polygon(50%_0,61%_25%,90%_12%,78%_40%,100%_55%,74%_64%,82%_95%,55%_78%,30%_100%,30%_70%,0_70%,22%_50%,4%_24%,35%_28%)]" style={{ animationDelay: '.55s' }} data-testid="trust-stamp">
                    <div>
                      <p className="font-display text-[24px] leading-none">{trustDelta > 0 ? `+${trustDelta}` : trustDelta}</p>
                      <p className="tag text-[9px]">trust</p>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="grid h-full place-items-center p-4 text-bone">
                <p className="display text-center text-[28px]">No one<br />is watching.<br /><span className="text-ink">Yet.</span></p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Title + choices */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-end">
        <div className="relative pt-6">
          {outcome && !writing && (
            <span key={`o-${s.version}`} className={`stamp stamp-in absolute top-0 left-1 text-[22px] ${outcome.bad ? 'text-blood' : 'text-ink'}`} data-testid="outcome-tag">
              {outcome.label}
            </span>
          )}
          <h1 key={s.scene.title} className={`display ink-wipe mt-4 [text-wrap:balance] ${s.scene.title.length > 22 ? 'text-[36px] sm:text-[48px] xl:text-[56px]' : 'text-[44px] sm:text-[64px] xl:text-[76px]'}`} data-testid="scene-title">
            {s.scene.title}
          </h1>
          {otherChanges.length > 0 && !writing && (
            <ul className="mt-3 flex flex-wrap gap-2" data-testid="changes">
              {otherChanges.map((c) => (
                <li key={c} className={`border-2 px-2 py-0.5 tag text-[11px] ${/trust -|Removed|World/.test(c) ? 'border-blood text-blood' : 'border-ink'}`}>
                  {c}
                </li>
              ))}
            </ul>
          )}
          {game.error && (
            <p className="mt-3 border-l-4 border-blood pl-3 text-[14px] font-medium" role="alert">{game.error}</p>
          )}
        </div>

        <div>
          {ended ? (
            <button
              type="button"
              onClick={game.showEnding}
              data-testid="see-ending"
              className="group flex w-full items-center justify-between border-[3px] border-ink bg-blood px-5 py-4 text-bone shadow-[6px_6px_0_#0b0b0c] transition-transform hover:-translate-y-1"
            >
              <span className="display text-[34px]">Dawn breaks</span>
              <span className="tag">See how it ends →</span>
            </button>
          ) : (
            <>
              <p className="tag mb-2 flex justify-between">
                <span>Next panel — {s.maxTurns - s.turn === 1 ? <b className="text-blood">last move</b> : `${s.maxTurns - s.turn} moves left`}</span>
                <span className="hidden text-smoke sm:inline">Press 1–3 · C casebook</span>
              </p>
              <ol className="space-y-2" data-testid="choices">
                {s.availableActions.map((c, i) => {
                  const chosen = writing && game.pendingAction === c.label;
                  return (
                    <li key={c.id + i}>
                      <button
                        type="button"
                        disabled={writing}
                        onPointerDown={() => !writing && play('ACTION_SELECT')}
                        onClick={() => choose(c.label, c.id)}
                        className={`press group relative flex w-full items-center gap-3 overflow-hidden border-[3px] border-ink px-3 py-2.5 text-left transition-[transform,box-shadow,background-color,color] duration-150 enabled:hover:-translate-x-1 enabled:hover:-rotate-[0.6deg] enabled:hover:bg-blood enabled:hover:text-bone enabled:hover:shadow-[6px_6px_0_#0b0b0c] disabled:cursor-not-allowed ${chosen ? 'bg-blood text-bone' : writing ? 'bg-bone opacity-40' : 'bg-bone'}`}
                      >
                        <span className={`font-display text-[22px] leading-none ${chosen ? 'text-bone' : 'text-blood group-hover:text-bone'}`}>{i + 1}</span>
                        <span className="text-[16px] font-bold leading-tight sm:text-[17px]">{c.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
              <form
                className="mt-2 flex items-center gap-2 border-[3px] border-dashed border-ink bg-bone px-3 focus-within:border-solid focus-within:border-blood"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (draft.trim()) choose(draft.trim(), undefined, 'custom');
                }}
              >
                <span className="font-display text-[20px] text-blood">?</span>
                <input
                  value={draft}
                  maxLength={280}
                  disabled={writing}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={writing && game.pendingAction && !s.availableActions.some((a) => a.label === game.pendingAction) ? game.pendingAction : 'Write your own move…'}
                  aria-label="Attempt your own action"
                  data-testid="custom-action"
                  className="h-11 min-w-0 flex-1 bg-transparent font-mono text-[15px] text-ink placeholder:text-smoke focus:outline-none disabled:cursor-not-allowed"
                />
                <button type="submit" disabled={!draft.trim() || writing} data-testid="attempt" className="font-display text-[14px] uppercase text-blood disabled:text-smoke">
                  Attempt
                </button>
              </form>
            </>
          )}
        </div>
      </section>

      <Casebook view={view} open={open} tab={tab} onClose={() => toggleCasebook(false)} onTab={(t) => { play('CASEBOOK_TAB_CHANGE'); setTab(t); }} />
      {inspector && <Inspector game={game} onClose={() => setInspector(false)} />}
    </main>
  );
}
