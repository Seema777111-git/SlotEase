import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

/** Loading: a flat grey bar at the real size of the value it stands for. No shimmer. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn('block rounded-[4px] bg-raised', className)} />
}

/** Empty: the frame stays; one sentence and, when there is one, the next step. */
export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex min-h-[38px] flex-wrap items-center justify-between gap-3 rounded-[8px] border border-dashed border-control px-4 py-3 text-body text-muted">
      <span>{children}</span>
      {action}
    </div>
  )
}

/** Error: inside the block that failed, with what failed and a retry. */
export function ErrorBlock({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-[8px] bg-[var(--pill-negative-bg)] px-4 py-3 text-body">
      <svg aria-hidden viewBox="0 0 16 16" className="size-4 flex-none text-negative">
        <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M8 4.5v4M8 11h.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <span className="text-[var(--pill-negative-ink)]">{message}</span>
      {onRetry ? (
        <button type="button" onClick={onRetry} className="ml-auto font-medium text-[var(--pill-negative-ink)] underline-offset-2 hover:underline">
          Try again
        </button>
      ) : null}
    </div>
  )
}
