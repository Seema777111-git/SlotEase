import { cn } from '../../lib/cn'

export interface SlotOption {
  start_time: string
  label: string // "17:30"
}

function twelveHour(label: string): string {
  const [h, m] = label.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')}`
}

const PERIODS = [
  { name: 'Morning', test: (h: number) => h < 12 },
  { name: 'Afternoon', test: (h: number) => h >= 12 && h < 17 },
  { name: 'Evening', test: (h: number) => h >= 17 },
]

/** Free times grouped by part of day; 44px+ targets so a thumb can hit them. */
export function SlotPicker({
  slots,
  value,
  onChange,
}: {
  slots: SlotOption[]
  value: string | null
  onChange: (startTime: string) => void
}) {
  return (
    <div className="flex flex-col gap-5">
      {PERIODS.map((p) => {
        const group = slots.filter((s) => p.test(Number(s.label.slice(0, 2))))
        if (group.length === 0) return null
        return (
          <fieldset key={p.name} className="flex flex-col gap-2">
            <legend className="mb-2 text-body text-muted">
              {p.name} <span className="num">· {group.length} free</span>
            </legend>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-2">
              {group.map((s) => {
                const selected = s.start_time === value
                return (
                  <button
                    key={s.start_time}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChange(s.start_time)}
                    className={cn(
                      'num h-11 rounded-control border text-[15px] font-medium transition-colors',
                      selected
                        ? 'border-accent bg-accent text-white'
                        : 'border-control bg-surface text-ink hover:border-accent hover:bg-accent-soft',
                    )}
                  >
                    {twelveHour(s.label)}
                    <span className="ml-1 text-small opacity-80">{Number(s.label.slice(0, 2)) >= 12 ? 'pm' : 'am'}</span>
                  </button>
                )
              })}
            </div>
          </fieldset>
        )
      })}
    </div>
  )
}
