import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../api/auth'
import { useAppointments, useWorkingHours, type Appointment } from '../../api/owner'
import { Button } from '../../components/ui/Button'
import { Icon } from '../../components/ui/Icon'
import { Panel } from '../../components/ui/Panel'
import { ErrorBlock, Skeleton } from '../../components/ui/States'
import { cn } from '../../lib/cn'
import { formatMoney, formatTime } from '../../lib/format'
import { nextDays, shortDate, todayIn } from '../booking/dates'
import { PageTitle } from './PageTitle'

/** Same marks as the timeline: the brand hue only on what is still to happen. */
const MARK: Record<Appointment['status'], string> = {
  booked: 'bg-accent-track text-accent-ink font-semibold',
  completed: 'bg-[var(--pill-positive-bg)] text-[var(--pill-positive-ink)]',
  no_show: 'bg-surface text-[var(--pill-negative-ink)] ring-1 ring-inset ring-negative',
  cancelled: 'text-muted line-through decoration-control outline-1 outline-dashed -outline-offset-1 outline-control',
}

function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

function mondayOf(iso: string): string {
  return addDays(iso, -nextDays(iso, 1)[0].weekday)
}

export default function WeekPage() {
  const { business } = useAuth()
  const tz = business!.timezone
  const today = todayIn(tz)
  const [start, setStart] = useState(() => mondayOf(today))
  const days = nextDays(start, 7)
  const end = days[6].iso
  const list = useAppointments(start, end)
  const hours = useWorkingHours()

  const byDay = new Map<string, Appointment[]>()
  for (const a of list.data?.appointments ?? []) {
    const iso = todayIn(tz, new Date(a.start_time))
    byDay.set(iso, [...(byDay.get(iso) ?? []), a])
  }
  const busiest = days.reduce((best, d) => {
    const n = (byDay.get(d.iso) ?? []).filter((a) => a.status !== 'cancelled').length
    return n > best.n ? { iso: d.iso, n } : best
  }, { iso: '', n: 0 })

  return (
    <div className="mx-auto flex max-w-[1240px] flex-col gap-6">
      <PageTitle
        title="Week"
        lead={
          list.data ? (
            <>
              {shortDate(start)} – {shortDate(end)} · {list.data.summary.bookings} bookings · Est. {formatMoney(list.data.summary.estimated_revenue)}
              {busiest.n ? ` · busiest ${shortDate(busiest.iso).split(' ')[0]}` : ''}
            </>
          ) : (
            `${shortDate(start)} – ${shortDate(end)}`
          )
        }
        actions={
          <>
            <Button variant="secondary" size="sm" aria-label="Previous week" onClick={() => setStart(addDays(start, -7))}>
              <Icon name="left" />
            </Button>
            <Button variant="secondary" size="sm" disabled={start === mondayOf(today)} onClick={() => setStart(mondayOf(today))}>
              This week
            </Button>
            <Button variant="secondary" size="sm" aria-label="Next week" onClick={() => setStart(addDays(start, 7))}>
              <Icon name="right" />
            </Button>
          </>
        }
      />
      {list.error ? <ErrorBlock message="Couldn't load this week." onRetry={() => list.refetch()} /> : null}
      <div className="grid gap-3 md:grid-cols-7 md:gap-2">
        {days.map((d) => {
          const appts = byDay.get(d.iso) ?? []
          const open = hours.data?.find((h) => h.weekday === d.weekday)?.is_open ?? true
          const active = appts.filter((a) => a.status !== 'cancelled').length
          const isToday = d.iso === today
          return (
            <Panel key={d.iso} className={cn('flex min-h-40 flex-col overflow-hidden', !open && 'bg-raised')}>
              <div className={cn('flex items-baseline justify-between gap-2 border-b border-rule px-3 py-2.5', isToday && 'border-b-0 bg-accent text-white [&_*]:text-white')}>
                <span className="font-semibold">
                  {d.dayName} <span className={cn(isToday && 'text-accent-ink')}>{d.dayNumber}</span>
                </span>
                <span className="text-small text-muted">{open ? `${active} booked` : 'Closed'}</span>
              </div>
              <ul className="flex flex-col gap-1 p-1.5">
                {list.isPending
                  ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-10" />)
                  : appts.map((a) => (
                      <li key={a.id} className={cn('rounded-[8px] px-2 py-1.5 text-small', MARK[a.status])} title={`${a.service.name} · ${a.status.replace('_', '-')}`}>
                        <span className="block font-medium">{formatTime(a.start_time, tz)}</span>
                        <span className="block truncate">{a.customer.name}</span>
                      </li>
                    ))}
              </ul>
              {open && !list.isPending && appts.length === 0 ? <p className="px-3 pb-3 text-small text-muted">No bookings yet</p> : null}
            </Panel>
          )
        })}
      </div>
      <p className="text-small text-muted">
        Tap a day's bookings on <Link to="/dashboard" className="font-medium text-ink underline underline-offset-2">Today</Link> to mark them done or no-show.
      </p>
    </div>
  )

}
