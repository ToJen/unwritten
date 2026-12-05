import { useEffect, useRef } from 'react';
import { Wordmark } from '../components/Wordmark';
import { AudioControls } from '../components/AudioControls';
import type { Game } from '../hooks/useGame';

/** Title screen — Direction B, from the Magic Patterns "B · Title" frame, with Weave key art. */
export function TitleScreen({ game }: { game: Game }) {
  const save = game.saved?.view;
  const hasSave = !!save && save.state.status === 'playing';
  const ended = !!save && save.state.status === 'ended';
  const firstBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => firstBtn.current?.focus(), []);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const btns = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
    const i = btns.indexOf(document.activeElement as HTMLButtonElement);
    btns[(i + (e.key === 'ArrowDown' ? 1 : btns.length - 1)) % btns.length]?.focus();
    e.preventDefault();
  };

  return (
    <main className="paper grid min-h-screen w-full grid-cols-1 gap-4 p-3 text-ink sm:p-5 lg:h-screen lg:grid-cols-[minmax(0,1fr)_340px]">
      {/* Key art panel */}
      <section className="relative min-h-[70vh] overflow-hidden border-[3px] border-ink bg-ink lg:min-h-0">
        <img src="/assets/art/keyart.jpg" alt="Evelyn, Marcus and Arthur before the Vesper Hotel in a storm" className="drift absolute inset-0 h-full w-full object-cover object-[70%_center]" />
        <div className="flash pointer-events-none absolute inset-0" />
        <div className="absolute inset-y-0 left-0 w-[58%] bg-gradient-to-r from-ink via-ink/85 to-transparent" />
        <div className="absolute top-0 inset-x-0 flex items-center justify-between border-b-[3px] border-ink bg-bone px-4 py-2.5">
          <Wordmark />
          <p className="tag text-right text-[11px] leading-tight">Case no. 01<br />A mystery in five turns</p>
        </div>
        <div className="absolute bottom-6 left-5 sm:bottom-10 sm:left-8">
          <h1 className="display ink-wipe text-[72px] text-bone sm:text-[124px] xl:text-[150px]">
            The<br />Last<br /><span className="text-blood">Guest</span>
          </h1>
          <p className="mt-5 max-w-[380px] border-2 border-ink bg-bone px-3.5 py-2.5 text-[14px] leading-snug font-medium shadow-[4px_4px_0_#e3170a]">
            A storm seals the Vesper Hotel. Your friend Nora checked in tonight. By midnight, no one remembers her. Five turns to find her.
          </p>
        </div>
      </section>

      {/* Menu column */}
      <nav className="flex flex-col gap-3" onKeyDown={onKey} aria-label="Main menu">
        <button
          ref={firstBtn}
          type="button"
          onClick={hasSave ? game.resume : () => !game.busy && game.begin()}
          disabled={game.busy}
          data-testid={hasSave ? 'continue' : 'begin'}
          className="press group relative flex min-h-[150px] flex-1 flex-col justify-end border-[3px] border-ink bg-blood p-4 text-left text-bone shadow-[6px_6px_0_#0b0b0c] outline-none transition-transform hover:-translate-y-1 focus-visible:-translate-y-1 focus-visible:ring-4 focus-visible:ring-ink disabled:cursor-wait"
        >
          <span className="tag text-[11px]">{hasSave ? `Turn ${save!.state.turn + 1} · ${save!.location.name}` : 'New case'}</span>
          <span className="display text-[46px]">{game.busy ? 'Opening…' : hasSave ? 'Continue' : 'Play'}</span>
        </button>
        {hasSave && (
          <button
            type="button"
            onClick={() => !game.busy && game.begin()}
            disabled={game.busy}
            data-testid="begin"
            className="flex min-h-[110px] flex-col justify-end border-[3px] border-ink bg-bone p-4 text-left outline-none transition-[transform,background-color,color] hover:-translate-y-1 hover:bg-ink hover:text-bone focus-visible:bg-ink focus-visible:text-bone"
          >
            <span className="tag text-[11px] text-smoke">Abandon turn {save!.state.turn + 1}</span>
            <span className="display text-[30px]">New story</span>
          </button>
        )}
        {ended && (
          <button
            type="button"
            onClick={game.resume}
            data-testid="continue"
            className="flex min-h-[110px] flex-col justify-end border-[3px] border-ink bg-bone p-4 text-left outline-none transition-[transform,background-color,color] hover:-translate-y-1 hover:bg-ink hover:text-bone focus-visible:bg-ink focus-visible:text-bone"
          >
            <span className="tag text-[11px] text-smoke">Last night ended</span>
            <span className="display text-[30px]">{save!.state.ending?.title}</span>
          </button>
        )}
        <div className="mt-auto border-[3px] border-ink bg-ink p-4 text-bone">
          <p className="tag text-[10px] text-bone-2">Game master</p>
          <p className="mt-1 font-mono text-[12px] leading-snug">{game.health ? game.health.default : 'connecting…'}</p>
          {game.error && <p className="mt-2 text-[12px] text-blood">{game.error}</p>}
          <div className="mt-3 flex items-center justify-between">
            <p className="tag text-[10px] text-bone-2">↵ select · ↑↓ move · M mute</p>
            <AudioControls dark />
          </div>
        </div>
      </nav>
    </main>
  );
}
