import React from 'react'

/** The game master's loading state: one italic line and a thin travelling rule. */
export function WritingLoader({ className = '', label = 'The story is being written…' }: { className?: string; label?: string }) {
  return (
    <div role="status" aria-live="polite" className={`flex flex-col items-start ${className}`}>
      <p className="font-display text-[22px] text-ivory-dim italic sm:text-[24px]">{label}</p>
      <div className="mt-5 h-px w-full max-w-[320px] overflow-hidden bg-ivory/10">
        <div className="animate-writing h-full w-1/3 bg-amber" />
      </div>
    </div>
  )
}
