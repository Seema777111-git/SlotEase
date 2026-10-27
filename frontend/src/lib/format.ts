/** Display formats. Money in Indian grouping (1,09,300); times in the business's timezone. */

const inr0 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const inr2 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 })

/** Whole rupees print without paise; anything else keeps two decimals. */
export function formatMoney(value: string | number): string {
  const n = typeof value === 'string' ? Number(value) : value
  return Number.isInteger(n) ? inr0.format(n) : inr2.format(n)
}

export function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`
}

export function formatTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone })
    .format(new Date(iso))
    .replace(' ', ' ')
}

export function formatDay(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone }).format(
    new Date(iso),
  )
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h} h ${m} min` : `${h} h`
}
