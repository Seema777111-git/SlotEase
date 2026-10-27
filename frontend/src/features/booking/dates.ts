/** Calendar helpers that work in the business's timezone, not the visitor's. */

export interface DayOption {
  iso: string // YYYY-MM-DD
  weekday: number // 0 = Monday, like the backend
  dayName: string // "Tue"
  dayNumber: string // "28"
  month: string // "Oct"
  isToday: boolean
}

function partsIn(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const get = (t: string) => parts.find((p) => p.type === t)!.value
  return { y: Number(get('year')), m: Number(get('month')), d: Number(get('day')) }
}

/** Today's date in the business's timezone, as YYYY-MM-DD. */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  const { y, m, d } = partsIn(now, timeZone)
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

/** `count` consecutive calendar days starting at `startIso`. Calendar maths in UTC: no DST drift. */
export function nextDays(startIso: string, count: number): DayOption[] {
  const [y, m, d] = startIso.split('-').map(Number)
  return Array.from({ length: count }, (_, i) => {
    const day = new Date(Date.UTC(y, m - 1, d + i))
    const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...o }).format(day)
    return {
      iso: day.toISOString().slice(0, 10),
      weekday: (day.getUTCDay() + 6) % 7,
      dayName: fmt({ weekday: 'short' }),
      dayNumber: fmt({ day: 'numeric' }),
      month: fmt({ month: 'short' }),
      isToday: i === 0,
    }
  })
}

export function longDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  )
}

/** "Wed 28 Oct" */
export function shortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  )
}

/** Weekday (0 = Monday) of today in the business's timezone. */
export function todayWeekday(timeZone: string, now: Date = new Date()): number {
  return nextDays(todayIn(timeZone, now), 1)[0].weekday
}
