import { useEffect, useRef, useState } from 'react'
import { cn } from '../../lib/cn'

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
const TIMES = ['10:00', '11:30', '14:15', '15:45', '16:30']
const PICKED = '15:45'
// 0 calendar · 1 day picked · 2 times in · 3 time picked · 4 booked
const STEP_MS = [1400, 1100, 1200, 1300, 2600]

/** A booking playing itself on a loop: day, time, Book, booked. Shows the end state when motion is reduced. */
export default function BookingDemo() {
  const [step, setStep] = useState(4)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let timer = 0
    let visible = false
    let current = 0
    const run = () => {
      setStep(current)
      timer = window.setTimeout(() => {
        current = (current + 1) % STEP_MS.length
        if (visible) run()
      }, STEP_MS[current])
    }
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      window.clearTimeout(timer)
      if (visible) run()
    }, { threshold: 0.3 })
    if (ref.current) io.observe(ref.current)
    return () => {
      io.disconnect()
      window.clearTimeout(timer)
    }
  }, [])

  const [today] = useState(() => new Date())
  const year = today.getFullYear()
  const month = today.getMonth()
  const days = new Date(year, month + 1, 0).getDate()
  const lead = new Date(year, month, 1).getDay()
  // the next Saturday still in this month, else the month's last day
  let pick = today.getDate() + ((6 - today.getDay() + 7) % 7 || 7)
  if (pick > days) pick = days
  const pickedDate = new Date(year, month, pick)
  const monthName = today.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })

  return (
    <div ref={ref} className="lp-demo" aria-label="A customer booking a time: picks a day, a time, then Book" role="img">
      <div className="lp-demo-cal">
        <p className="lp-demo-kind">Appointment · 30 min</p>
        <div className="lp-demo-month">
          <span aria-hidden="true">‹</span>
          <b>{monthName}</b>
          <span aria-hidden="true">›</span>
        </div>
        <div className="lp-demo-grid">
          {WEEKDAYS.map((d) => <span key={d} className="lp-demo-wd">{d}</span>)}
          {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const d = i + 1
            const open = d >= today.getDate()
            return (
              <span key={d} className={cn(open ? 'lp-demo-open' : 'lp-demo-past', d === pick && step >= 1 && 'lp-demo-picked')}>
                {d}
              </span>
            )
          })}
        </div>
      </div>
      <div className="lp-demo-times">
        <b>{pickedDate.toLocaleDateString('en-IN', { weekday: 'long' })}</b>
        <span>{pickedDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
        <div className={cn('lp-demo-list', step >= 2 && 'lp-demo-list-in')}>
          {TIMES.map((t) =>
            t === PICKED && step >= 3 ? (
              <div key={t} className="lp-demo-pair">
                <span className="lp-demo-time lp-demo-time-on">{t}</span>
                <span className="lp-demo-book">Book</span>
              </div>
            ) : (
              <span key={t} className="lp-demo-time">{t}</span>
            ),
          )}
        </div>
      </div>
      <div className={cn('lp-demo-done', step === 4 && 'lp-demo-done-in')}>
        <span className="lp-tick" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg>
        </span>
        Booked! APT-{`${year}${String(month + 1).padStart(2, '0')}${String(pick).padStart(2, '0')}`}-0007
      </div>
    </div>
  )
}
