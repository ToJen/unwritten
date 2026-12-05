import React from 'react'

export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`font-sc text-[13px] font-semibold tracking-[0.5em] text-ivory ${className}`}>
      UNWRITTEN
    </span>
  )
}
