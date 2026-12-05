import { MessageSquare, MessageSquareOff, Volume2, VolumeX, RotateCcw } from 'lucide-react';
import { audio } from '../audio/engine';
import { useAudioSettings } from '../audio/useGameAudio';
import { replayLast, stopVoice } from '../audio/voice';

/** Compact ink-styled audio controls: master, dialogue, volume, replay line. */
export function AudioControls({ dark = false, replay = false }: { dark?: boolean; replay?: boolean }) {
  const s = useAudioSettings();
  const box = `grid h-10 w-10 place-items-center border-[3px] transition-colors ${dark ? 'border-bone' : 'border-ink'}`;
  const on = dark ? 'bg-bone text-ink' : 'bg-bone hover:bg-bone-2';
  const off = 'bg-blood text-bone';
  return (
    <div className="flex items-stretch gap-1.5" data-testid="audio-controls">
      <button
        type="button"
        aria-label={s.master ? 'Mute all sound' : 'Turn sound on'}
        aria-pressed={!s.master}
        title={s.master ? 'Mute (M)' : 'Sound on (M)'}
        data-testid="mute"
        onClick={() => {
          if (s.master) stopVoice();
          audio.update({ master: !s.master });
        }}
        className={`${box} ${s.master ? on : off}`}
      >
        {s.master ? <Volume2 className="h-4 w-4" strokeWidth={2.5} /> : <VolumeX className="h-4 w-4" strokeWidth={2.5} />}
      </button>
      <label className={`hidden items-center border-[3px] px-2 lg:flex ${dark ? 'border-bone' : 'border-ink bg-bone'}`} title="Volume">
        <span className="sr-only">Volume</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={s.volume}
          disabled={!s.master}
          onChange={(e) => audio.update({ volume: Number(e.target.value) })}
          className="h-1 w-20 cursor-pointer accent-[#e3170a] disabled:opacity-40"
          data-testid="volume"
        />
      </label>
      <button
        type="button"
        aria-label={s.dialogue ? 'Turn character voices off' : 'Turn character voices on'}
        aria-pressed={!s.dialogue}
        title={s.dialogue ? 'Voices on' : 'Voices off'}
        data-testid="dialogue-toggle"
        onClick={() => {
          if (s.dialogue) stopVoice();
          audio.update({ dialogue: !s.dialogue });
        }}
        className={`${box} ${s.dialogue && s.master ? on : off}`}
      >
        {s.dialogue ? <MessageSquare className="h-4 w-4" strokeWidth={2.5} /> : <MessageSquareOff className="h-4 w-4" strokeWidth={2.5} />}
      </button>
      {replay && (
        <button type="button" aria-label="Replay last spoken line" title="Replay line" onClick={replayLast} disabled={!s.master || !s.dialogue} className={`${box} ${on} disabled:opacity-40`} data-testid="replay-line">
          <RotateCcw className="h-4 w-4" strokeWidth={2.5} />
        </button>
      )}
    </div>
  );
}
