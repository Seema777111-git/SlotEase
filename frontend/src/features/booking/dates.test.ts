import { describe, expect, it } from 'vitest'
import { longDate, nextDays, todayIn } from './dates'

describe('booking dates', () => {
  it("uses the business's timezone for today", () => {
    const lateUtc = new Date('2026-10-27T20:00:00Z') // 01:30 on the 28th in India
    expect(todayIn('Asia/Kolkata', lateUtc)).toBe('2026-10-28')
    expect(todayIn('Europe/London', lateUtc)).toBe('2026-10-27')
  })

  it('lists consecutive days with Monday = 0 like the backend', () => {
    const days = nextDays('2026-10-26', 3) // a Monday
    expect(days.map((d) => d.iso)).toEqual(['2026-10-26', '2026-10-27', '2026-10-28'])
    expect(days.map((d) => d.weekday)).toEqual([0, 1, 2])
    expect(days[0]).toMatchObject({ dayName: 'Mon', dayNumber: '26', month: 'Oct', isToday: true })
  })

  it('crosses month and year ends', () => {
    expect(nextDays('2026-12-30', 3).map((d) => d.iso)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01'])
  })

  it('formats a long date', () => {
    expect(longDate('2026-10-28')).toBe('Wednesday, 28 October')
  })
})
