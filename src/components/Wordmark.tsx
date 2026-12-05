/** UNWRITTEN wordmark: heavy ink letters, "WRITTEN" crossed out by a red edit stroke. */
export function Wordmark({ size = 'sm', inverted = false }: { size?: 'sm' | 'lg'; inverted?: boolean }) {
  const lg = size === 'lg';
  return (
    <span className={`relative inline-flex items-baseline font-display uppercase leading-none ${lg ? 'text-[64px] sm:text-[104px]' : 'text-[22px]'} ${inverted ? 'text-bone' : 'text-ink'}`} aria-label="Unwritten">
      <span>UN</span>
      <span className="relative">
        WRITTEN
        <span aria-hidden className={`absolute left-[-3%] right-[-4%] top-[46%] bg-blood ${lg ? 'h-[12px] sm:h-[16px]' : 'h-[4px]'} -rotate-[4deg]`} />
      </span>
    </span>
  );
}

/** Five inked tally boxes for the turn counter. */
export function TurnTally({ turn, max, ended, dark = false }: { turn: number; max: number; ended: boolean; dark?: boolean }) {
  const current = Math.min(turn + 1, max);
  const edge = dark ? 'border-bone' : 'border-ink';
  return (
    <div className="flex items-center gap-3" aria-label={ended ? 'Dawn' : `Turn ${current} of ${max}`} data-testid="turns">
      <div className="flex gap-1">
        {Array.from({ length: max }).map((_, i) => (
          <span
            key={i}
            className={`h-4 w-6 border-2 transition-colors duration-500 ${edge} ${i < turn ? (dark ? 'bg-bone' : 'bg-ink') : i === turn && !ended ? 'bg-blood' : 'bg-transparent'}`}
          />
        ))}
      </div>
      <span className={`tag ${dark ? 'text-bone' : 'text-ink'}`}>{ended ? 'Dawn' : `Page ${current} of ${max}`}</span>
    </div>
  );
}
