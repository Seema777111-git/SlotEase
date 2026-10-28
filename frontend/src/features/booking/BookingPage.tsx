import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import {
  useBusiness,
  useCreateBooking,
  useServices,
  useSlots,
  type BookingResponse,
  type PublicBusiness,
  type PublicService,
} from '../../api/public'
import '@fontsource-variable/plus-jakarta-sans'
import { SlotPicker } from '../../components/brand/SlotPicker'
import { Button } from '../../components/ui/Button'
import { TextArea, TextField } from '../../components/ui/Field'
import { EmptyState, ErrorBlock, Skeleton } from '../../components/ui/States'
import { applyBrand, type BrandStyle } from '../../lib/brand'
import { cn } from '../../lib/cn'
import { formatDuration, formatMoney, formatTime } from '../../lib/format'
import { longDate, nextDays, shortDate, todayIn, todayWeekday } from './dates'
import { BookingConfirmed } from './BookingConfirmed'
import { MonthCalendar } from './MonthCalendar'
import './booking.css'

// Cover photos by business type until owners can upload their own (Pexels, public/landing).
const COVERS: Record<BrandStyle, string[]> = {
  salon: ['salon-1', 'salon-2', 'salon-3'],
  clinic: ['clinic-1', 'clinic-2', 'clinic-3'],
  wellness: ['wellness-1', 'wellness-2', 'wellness-3'],
}
const COVER_MS = 6000

