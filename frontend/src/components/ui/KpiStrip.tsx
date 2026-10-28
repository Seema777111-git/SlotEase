import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export interface Kpi {
  label: string
  value: ReactNode
  caption?: ReactNode
  tone?: 'default' | 'negative'
}

const TINTS = ['#eeedff', '#ffe9dc', '#ddf3e6', '#fde3f0', '#e0f0fb', '#fff4d6']

/** Figures as pastel fields: label over value, no icons, no sparklines. */
export function KpiStrip({ items, className }: { items: Kpi[]; className?: string }) {
  return (
    <dl
      className={cn('grid grid-cols-2 gap-3 sm:[grid-template-columns:repeat(var(--kpi-cols),minmax(0,1fr))] sm:gap-3.5', className)}
      style={{ ['--kpi-cols' as string]: Math.min(items.length, 6) }}
    >
      {items.map((k, i) => (
        <div key={k.label} className="flex flex-col gap-1 rounded-[18px] px-[18px] py-4" style={{ background: TINTS[i % TINTS.length] }}>
          <dt className="text-[13px] font-semibold text-[#3d3d52]">{k.label}</dt>
          <dd className={cn('num text-kpi font-bold tracking-[-0.02em]', k.tone === 'negative' ? 'text-[#b4380e]' : 'text-ink')}>{k.value}</dd>
          {k.caption ? <dd className="text-[12px] text-[#4b4b63]">{k.caption}</dd> : null}
        </div>
      ))}
    </dl>
  )
}
