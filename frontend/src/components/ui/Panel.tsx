import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '../../lib/cn'

/** A white surface on the off-white ground: 1px edge, no shadow. */
export function Panel({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('ui-panel rounded-card border border-border bg-surface', className)} {...rest} />
}

export function PanelHeader({ title, aside, id }: { title: string; aside?: ReactNode; id?: string }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-4 px-5 pt-4">
      <h2 id={id} className="text-[16px] leading-6 font-semibold text-ink">
        {title}
      </h2>
      {aside ? <div className="flex items-center gap-2 text-small text-muted">{aside}</div> : null}
    </div>
  )
}