/** True while today's last session hasn't ended yet, in the business's timezone. */
function isStillOpenToday(business: PublicBusiness): boolean {
  const hours = business.hours.find((h) => h.weekday === todayWeekday(business.timezone))
  if (!hours?.is_open) return false
  const nowHHMM = new Intl.DateTimeFormat('en-GB', { timeZone: business.timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date())
  return hours.sessions.some((s) => s.close_time.slice(0, 5) > nowHHMM)
}
const hhmm = (t: string) => t.slice(0, 5)

export default function BookingPage() {
  const { slug = '' } = useParams()
  const business = useBusiness(slug)

  useEffect(() => {
    if (business.data) {
      applyBrand(business.data.theme)
      document.title = `Book at ${business.data.name} · SlotEase`
    }
  }, [business.data])

  if (business.isPending) return <PageSkeleton />
  if (business.error?.status === 404) return <NotFoundBusiness />
  if (business.error) {
    return (
      <Shell>
        <ErrorBlock message={business.error.message} onRetry={() => business.refetch()} />
      </Shell>
    )
  }
  return <Booking business={business.data} />
}

function Booking({ business }: { business: PublicBusiness }) {
  const services = useServices(business.slug)
  const [service, setService] = useState<PublicService | null>(null)
  const today = todayIn(business.timezone)
  const [pickedDate, setDate] = useState<string | null>(null)
  const [slot, setSlot] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [note, setNote] = useState('')
  const [slotNotice, setSlotNotice] = useState<string | null>(null)
  const [done, setDone] = useState<BookingResponse | null>(null)

  const booking = useCreateBooking(business.slug)
  const timeSection = useRef<HTMLElement>(null)

  const days = useMemo(() => nextDays(today, business.booking_window_days + 1), [today, business.booking_window_days])
  const lastDay = days.at(-1)!.iso
  const openWeekdays = useMemo(() => new Set(business.hours.filter((h) => h.is_open).map((h) => h.weekday)), [business.hours])
  const closedForToday = !isStillOpenToday(business)
  const isOpen = (iso: string, weekday: number) => openWeekdays.has(weekday) && !(iso === today && closedForToday)

  // Until the visitor picks, show the first day that can still be booked.
  const firstBookable = days.find((d) => isOpen(d.iso, d.weekday))?.iso ?? today
  const date = pickedDate ?? firstBookable
  const slots = useSlots(business.slug, service?.id ?? null, date)

  const chosenSlot = slots.data?.slots.find((s) => s.start_time === slot) ?? null
  const fieldErrors = booking.error?.code === 'VALIDATION_ERROR' ? booking.error.fields : {}
  const ready = Boolean(service && chosenSlot && name.trim().length >= 2 && phone.trim().length >= 10)

  function pickService(s: PublicService) {
    setService(s)
    setSlot(null)
    setSlotNotice(null)
  }

  function pickDate(iso: string) {
    setDate(iso)
    setSlot(null)
    setSlotNotice(null)
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!service || !chosenSlot) return
    booking.mutate(
      { service_id: service.id, start_time: chosenSlot.start_time, name: name.trim(), phone: phone.trim(), note: note.trim() || undefined },
      {
        onSuccess: (res) => {
          setDone(res)
          window.scrollTo({ top: 0, behavior: 'smooth' })
        },
        onError: (err) => {
          if (['SLOT_TAKEN', 'SLOT_UNAVAILABLE', 'INVALID_DATE'].includes(err.code)) {
            setSlot(null)
            setSlotNotice(err.code === 'SLOT_TAKEN' ? 'Someone just booked that time. Please pick another.' : err.message)
            void slots.refetch()
            timeSection.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }
        },
      },
    )
  }

  if (done) {
    return (
      <Shell business={business}>
        <BookingConfirmed
          booking={done}
          business={business}
          onAnother={() => {
            setDone(null)
            setSlot(null)
            booking.reset()
            void slots.refetch()
          }}
        />
      </Shell>
    )
  }

  const generalError =
    booking.error && !['SLOT_TAKEN', 'SLOT_UNAVAILABLE', 'INVALID_DATE', 'VALIDATION_ERROR'].includes(booking.error.code)
      ? booking.error.message
      : null

  return (
    <Shell business={business}>
      <form onSubmit={submit} noValidate className="bk-layout">
        <div className="flex min-w-0 flex-col gap-5">
          <Step n={1} done={Boolean(service)} title="Choose a service" id="service">
            {services.isPending ? (
              <ListSkeleton rows={3} />
            ) : services.error ? (
              <ErrorBlock message="Couldn't load the services." onRetry={() => services.refetch()} />
            ) : services.data.length === 0 ? (
              <EmptyState>{business.name} hasn't listed any services yet. Please call them to book.</EmptyState>
            ) : (
              <div role="radiogroup" aria-labelledby="service" className="grid gap-3 sm:grid-cols-2">
                {services.data.map((s) => {
                  const selected = service?.id === s.id
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => pickService(s)}
                      className={cn('bk-service', selected && 'bk-service-on')}
                    >
                      <span className="bk-service-icon" aria-hidden>
                        <StyleIcon style={business.theme.style} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-bold text-ink">{s.name}</span>
                        <span className="block text-small text-muted">{formatDuration(s.duration_min)}</span>
                      </span>
                      <span className="num text-[15px] font-extrabold text-ink">{formatMoney(s.price)}</span>
                    </button>
                  )
                })}
              </div>
            )}
          </Step>

          <Step n={2} done={Boolean(chosenSlot)} title="Pick a day and time" id="day">
            <div className="grid gap-7 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
              <div className="bk-cal-panel">
                <MonthCalendar today={today} lastDay={lastDay} value={date} isOpen={isOpen} onChange={pickDate} />
              </div>
              <section ref={timeSection} aria-labelledby="time" className="bk-times-panel flex scroll-mt-6 flex-col gap-3">
                <h3 id="time" className="text-[16px] font-bold">
                  Pick a time{date ? <span className="font-medium text-muted"> · {longDate(date)}</span> : null}
                </h3>
                {slotNotice ? (
                  <p role="alert" className="rounded-[12px] bg-[var(--pill-warning-bg)] px-4 py-3 text-body text-[var(--pill-warning-ink)]">
                    {slotNotice}
                  </p>
                ) : null}
                {!service ? (
                  <EmptyState>Choose a service first. Times depend on how long it takes.</EmptyState>
                ) : slots.isPending ? (
                  <SlotSkeleton />
                ) : slots.error ? (
                  <ErrorBlock message={slots.error.message} onRetry={() => slots.refetch()} />
                ) : !slots.data.is_open ? (
                  <EmptyState>{business.name} is closed on this day. Please pick another day.</EmptyState>
                ) : slots.data.slots.length === 0 ? (
                  <EmptyState>Fully booked on this day. Please try another day.</EmptyState>
                ) : (
                  <SlotPicker slots={slots.data.slots} value={slot} onChange={(s) => { setSlot(s); setSlotNotice(null) }} />
                )}
              </section>
            </div>
          </Step>

          <Step n={3} done={ready} title="Your details" id="details">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Your name"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                error={fieldErrors.name}
                maxLength={80}
                required
              />
              <TextField
                label="Phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                hint="10-digit mobile number"
                error={fieldErrors.phone ? 'Enter a 10-digit mobile number' : undefined}
                required
              />
            </div>
            <TextArea
              label="Note for the team (optional)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={300}
              error={fieldErrors.note}
            />
          </Step>
        </div>

        <ConfirmPanel
          service={service}
          dateIso={date}
          time={chosenSlot ? formatTime(chosenSlot.start_time, business.timezone) : null}
          endTime={chosenSlot ? formatTime(chosenSlot.end_time, business.timezone) : null}
          person={name.trim() ? { name: name.trim(), phone: phone.trim() } : null}
          ready={ready}
          loading={booking.isPending}
          error={generalError}
        />
      </form>
    </Shell>
  )
}

