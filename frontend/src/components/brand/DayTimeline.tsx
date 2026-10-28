import { cn } from '../../lib/cn'
import type { AppointmentStatus } from '../ui/Pill'

/**
 * SlotEase's signature element: one business day as a single track.
 * Open sessions are the white track, breaks are hatched, and every booking kind has its own mark:
 * booked = the brand hue (the only full colour: it is what still needs doing),
 * completed = pale positive, no-show = negative outline, cancelled = dashed grey outline.
 * "Now" is a 1px line in the brand hue.
 */

export interface TimelineSession {
  open: string // "HH:MM"
  close: string
}

export interface TimelineBooking {
  id: string | number
  start: string // "HH:MM" local
  end: string
  status: AppointmentStatus
  label: string
}

const toMin = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

const KIND: Record<AppointmentStatus, string> = {
  booked: 'bg-accent-track text-accent-ink font-semibold',
  completed: 'bg-[var(--pill-positive-bg)] text-[var(--pill-positive-ink)]',
  no_show: 'bg-surface text-[var(--pill-negative-ink)] ring-1 ring-inset ring-negative',
  cancelled: 'bg-surface text-[#4b4b63] outline-1 outline-dashed -outline-offset-1 outline-control',
}

export function DayTimeline({
  sessions,
  bookings,
  now,
  className,
}: {
  sessions: TimelineSession[]
  bookings: TimelineBooking[]
  now?: string
  className?: string
}) {
  if (sessions.length === 0) return null
  const dayStart = Math.min(...sessions.map((s) => toMin(s.open)))
  const dayEnd = Math.max(...sessions.map((s) => toMin(s.close)))
  const span = dayEnd - dayStart
  const pct = (min: number) => `${((min - dayStart) / span) * 100}%`

  const hours: number[] = []
  for (let h = Math.ceil(dayStart / 60); h * 60 <= dayEnd; h++) hours.push(h)
  const step = hours.length > 8 ? 2 : 1

  const breaks = sessions
    .slice()
    .sort((a, b) => toMin(a.open) - toMin(b.open))
    .flatMap((s, i, all) => (i ? [{ from: toMin(all[i - 1].close), to: toMin(s.open) }] : []))

  return (
    <figure className={cn('w-full', className)} aria-label="Today's timeline">
      <div className="relative h-14 overflow-hidden rounded-[6px] bg-surface ring-1 ring-inset ring-border">
        {breaks.map((b) => (
          <div
            key={b.from}
            className="hatch absolute inset-y-0"
            style={{ left: pct(b.from), width: `calc(${pct(b.to)} - ${pct(b.from)})` }}
            title="Break"
          />
        ))}
        {bookings.map((b) => (
          <div
            key={b.id}
            className={cn(
              'absolute top-2 bottom-2 flex items-center overflow-hidden rounded-[4px] px-1.5 text-small font-medium whitespace-nowrap',
              KIND[b.status],
            )}
            style={{ left: pct(toMin(b.start)), width: `calc(${pct(toMin(b.end))} - ${pct(toMin(b.start))} - 2px)` }}
            title={`${b.start}–${b.end} ${b.label}`}
          >
            <span className="truncate">{b.label}</span>
          </div>
        ))}
        {now && toMin(now) >= dayStart && toMin(now) <= dayEnd ? (
          <div className="absolute inset-y-0 w-px bg-accent" style={{ left: pct(toMin(now)) }} aria-hidden />
        ) : null}
      </div>
      <div className="relative mt-1 h-4 text-small text-muted" aria-hidden>
        {hours
          .filter((_, i) => i % step === 0)
          .map((h) => (
            <span key={h} className="num absolute -translate-x-1/2 first:translate-x-0 last:-translate-x-full" style={{ left: pct(h * 60) }}>
              {h > 12 ? h - 12 : h}
              {h >= 12 ? 'pm' : 'am'}
            </span>
          ))}
      </div>
    </figure>
  )
}
