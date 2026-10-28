import { motion, useReducedMotion } from 'framer-motion'
import type { BookingResponse, PublicBusiness } from '../../api/public'
import { Button } from '../../components/ui/Button'
import { formatDay, formatTime } from '../../lib/format'

/** The customer's proof of booking: the reference first, then the details, then WhatsApp. */
export function BookingConfirmed({
  booking,
  business,
  onAnother,
}: {
  booking: BookingResponse
  business: PublicBusiness
  onAnother: () => void
}) {
  const reduce = useReducedMotion()
  const tz = business.timezone
  const rows: [Icon, string, string][] = [
    ['service', 'Service', booking.service],
    ['date', 'Date', formatDay(booking.start_time, tz)],
    ['time', 'Time', `${formatTime(booking.start_time, tz)} – ${formatTime(booking.end_time, tz)}`],
    ['person', 'Name', booking.customer],
    ['place', 'Where', business.name],
  ]
  return (
    <motion.section
      aria-labelledby="confirmed"
      initial={reduce ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="bk-done"
    >
      <motion.span
        className="bk-done-tick"
        aria-hidden
        initial={reduce ? false : { scale: 0.4, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 320, damping: 16, delay: 0.1 }}
      >
        <span>
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg>
        </span>
      </motion.span>
      <h2 id="confirmed" className="bk-done-title">
        You're booked
      </h2>
      <p className="text-[16px] text-muted">{booking.message}.</p>

      <div className="bk-ticket">
        <div className="bk-ticket-head">
          <span className="text-small font-semibold text-muted">Booking ID</span>
          <span className="bk-ticket-id num select-all">{booking.booking_id}</span>
          <span className="bk-ticket-tag">Show this at reception</span>
        </div>
        <div className="bk-ticket-perf" aria-hidden />
        <dl className="bk-ticket-rows">
          {rows.map(([icon, k, v]) => (
            <div key={k}>
              <dt>
                <RowIcon kind={icon} />
                {k}
              </dt>
              <dd className="num">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      <a href={booking.notification.whatsapp_url} target="_blank" rel="noopener noreferrer" className="bk-wa">
        <svg aria-hidden viewBox="0 0 24 24" className="size-[22px] flex-none" fill="currentColor">
          <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
        </svg>
        Send details to {business.name} on WhatsApp
      </a>
      <p className="text-small text-muted">
        Opens WhatsApp with your booking typed in. Press send so {business.name} has it too. SlotEase doesn't send
        messages on its own.
      </p>
      <Button variant="secondary" size="lg" onClick={onAnother} className="bk-again">
        Book another appointment
      </Button>
    </motion.section>
  )
}

type Icon = 'service' | 'date' | 'time' | 'person' | 'place'

function RowIcon({ kind }: { kind: Icon }) {
  return (
    <span className="bk-sum-icon" aria-hidden>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        {kind === 'service' ? <path d="M4 7h16M4 12h16M4 17h10" /> : null}
        {kind === 'date' ? <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></> : null}
        {kind === 'time' ? <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></> : null}
        {kind === 'person' ? <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></> : null}
        {kind === 'place' ? <><path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z" /><circle cx="12" cy="9" r="2.5" /></> : null}
      </svg>
    </span>
  )
}
