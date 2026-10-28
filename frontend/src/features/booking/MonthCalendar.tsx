import { useMemo, useState } from 'react'
import { cn } from '../../lib/cn'

const HEADS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']

const utc = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}
const iso = (d: Date) => d.toISOString().slice(0, 10)
const label = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', ...o }).format(d)

/**
 * A month at a time, Sunday first. Days outside the booking window are faded, closed days are
 * crossed out; both can't be picked. `isOpen` gets the backend weekday (0 = Monday).
 */
export function MonthCalendar({
  today,
  lastDay,
  value,
  isOpen,
  onChange,
}: {
  today: string
  lastDay: string
  value: string
  isOpen: (isoDate: string, weekday: number) => boolean
  onChange: (isoDate: string) => void
}) {
  const [month, setMonth] = useState(() => value.slice(0, 7)) // YYYY-MM
  const first = utc(`${month}-01`)
  const canBack = month > today.slice(0, 7)
  const canNext = month < lastDay.slice(0, 7)

  const cells = useMemo(() => {
    const first = utc(`${month}-01`)
    const lead = first.getUTCDay()
    const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
    return [
      ...Array.from({ length: lead }, () => null),
      ...Array.from({ length: count }, (_, i) => new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), i + 1))),
    ]
  }, [month])

  const step = (by: number) => {
    const d = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + by, 1))
    setMonth(iso(d).slice(0, 7))
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => step(-1)} disabled={!canBack} aria-label="Previous month" className="bk-month-btn">
          ‹
        </button>
        <p className="text-[16px] font-bold" aria-live="polite">{label(first, { month: 'long', year: 'numeric' })}</p>
        <button type="button" onClick={() => step(1)} disabled={!canNext} aria-label="Next month" className="bk-month-btn">
          ›
        </button>
      </div>
      <div role="radiogroup" aria-label="Day" className="grid grid-cols-7 gap-1 text-center">
        {HEADS.map((h) => (
          <span key={h} aria-hidden className="py-1.5 text-[11px] font-bold text-[#5e5e74]">{h}</span>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={`b${i}`} />
          const key = iso(d)
          const inWindow = key >= today && key <= lastDay
          const open = inWindow && isOpen(key, (d.getUTCDay() + 6) % 7)
          const selected = key === value
          const closed = inWindow && !open
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`${label(d, { weekday: 'long', day: 'numeric', month: 'long' })}${closed ? ', closed' : !inWindow ? ', not bookable' : ''}`}
              disabled={!open}
              onClick={() => onChange(key)}
              className={cn(
                'bk-day',
                selected ? 'bk-day-on' : open ? 'bk-day-open' : closed ? 'bk-day-closed' : 'bk-day-out',
                key === today && !selected && 'bk-day-today',
              )}
            >
              {d.getUTCDate()}
            </button>
          )
        })}
      </div>
    </div>
  )
}
