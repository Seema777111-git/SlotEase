import { useState } from 'react'
import { useSaveHours, useWorkingHours, type WeekInput } from '../../api/owner'
import type { DayHours } from '../../api/public'
import { Button } from '../../components/ui/Button'
import { Icon } from '../../components/ui/Icon'
import { Panel } from '../../components/ui/Panel'
import { ErrorBlock, Skeleton } from '../../components/ui/States'
import { cn } from '../../lib/cn'
import { PageTitle } from './PageTitle'

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const MAX_SESSIONS = 3

type Session = { open_time: string; close_time: string }
type Week = Session[][] // index = weekday, [] = closed

const PRESETS: { name: string; detail: string; week: Week }[] = [
  {
    name: 'Clinic',
    detail: 'Mon–Sat 9–1, 2–5, 6–9 · lunch and evening break',
    week: Array.from({ length: 7 }, (_, d) =>
      d < 6
        ? [
            { open_time: '09:00', close_time: '13:00' },
            { open_time: '14:00', close_time: '17:00' },
            { open_time: '18:00', close_time: '21:00' },
          ]
        : [],
    ),
  },
  {
    name: 'Salon',
    detail: 'Tue–Sun 10–2, 3–8 · lunch break, closed Monday',
    week: Array.from({ length: 7 }, (_, d) =>
      d === 0 ? [] : [
        { open_time: '10:00', close_time: '14:00' },
        { open_time: '15:00', close_time: '20:00' },
      ],
    ),
  },
]

const fromApi = (days: DayHours[]): Week =>
  Array.from({ length: 7 }, (_, d) =>
    (days.find((x) => x.weekday === d)?.sessions ?? []).map((s) => ({ open_time: s.open_time.slice(0, 5), close_time: s.close_time.slice(0, 5) })),
  )

/** Same rules as the backend, checked as you type so Save never surprises. */
function problem(sessions: Session[]): string | null {
  for (const s of sessions) {
    if (!s.open_time || !s.close_time) return 'Fill in both times'
    if (s.open_time >= s.close_time) return 'Opening time must be before closing time'
    if ([s.open_time, s.close_time].some((t) => Number(t.slice(3)) % 5)) return 'Use 5-minute steps, like 09:00 or 17:30'
  }
  const sorted = [...sessions].sort((a, b) => a.open_time.localeCompare(b.open_time))
  for (let i = 1; i < sorted.length; i++) if (sorted[i].open_time <= sorted[i - 1].close_time) return 'Sessions overlap or have no break between them'
  return null
}

export default function HoursPage() {
  const hours = useWorkingHours()
  if (hours.isPending) return <Frame><Skeleton className="h-96 w-full rounded-card" /></Frame>
  if (hours.error) return <Frame><ErrorBlock message="Couldn't load your hours." onRetry={() => hours.refetch()} /></Frame>
  return <Editor initial={fromApi(hours.data)} />
}

function Frame({ children, actions }: { children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-[880px] flex-col gap-6">
      <PageTitle title="Working hours" lead="Customers can only book inside these sessions. The gaps between sessions are breaks." actions={actions} />
      {children}
    </div>
  )
}

function Editor({ initial }: { initial: Week }) {
  const save = useSaveHours()
  const [week, setWeek] = useState<Week>(initial)
  const [saved, setSaved] = useState(false)
  const problems = week.map(problem)
  const dirty = JSON.stringify(week) !== JSON.stringify(initial)
  const update = (d: number, sessions: Session[]) => {
    setSaved(false)
    setWeek((w) => w.map((x, i) => (i === d ? sessions : x)))
  }

  function submit() {
    const body: WeekInput = { days: week.flatMap((sessions, weekday) => (sessions.length ? [{ weekday, sessions }] : [])) }
    save.mutate(body, { onSuccess: () => setSaved(true) })
  }

  return (
    <Frame
      actions={
        <>
          {saved && !dirty ? <span className="text-small text-positive" role="status">Saved</span> : null}
          <Button onClick={submit} loading={save.isPending} disabled={!dirty || problems.some(Boolean)}>
            Save hours
          </Button>
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-2 text-body text-muted">
        Start from:
        {PRESETS.map((p) => (
          <Button key={p.name} size="sm" variant="secondary" title={p.detail} onClick={() => { setSaved(false); setWeek(p.week) }}>
            {p.name}
          </Button>
        ))}
      </div>
      {save.error ? <ErrorBlock message={save.error.code === 'VALIDATION_ERROR' ? 'Some hours are not valid. Check the days marked in red.' : save.error.message} /> : null}
      <Panel>
        <ul>
          {week.map((sessions, d) => (
            <li key={d} className="flex flex-col gap-3 border-t border-rule px-5 py-4 first:border-t-0 sm:flex-row sm:items-start">
              <label className="flex w-40 flex-none items-center gap-3 pt-2 font-medium">
                <input
                  type="checkbox"
                  checked={sessions.length > 0}
                  onChange={(e) => update(d, e.target.checked ? [{ open_time: '09:00', close_time: '18:00' }] : [])}
                  className="size-4 accent-[var(--accent)]"
                />
                {DAY_NAMES[d]}
              </label>
              <div className="flex flex-1 flex-col gap-2">
                {sessions.length === 0 ? <p className="pt-2 text-muted">Closed</p> : null}
                {sessions.map((s, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <TimeInput label={`${DAY_NAMES[d]} session ${i + 1} opens`} value={s.open_time} onChange={(v) => update(d, sessions.map((x, j) => (j === i ? { ...x, open_time: v } : x)))} />
                    <span className="text-muted">to</span>
                    <TimeInput label={`${DAY_NAMES[d]} session ${i + 1} closes`} value={s.close_time} onChange={(v) => update(d, sessions.map((x, j) => (j === i ? { ...x, close_time: v } : x)))} />
                    {sessions.length > 1 ? (
                      <button
                        type="button"
                        aria-label={`Remove ${DAY_NAMES[d]} session ${i + 1}`}
                        title="Remove this session"
                        onClick={() => update(d, sessions.filter((_, j) => j !== i))}
                        className="grid size-10 flex-none place-items-center rounded-control text-muted hover:bg-raised hover:text-ink"
                      >
                        <Icon name="close" />
                      </button>
                    ) : null}
                  </div>
                ))}
                {sessions.length > 0 && sessions.length < MAX_SESSIONS ? (
                  <Button
                    size="sm"
                    variant="text"
                    className="self-start px-0"
                    onClick={() => {
                      const last = sessions.at(-1)!
                      const [h] = last.close_time.split(':').map(Number)
                      const open = `${String(Math.min(h + 1, 22)).padStart(2, '0')}:00`
                      const close = `${String(Math.min(h + 4, 23)).padStart(2, '0')}:00`
                      update(d, [...sessions, { open_time: open, close_time: close }])
                    }}
                  >
                    + Add a session after a break
                  </Button>
                ) : null}
                {problems[d] ? <p className={cn('text-small text-negative')} role="alert">{problems[d]}</p> : null}
              </div>
            </li>
          ))}
        </ul>
      </Panel>
    </Frame>
  )
}

function TimeInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <input
      type="time"
      step={300}
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-10 w-full max-w-40 min-w-0 flex-1 rounded-[10px] border border-[#e8e8e8] bg-surface px-2.5 text-[16px] sm:px-3 sm:text-body"
    />
  )
}
