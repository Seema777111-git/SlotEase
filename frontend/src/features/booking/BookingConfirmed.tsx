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
  const rows: [string, string][] = [
    ['Service', booking.service],
    ['Date', formatDay(booking.start_time, tz)],
    ['Time', `${formatTime(booking.start_time, tz)} – ${formatTime(booking.end_time, tz)}`],
    ['Name', booking.customer],
    ['Where', business.name],
  ]
  return (
    <motion.section
      aria-labelledby="confirmed"
      initial={reduce ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col gap-6 pb-16"
    >
      <div className="flex flex-col gap-2">
        <h2 id="confirmed" className="text-[24px] leading-8 font-semibold">
          You're booked
        </h2>
        <p className="text-[16px] text-muted">{booking.message}.</p>
      </div>

      <div className="rounded-card border border-border bg-surface">
        <div className="flex flex-col gap-1 border-b border-rule px-5 py-4">
          <span className="text-body text-muted">Booking ID</span>
          <span className="num text-[28px] leading-9 font-semibold tracking-tight text-accent-ink select-all">
            {booking.booking_id}
          </span>
          <span className="text-small text-muted">Show this at reception</span>
        </div>
        <dl className="divide-y divide-rule">
          {rows.map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between gap-4 px-5 py-3">
              <dt className="text-body text-muted">{k}</dt>
              <dd className="num text-right text-body font-medium">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="flex flex-col gap-3">
        <a
          href={booking.notification.whatsapp_url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-12 items-center justify-center gap-2 rounded-control bg-primary px-5 text-[16px] font-medium text-white transition-colors hover:bg-black"
        >
          <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="currentColor">
            <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
          </svg>
          Send details to {business.name} on WhatsApp
        </a>
        <p className="text-small text-muted">
          Opens WhatsApp with your booking typed in. Press send so {business.name} has it too. SlotEase doesn't send
          messages on its own.
        </p>
        <Button variant="secondary" size="lg" onClick={onAnother}>
          Book another appointment
        </Button>
      </div>
    </motion.section>
  )
}
