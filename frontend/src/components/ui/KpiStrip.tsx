import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export interface Kpi {
  label: string
  value: ReactNode
  caption?: ReactNode
  tone?: 'default' | 'negative'
}

/** One container split by 1px dividers; label over value, no icons, no sparklines. */
export function KpiStrip({ items, className }: { items: Kpi[]; className?: string }) {
  return (
    <dl
      className={cn(
        'grid rounded-card border border-border bg-surface',
        'grid-cols-2 sm:[grid-template-columns:repeat(var(--kpi-cols),minmax(0,1fr))]',
        items.length % 2 === 1 && '[&>div:last-child]:col-span-2 sm:[&>div:last-child]:col-span-1',
        className,
      )}
      style={{ ['--kpi-cols' as string]: items.length }}
    >
      {items.map((k, i) => (
        <div
          key={k.label}
          className={cn(
            'flex flex-col gap-1 px-5 py-4',
            'border-border max-sm:[&:nth-child(n+3)]:border-t sm:[&:not(:first-child)]:border-l',
            i % 2 === 1 && 'max-sm:border-l',
          )}
        >
          <dt className="text-body text-muted">{k.label}</dt>
          <dd className={cn('num text-kpi font-medium', k.tone === 'negative' ? 'text-negative' : 'text-ink')}>
            {k.value}
          </dd>
          {k.caption ? <dd className="text-small text-muted">{k.caption}</dd> : null}
        </div>
      ))}
    </dl>
  )
}