// --- pieces -----------------------------------------------------------------------------------

function initials(name: string): string {
  const words = name.replace(/^dr\.?\s+/i, '').split(/\s+/).filter(Boolean)
  return (words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')
}

/** Cover photos for the business's type, taking turns; still when the visitor asks for less motion. */
function useCover(style: BrandStyle | undefined) {
  const list = COVERS[style ?? 'salon']
  const [index, setIndex] = useState(0)
  const reduce = useReducedMotion()
  useEffect(() => {
    if (reduce) return
    const t = window.setTimeout(() => setIndex((i) => (i + 1) % list.length), COVER_MS)
    return () => window.clearTimeout(t)
  }, [index, list.length, reduce])
  return { list, index }
}

function Shell({ business, children }: { business?: PublicBusiness; children: ReactNode }) {
  const today = business ? business.hours.find((h) => h.weekday === todayWeekday(business.timezone)) : undefined
  const { list, index } = useCover(business?.theme.style)
  return (
    <div className="bk num">
      <header className="bk-cover">
        {list.map((c, i) => (
          <img key={c} src={`/landing/cover-${c}.webp`} srcSet={c.endsWith('-1') ? `/landing/cover-${c}-sm.webp 800w, /landing/cover-${c}.webp 1600w` : undefined} sizes="100vw" alt="" className={cn('bk-cover-img', i === index && 'bk-cover-img-on')} decoding="async" fetchPriority={i === 0 ? 'high' : 'low'} />
        ))}
        <div className="bk-cover-shade" aria-hidden />
        <span className="bk-cover-dots" aria-hidden>
          {list.map((c, i) => <i key={c} className={cn(i === index && 'bk-cover-dot-on')} />)}
        </span>
        <div className="bk-cover-body">
          {business ? (
            <>
              {business.theme.logo_url ? (
                <img src={business.theme.logo_url} alt="" className="bk-logo object-cover" />
              ) : (
                <span className="bk-logo font-brand" aria-hidden>{initials(business.name)}</span>
              )}
              <div className="min-w-0">
                <h1 className="bk-name font-brand">{business.name}</h1>
                <p className="bk-pills">
                  <span>
                    <i className="bk-pill-dot" aria-hidden />
                    {!today?.is_open ? (
                      'Closed today.'
                    ) : !isStillOpenToday(business) ? (
                      'Closed for the rest of today.'
                    ) : (
                      <>
                        Open today{' '}
                        {today.sessions.map((s, i) => (
                          <span key={s.open_time} className="whitespace-nowrap">
                            {hhmm(s.open_time)}–{hhmm(s.close_time)}
                            {i < today.sessions.length - 1 ? ', ' : ''}
                          </span>
                        ))}
                      </>
                    )}
                  </span>
                  <a href={`tel:${business.phone}`}>Call {business.phone.replace(/^\+91/, '+91 ')}</a>
                  <span>Book online in under a minute.</span>
                </p>
              </div>
            </>
          ) : (
            <h1 className="bk-name">SlotEase</h1>
          )}
        </div>
      </header>
      <main className="bk-main">{children}</main>
    </div>
  )
}

function Step({ n, done, title, id, children }: { n: number; done: boolean; title: string; id: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="bk-step">
      <h2 id={id} className="bk-step-title">
        <span className={cn('bk-step-no', done && 'bk-step-done')} aria-hidden>
          {done ? '✓' : n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  )
}

function StyleIcon({ style }: { style: BrandStyle }) {
  const common = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  if (style === 'clinic')
    return (
      <svg {...common}><path d="M6 3v6a4 4 0 0 0 8 0V3" /><path d="M10 13v2a5 5 0 0 0 10 0v-2" /><circle cx="20" cy="11" r="2" /></svg>
    )
  if (style === 'wellness')
    return (
      <svg {...common}><path d="M3 12h4l3-8 4 16 3-8h4" /></svg>
    )
  return (
    <svg {...common}><circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12" /></svg>
  )
}

function ConfirmPanel({
  service,
  dateIso,
  time,
  endTime,
  person,
  ready,
  loading,
  error,
}: {
  service: PublicService | null
  dateIso: string | null
  time: string | null
  endTime: string | null
  person: { name: string; phone: string } | null
  ready: boolean
  loading: boolean
  error: string | null
}) {
  const reduce = useReducedMotion()
  const summary = [service?.name, dateIso && time ? `${shortDate(dateIso)} · ${time}` : null].filter(Boolean).join(' · ')
  const pay = service ? `${formatDuration(service.duration_min)} · ${formatMoney(service.price)}, pay at the visit` : 'No payment needed now'
  return (
    <aside className="bk-confirm" aria-label="Your booking">
      <div className="bk-confirm-inner">
        <AnimatePresence initial={false}>
          {error ? (
            <motion.div initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="lg:hidden">
              <ErrorBlock message={error} />
            </motion.div>
          ) : null}
        </AnimatePresence>

        <h2 className="bk-confirm-title max-lg:hidden">Your booking</h2>
        <ul className="bk-confirm-list max-lg:hidden">
          <li>
            <SummaryIcon kind="service" />
            <span><b>{service?.name ?? 'Choose a service'}</b><small>{service ? `${formatDuration(service.duration_min)} · ${formatMoney(service.price)}` : 'Step 1'}</small></span>
          </li>
          <li>
            <SummaryIcon kind="time" />
            <span><b>{dateIso && time ? shortDate(dateIso) : 'Pick a day and time'}</b><small>{time && endTime ? `${time} – ${endTime}` : 'Step 2'}</small></span>
          </li>
          <li>
            <SummaryIcon kind="person" />
            <span><b>{person?.name ?? 'Your details'}</b><small>{person?.phone || 'Step 3'}</small></span>
          </li>
        </ul>

        <div className="min-w-0 flex-1 lg:hidden">
          <p className="truncate text-body font-bold text-ink">{summary || 'Choose a service and a time'}</p>
          <p className="text-small text-muted">{pay}</p>
        </div>
        {error ? <p className="text-small text-negative max-lg:hidden">{error}</p> : null}
        <Button type="submit" variant="accent" size="lg" disabled={!ready} loading={loading} className="bk-confirm-btn">
          Confirm booking
        </Button>
        <p className="text-center text-small text-muted max-lg:hidden">{service ? `${formatMoney(service.price)}, pay at the visit` : 'No payment needed now'}</p>
      </div>
    </aside>
  )
}

function SummaryIcon({ kind }: { kind: 'service' | 'time' | 'person' }) {
  return (
    <span className="bk-sum-icon" aria-hidden>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        {kind === 'service' ? <path d="M4 7h16M4 12h16M4 17h10" /> : null}
        {kind === 'time' ? <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></> : null}
        {kind === 'person' ? <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></> : null}
      </svg>
    </span>
  )
}

function ListSkeleton({ rows }: { rows: number }) {
  return (
    <div className="overflow-hidden rounded-card border border-border bg-surface" aria-busy>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className={cn('flex h-16 items-center gap-4 px-5', i > 0 && 'border-t border-rule')}>
          <Skeleton className="size-5 rounded-full" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-4 w-14" />
        </div>
      ))}
    </div>
  )
}

function SlotSkeleton() {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-2" aria-busy aria-label="Loading times">
      {Array.from({ length: 8 }, (_, i) => (
        <Skeleton key={i} className="h-11" />
      ))}
    </div>
  )
}

function PageSkeleton() {
  return (
    <div className="min-h-dvh bg-ground" aria-busy>
      <div className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-[720px] flex-col gap-3 px-4 py-8 sm:px-6">
          <Skeleton className="h-12 w-64" />
          <Skeleton className="h-5 w-80 max-w-full" />
        </div>
      </div>
      <div className="mx-auto flex max-w-[720px] flex-col gap-4 px-4 pt-8 sm:px-6">
        <Skeleton className="h-6 w-40" />
        <ListSkeleton rows={3} />
      </div>
    </div>
  )
}

function NotFoundBusiness() {
  useEffect(() => {
    document.title = 'Business not found · SlotEase'
  }, [])
  return (
    <Shell>
      <div className="flex flex-col gap-4">
        <h2 className="text-section font-semibold">We couldn't find this booking page</h2>
        <p className="text-[16px] text-muted">
          The link may have a typo, or the business may have changed it. Please check with them for the right link.
        </p>
      </div>
    </Shell>
  )
}
