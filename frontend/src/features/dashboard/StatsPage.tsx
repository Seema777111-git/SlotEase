import { useState } from 'react'
import { useAuth } from '../../api/auth'
import { useMonthStats, type MonthStats } from '../../api/owner'
import { Button } from '../../components/ui/Button'
import { Icon } from '../../components/ui/Icon'
import { KpiStrip } from '../../components/ui/KpiStrip'
import { Panel, PanelHeader } from '../../components/ui/Panel'
import { ErrorBlock, Skeleton } from '../../components/ui/States'
import { formatMoney, formatPercent } from '../../lib/format'
import { todayIn } from '../booking/dates'
import { PageTitle } from './PageTitle'

function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + n, 1))
  return d.toISOString().slice(0, 7)
}

const monthName = (month: string) =>
  new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(`${month}-01T00:00:00Z`))

/** Round axis top above the max, on an even step: 0/5/10/15 or 0/10/20/30. */
function niceTicks(max: number): number[] {
  const step = max <= 4 ? 1 : max <= 10 ? 2 : max <= 20 ? 5 : max <= 50 ? 10 : 20
  const top = Math.max(step, Math.ceil((max + 1) / step) * step)
  return Array.from({ length: top / step + 1 }, (_, i) => i * step)
}

export default function StatsPage() {
  const { business } = useAuth()
  const thisMonth = todayIn(business!.timezone).slice(0, 7)
  const [month, setMonth] = useState(thisMonth)
  const stats = useMonthStats(month)
  const s = stats.data

  return (
    <div className="mx-auto flex max-w-[1152px] flex-col gap-6">
      <PageTitle
        title="Stats"
        lead={
          s
            ? s.bookings === 0
              ? `${monthName(month)} · no bookings yet`
              : `${monthName(month)} · ${s.no_shows} no-show${s.no_shows === 1 ? '' : 's'} out of ${s.completed + s.no_shows} finished appointments`
            : monthName(month)
        }
        actions={
          <>
            <Button variant="secondary" size="sm" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}><Icon name="left" /></Button>
            <Button variant="secondary" size="sm" disabled={month === thisMonth} onClick={() => setMonth(thisMonth)}>This month</Button>
            <Button variant="secondary" size="sm" aria-label="Next month" disabled={month >= thisMonth} onClick={() => setMonth(shiftMonth(month, 1))}><Icon name="right" /></Button>
          </>
        }
      />
      {stats.error ? <ErrorBlock message="Couldn't load the stats." onRetry={() => stats.refetch()} /> : null}
      {!s ? (
        <Skeleton className="h-[106px] w-full rounded-card" />
      ) : (
        <KpiStrip
          items={[
            { label: 'Bookings', value: s.bookings, caption: `${s.cancelled} cancelled, not counted` },
            { label: 'No-show rate', value: formatPercent(s.no_show_rate), tone: s.no_show_rate >= 10 ? 'negative' : 'default', caption: `${s.no_shows} of ${s.completed + s.no_shows} finished` },
            { label: 'Est. revenue', value: formatMoney(s.estimated_revenue), caption: 'completed + still booked' },
            { label: 'Busiest day', value: s.busiest_day ?? '—', caption: s.busiest_day ? 'most bookings this month' : 'no bookings yet' },
          ]}
        />
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel>
          <PanelHeader title="Bookings per day" aside={<span>cancellations not counted</span>} />
          <div className="px-5 pt-2 pb-5">{s ? <DayBars stats={s} today={month === thisMonth ? todayIn(business!.timezone) : null} /> : <Skeleton className="h-[220px] w-full" />}</div>
        </Panel>
        <Panel>
          <PanelHeader title="By weekday" />
          <div className="px-5 pt-2 pb-5">{s ? <WeekdayList stats={s} /> : <Skeleton className="h-[220px] w-full" />}</div>
        </Panel>
      </div>
    </div>
  )
}

/** Square columns, one hue (the brand), 4-5 faint gridlines, round ticks above the maximum. */
function DayBars({ stats, today }: { stats: MonthStats; today: string | null }) {
  const W = 720, H = 220, L = 28, B = 22, T = 8
  const max = Math.max(0, ...stats.by_day.map((d) => d.bookings))
  const ticks = niceTicks(max)
  const top = ticks.at(-1)!
  const n = stats.by_day.length
  const slot = (W - L) / n
  const bar = Math.max(2, slot - 3)
  const y = (v: number) => T + (H - T - B) * (1 - v / top)
  const labelEvery = n > 28 ? 5 : 4
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Bookings per day in ${stats.month}, highest ${max}`}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W} y1={y(t)} y2={y(t)} stroke={t === 0 ? '#d1d5db' : '#e5e5e5'} strokeWidth="1" />
          <text x={L - 6} y={y(t) + 4} textAnchor="end" fontSize="12" fill="#5f6672">{t}</text>
        </g>
      ))}
      {stats.by_day.map((d, i) => {
        const future = today !== null && d.date > today
        return (
          <g key={d.date}>
            <title>{`${d.date}: ${d.bookings} bookings`}</title>
            {d.bookings > 0 ? (
              <rect x={L + i * slot + 1.5} y={y(d.bookings)} width={bar} height={y(0) - y(d.bookings)} fill={future ? 'var(--accent-track)' : 'var(--accent)'} />
            ) : null}
            {(i + 1) % labelEvery === 1 || i === n - 1 ? (
              <text x={L + i * slot + slot / 2} y={H - 4} textAnchor="middle" fontSize="12" fill="#5f6672">{i + 1}</text>
            ) : null}
          </g>
        )
      })}
    </svg>
  )
}

function WeekdayList({ stats }: { stats: MonthStats }) {
  const max = Math.max(1, ...stats.by_weekday.map((w) => w.bookings))
  return (
    <ul className="flex flex-col gap-3">
      {stats.by_weekday.map((w) => (
        <li key={w.weekday} className="flex flex-col gap-1">
          <span className="flex justify-between text-body">
            <span className={w.name === stats.busiest_day ? 'font-medium' : 'text-muted'}>{w.name}</span>
            <span className="font-medium">{w.bookings}</span>
          </span>
          <span className="h-2 rounded-full bg-raised">
            <span className="block h-2 rounded-full" style={{ width: `${(w.bookings / max) * 100}%`, background: w.name === stats.busiest_day ? 'var(--accent)' : '#c9c8f7' }} />
          </span>
        </li>
      ))}
    </ul>
  )
}
