import { useState } from 'react'
import { useAuth } from '../../api/auth'
import type { ApiError } from '../../api/client'
import { useAppointments, useMonthStats, useSetStatus, useWorkingHours, type Appointment } from '../../api/owner'
import { DayTimeline } from '../../components/brand/DayTimeline'
import { Button } from '../../components/ui/Button'
import { Icon } from '../../components/ui/Icon'
import { Panel, PanelHeader } from '../../components/ui/Panel'
import { StatusPill, type AppointmentStatus } from '../../components/ui/Pill'
import { EmptyState, ErrorBlock, Skeleton } from '../../components/ui/States'
import { useNow } from '../../hooks/useNow'
import { cn } from '../../lib/cn'
import { formatMoney, formatPercent, formatTime } from '../../lib/format'
import { longDate, nextDays, todayIn } from '../booking/dates'

const hhmmIn = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso))

function greeting(hhmm: string): string {
  const h = Number(hhmm.slice(0, 2))
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')

function minutesUntil(iso: string, now: Date): string {
  const min = Math.max(0, Math.round((new Date(iso).getTime() - now.getTime()) / 60_000))
  return min < 60 ? `in ${min} min` : `in ${Math.floor(min / 60)} h ${min % 60 ? `${min % 60} min` : ''}`.trim()
}

function shiftDay(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

export default function TodayPage() {
  const { business } = useAuth()
  const tz = business!.timezone
  const today = todayIn(tz)
  const [day, setDay] = useState(today)
  const isToday = day === today

  const list = useAppointments(day)
  const stats = useMonthStats(today.slice(0, 7))
  const hours = useWorkingHours()
  const weekday = nextDays(day, 1)[0].weekday
  const sessions = hours.data?.find((h) => h.weekday === weekday)?.sessions ?? []
  const now = useNow()
  const nowHHMM = hhmmIn(now.toISOString(), tz)

  const appts = list.data?.appointments ?? []
  const cancelledCount = appts.filter((a) => a.status === 'cancelled').length
  const upcoming = appts.filter((a) => a.status === 'booked' && new Date(a.start_time) > now)
  const finding = !list.data
    ? null
    : list.data.summary.bookings === 0
      ? isToday
        ? 'No bookings yet today. Share your booking link to fill the day.'
        : 'No bookings on this day.'
      : upcoming[0] && isToday
        ? `Next: ${formatTime(upcoming[0].start_time, tz)} ${upcoming[0].customer.name}, ${upcoming[0].service.name}. ${upcoming.length} still to come.`
        : `${list.data.summary.bookings} bookings${list.data.summary.no_shows ? `, ${list.data.summary.no_shows} no-show${list.data.summary.no_shows > 1 ? 's' : ''}` : ''}.`

  const next = isToday ? upcoming[0] : undefined
  const kpis = list.data
    ? [
        { tint: 'ds-tint-violet', label: isToday ? 'Bookings today' : 'Bookings', value: list.data.summary.bookings, caption: 'cancellations not counted' },
        { tint: 'ds-tint-peach', label: 'No-shows', value: list.data.summary.no_shows, caption: `of ${list.data.summary.bookings} bookings`, negative: list.data.summary.no_shows > 0 },
        { tint: 'ds-tint-mint', label: 'Est. revenue', value: formatMoney(list.data.summary.estimated_revenue), caption: 'completed + still booked' },
        {
          tint: 'ds-tint-pink',
          label: 'No-show rate, this month',
          value: stats.data ? formatPercent(stats.data.no_show_rate) : '—',
          caption: stats.data ? `${stats.data.bookings} bookings so far` : 'loading',
        },
      ]
    : null

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-5">
      <section className="ds-hero" aria-labelledby="today-title">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-col gap-1">
            <p className="text-[14px] font-bold text-[#3f3fb0]">{isToday ? `${greeting(nowHHMM)}, ${business!.name}` : business!.name}</p>
            <h1 id="today-title">{isToday ? 'Today' : longDate(day).split(',')[0]}</h1>
            <p className="ds-hero-sub text-[15px]">
              {longDate(day)}
              {next ? <> · {upcoming.length} still to come.</> : finding ? <> · {finding}</> : null}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" aria-label="Previous day" className="ds-glass h-[38px]" onClick={() => setDay((d) => shiftDay(d, -1))}>
              <Icon name="left" />
            </Button>
            <Button variant="secondary" size="sm" disabled={isToday} className="ds-glass h-[38px]" onClick={() => setDay(today)}>
              Today
            </Button>
            <Button variant="secondary" size="sm" aria-label="Next day" className="ds-glass h-[38px]" onClick={() => setDay((d) => shiftDay(d, 1))}>
              <Icon name="right" />
            </Button>
            <CopyLinkButton slug={business!.slug} />
          </div>
        </div>
        {next ? (
          <div className="ds-next" aria-label="Next appointment">
            <p className="ds-next-label">NEXT UP</p>
            <div className="mt-1.5 flex items-center justify-between gap-3">
              <p className="truncate text-[22px] font-extrabold tracking-[-0.02em]">
                {formatTime(next.start_time, tz)} · {next.customer.name}
              </p>
              <span className="ds-next-in">{minutesUntil(next.start_time, now)}</span>
            </div>
            <p className="mt-1 mb-3.5 text-[14px] text-muted">
              {next.service.name} · {formatMoney(next.service.price)}
            </p>
            <div className="flex gap-2">
              <a href={next.whatsapp_url} target="_blank" rel="noopener noreferrer" className="ds-wa flex h-10 flex-1 items-center justify-center gap-2 rounded-control text-[13px] font-bold">
                <Icon name="whatsapp" />
                WhatsApp
              </a>
              <a href={`tel:${next.customer.phone}`} className="flex h-10 flex-1 items-center justify-center rounded-control border border-control bg-surface text-[13px] font-bold hover:bg-raised">
                Call {next.customer.name.split(' ')[0]}
              </a>
            </div>
          </div>
        ) : null}
      </section>

      {list.isPending ? (
        <Skeleton className="h-[106px] w-full rounded-card" />
      ) : kpis ? (
        <dl className="ds-kpis">
          {kpis.map((k) => (
            <div key={k.label} className={cn('ds-kpi', k.tint)}>
              <dt>{k.label}</dt>
              <dd className={cn('ds-kpi-value num', k.negative ? 'text-[#b4380e]' : 'text-ink')}>{k.value}</dd>
              <dd className="ds-kpi-cap">{k.caption}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      <Panel>
        <PanelHeader title="Day at a glance" aside={<Legend />} />
        <div className="px-5 pt-2 pb-5">
          {hours.isPending || list.isPending ? (
            <Skeleton className="h-[74px] w-full" />
          ) : sessions.length === 0 ? (
            <EmptyState>Closed on this day. Change it in Working hours.</EmptyState>
          ) : (
            <DayTimeline
              sessions={sessions.map((s) => ({ open: s.open_time.slice(0, 5), close: s.close_time.slice(0, 5) }))}
              bookings={appts.map((a) => ({
                id: a.id,
                start: hhmmIn(a.start_time, tz),
                end: hhmmIn(a.end_time, tz),
                status: a.status,
                label: a.customer.name,
              }))}
              now={isToday ? nowHHMM : undefined}
            />
          )}
        </div>
      </Panel>

      <Panel>
        <PanelHeader
          title="Appointments"
          aside={
            list.data ? (
              <span>
                {appts.length} on this day
                {cancelledCount ? ` · ${cancelledCount} cancelled` : ''}
              </span>
            ) : undefined
          }
        />
        {list.isPending ? (
          <div className="flex flex-col gap-2 px-5 pt-2 pb-5">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-[var(--row-height)] w-full" />
            ))}
          </div>
        ) : list.error ? (
          <div className="px-5 pt-2 pb-5">
            <ErrorBlock message="Couldn't load the appointments." onRetry={() => list.refetch()} />
          </div>
        ) : appts.length === 0 ? (
          <div className="px-5 pt-2 pb-5">
            <EmptyState>No appointments on this day.</EmptyState>
          </div>
        ) : (
          <ul className="pb-2">
            {appts.map((a, i) => (
              <AppointmentRow key={a.id} appt={a} tz={tz} canFix={isToday} now={now} tone={i % 5} />
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}

function AppointmentRow({ appt, tz, canFix, now, tone }: { appt: Appointment; tz: string; canFix: boolean; now: Date; tone: number }) {
  const setStatus = useSetStatus()
  const [error, setError] = useState<string | null>(null)
  const started = new Date(appt.start_time) <= now
  const change = (status: AppointmentStatus) =>
    setStatus.mutate(
      { id: appt.id, status },
      { onError: (e: ApiError) => setError(e.message), onSuccess: () => setError(null) },
    )
  const busy = setStatus.isPending
  const happening = appt.status === 'booked' && started && new Date(appt.end_time) > now

  return (
    <li className={cn('ds-row border-t border-rule px-5 py-3 first:border-t-0', `ds-row-${appt.status}`, happening && 'ds-row-now')}>
      <div className="grid grid-cols-[64px_1fr_auto] items-center gap-x-4 gap-y-2 md:grid-cols-[84px_minmax(0,1.2fr)_minmax(0,1fr)_72px_104px_250px]">
        <span className="text-[15px] font-bold">{formatTime(appt.start_time, tz)}</span>
        <span className="flex min-w-0 items-center gap-3">
          <span className={cn('ds-av max-sm:hidden', `ds-av-${tone}`)} aria-hidden>
            {initials(appt.customer.name)}
          </span>
          <span className="min-w-0">
          <span className="block truncate font-bold">{appt.customer.name}</span>
          <a href={`tel:${appt.customer.phone}`} className="block text-small text-muted hover:text-ink">
            {appt.customer.phone.replace(/^\+91/, '+91 ')}
          </a>
          </span>
        </span>
        <span className="min-w-0 text-muted max-md:col-start-2 max-md:row-start-2">
          <span className="block truncate">{appt.service.name}</span>
          {appt.note ? <span className="block truncate text-small">“{appt.note}”</span> : null}
        </span>
        <span className="text-right font-semibold max-md:hidden">{formatMoney(appt.service.price)}</span>
        <span className="text-right max-md:col-start-3 max-md:row-start-1">
          <StatusPill status={appt.status} />
        </span>
        <span
          className={cn(
            'flex items-center justify-end gap-1.5',
            appt.status === 'booked' ? 'max-md:col-span-3 max-md:justify-start' : 'max-md:col-start-3 max-md:row-start-2',
          )}
        >
          {appt.status === 'booked' ? (
            <span className="flex items-center gap-1.5 ">
              <Button size="sm" variant="secondary" disabled={!started || busy} title={started ? undefined : 'Available once the appointment starts'} onClick={() => change('completed')}>
                Done
              </Button>
              <Button size="sm" variant="secondary" disabled={!started || busy} title={started ? undefined : 'Available once the appointment starts'} onClick={() => change('no_show')}>
                No-show
              </Button>
              <Button size="sm" variant="text" disabled={busy} onClick={() => change('cancelled')}>
                Cancel
              </Button>
            </span>
          ) : canFix ? (
            <Button size="sm" variant="text" disabled={busy} className="text-muted hover:text-ink" onClick={() => change('booked')}>
              Undo
            </Button>
          ) : null}
          <a
            href={appt.whatsapp_url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Send ${appt.customer.name} a WhatsApp confirmation`}
            title="Send confirmation on WhatsApp"
            className="grid size-8 place-items-center rounded-control text-muted hover:bg-raised hover:text-ink"
          >
            <Icon name="whatsapp" />
          </a>
        </span>
      </div>
      {error ? <p role="alert" className="mt-2 text-small text-negative">{error}</p> : null}
    </li>
  )
}

function Legend() {
  const items: [string, string][] = [
    ['bg-accent', 'Booked'],
    ['bg-[var(--pill-positive-bg)]', 'Done'],
    ['bg-surface ring-1 ring-inset ring-negative', 'No-show'],
    ['hatch', 'Break'],
  ]
  return (
    <span className="flex flex-wrap items-center gap-3 max-sm:hidden">
      {items.map(([cls, label]) => (
        <span key={label} className="flex items-center gap-1.5">
          <span aria-hidden className={cn('size-2.5 rounded-[2px]', cls)} />
          {label}
        </span>
      ))}
    </span>
  )
}

function CopyLinkButton({ slug }: { slug: string }) {
  const [copied, setCopied] = useState(false)
  const url = `${window.location.origin}/${slug}`
  return (
    <Button
      size="sm"
      variant="primary"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url)
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        } catch {
          window.prompt('Copy your booking link', url)
        }
      }}
    >
      <Icon name="copy" />
      {copied ? 'Link copied' : 'Copy booking link'}
    </Button>
  )
}
