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
import { SlotPicker } from '../../components/brand/SlotPicker'
import { Watermark } from '../../components/brand/Watermark'
import { Wordmark } from '../../components/brand/Wordmark'
import { Button } from '../../components/ui/Button'
import { TextArea, TextField } from '../../components/ui/Field'
import { EmptyState, ErrorBlock, Skeleton } from '../../components/ui/States'
import { applyBrand } from '../../lib/brand'
import { cn } from '../../lib/cn'
import { formatDuration, formatMoney, formatTime } from '../../lib/format'
import { longDate, nextDays, shortDate, todayIn, todayWeekday, type DayOption } from './dates'
import { BookingConfirmed } from './BookingConfirmed'

const STRIP_DAYS = 14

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

  const days = useMemo(() => nextDays(today, STRIP_DAYS), [today])
  const openWeekdays = useMemo(() => new Set(business.hours.filter((h) => h.is_open).map((h) => h.weekday)), [business.hours])

  // Until the visitor picks, show the first day that can still be booked.
  const firstBookable = useMemo(() => {
    const closedForToday = !isStillOpenToday(business)
    return days.find((d) => openWeekdays.has(d.weekday) && !(d.isToday && closedForToday))?.iso ?? today
  }, [business, days, openWeekdays, today])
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
      <form onSubmit={submit} noValidate className="flex flex-col gap-10 pb-36">
        <Step title="Choose a service" id="service">
          {services.isPending ? (
            <ListSkeleton rows={3} />
          ) : services.error ? (
            <ErrorBlock message="Couldn't load the services." onRetry={() => services.refetch()} />
          ) : services.data.length === 0 ? (
            <EmptyState>{business.name} hasn't listed any services yet. Please call them to book.</EmptyState>
          ) : (
            <div role="radiogroup" aria-labelledby="service" className="overflow-hidden rounded-card border border-border bg-surface">
              {services.data.map((s, i) => {
                const selected = service?.id === s.id
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => pickService(s)}
                    className={cn(
                      'flex min-h-16 w-full items-center gap-4 px-4 text-left transition-colors sm:px-5',
                      i > 0 && 'border-t border-rule',
                      selected ? 'bg-accent-soft' : 'hover:bg-raised',
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        'grid size-5 flex-none place-items-center rounded-full border-2',
                        selected ? 'border-accent' : 'border-control',
                      )}
                    >
                      {selected ? <span className="size-2.5 rounded-full bg-accent" /> : null}
                    </span>
                    <span className="flex-1">
                      <span className={cn('block text-[16px] font-medium', selected ? 'text-accent-ink' : 'text-ink')}>{s.name}</span>
                      <span className="block text-body text-muted">{formatDuration(s.duration_min)}</span>
                    </span>
                    <span className="num text-[16px] font-medium">{formatMoney(s.price)}</span>
                  </button>
                )
              })}
            </div>
          )}
        </Step>

        <Step title="Pick a day" id="day">
          <DayStrip days={days} value={date} openWeekdays={openWeekdays} onChange={pickDate} />
          <label className="flex items-center gap-3 text-body text-muted">
            Or another date
            <input
              type="date"
              min={today}
              max={nextDays(today, business.booking_window_days + 1).at(-1)!.iso}
              value={date && !days.some((d) => d.iso === date) ? date : ''}
              onChange={(e) => e.target.value && pickDate(e.target.value)}
              className="h-10 rounded-[10px] border border-[#e8e8e8] bg-surface px-3 text-ink"
            />
          </label>
        </Step>

        <section ref={timeSection} aria-labelledby="time" className="flex scroll-mt-6 flex-col gap-4">
          <h2 id="time" className="text-section font-semibold">
            Pick a time{date ? <span className="font-normal text-muted"> · {longDate(date)}</span> : null}
          </h2>
          {slotNotice ? (
            <p role="alert" className="rounded-[8px] bg-[var(--pill-warning-bg)] px-4 py-3 text-body text-[var(--pill-warning-ink)]">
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

        <Step title="Your details" id="details">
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

        <ConfirmBar
          service={service}
          dateIso={date}
          time={chosenSlot ? formatTime(chosenSlot.start_time, business.timezone) : null}
          ready={ready}
          loading={booking.isPending}
          error={generalError}
        />
      </form>
    </Shell>
  )
}

// --- pieces -----------------------------------------------------------------------------------

function Shell({ business, children }: { business?: PublicBusiness; children: ReactNode }) {
  const today = business ? business.hours.find((h) => h.weekday === todayWeekday(business.timezone)) : undefined
  return (
    <div className="num min-h-dvh bg-ground">
      <header className="relative overflow-hidden border-b border-border bg-surface">
        <Watermark className="absolute -top-14 -right-16 size-40 sm:-top-12 sm:right-[max(-2.5rem,calc((100vw-720px)/2-7rem))] sm:size-56" />
        <div className="relative mx-auto flex max-w-[720px] flex-col gap-3 px-4 py-6 sm:px-6 sm:py-8">
          {business ? (
            <>
              <h1>
                <Wordmark name={business.name} logoUrl={business.theme.logo_url} size="lg" />
              </h1>
              <p className="num text-[16px] leading-6 text-muted">
                Book online in under a minute.{' '}
                {!today?.is_open ? (
                  'Closed today.'
                ) : !isStillOpenToday(business!) ? (
                  'Closed for the rest of today.'
                ) : (
                  <>
                    Open today{' '}
                    {today.sessions.map((s, i) => (
                      <span key={s.open_time} className="whitespace-nowrap">
                        {hhmm(s.open_time)}–{hhmm(s.close_time)}
                        {i < today.sessions.length - 1 ? ', ' : '.'}
                      </span>
                    ))}
                  </>
                )}{' '}
                <a href={`tel:${business.phone}`} className="font-medium text-ink underline-offset-2 hover:underline">
                  Call {business.phone.replace(/^\+91/, '+91 ')}
                </a>
              </p>
            </>
          ) : (
            <h1 className="text-[24px] leading-8 font-semibold">SlotEase</h1>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-[720px] px-4 pt-8 sm:px-6">{children}</main>
    </div>
  )
}

function Step({ title, id, children }: { title: string; id: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h2 id={id} className="text-section font-semibold">
        {title}
      </h2>
      {children}
    </section>
  )
}

function DayStrip({
  days,
  value,
  openWeekdays,
  onChange,
}: {
  days: DayOption[]
  value: string | null
  openWeekdays: Set<number>
  onChange: (iso: string) => void
}) {
  return (
    <div role="radiogroup" aria-label="Day" className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {days.map((d) => {
          const open = openWeekdays.has(d.weekday)
          const selected = d.iso === value
          return (
            <button
              key={d.iso}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`${d.dayName} ${d.dayNumber} ${d.month}${open ? '' : ', closed'}`}
              disabled={!open}
              onClick={() => onChange(d.iso)}
              className={cn(
                'flex h-[72px] min-w-0 flex-col items-center justify-center rounded-control border transition-colors',
                selected
                  ? 'border-accent bg-accent text-white'
                  : open
                    ? 'border-control bg-surface text-ink hover:border-accent hover:bg-accent-soft'
                    : 'border-transparent bg-raised text-muted',
              )}
            >
              <span className="text-small">{d.isToday ? 'Today' : d.dayName}</span>
              <span className="num text-[20px] leading-7 font-semibold">{d.dayNumber}</span>
              <span className="text-small">{open ? d.month : 'Closed'}</span>
            </button>
          )
        })}
    </div>
  )
}

function ConfirmBar({
  service,
  dateIso,
  time,
  ready,
  loading,
  error,
}: {
  service: PublicService | null
  dateIso: string | null
  time: string | null
  ready: boolean
  loading: boolean
  error: string | null
}) {
  const reduce = useReducedMotion()
  const summary = [service?.name, dateIso && time ? `${shortDate(dateIso)} · ${time}` : null].filter(Boolean).join(' · ')
  return (
    <div className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-[720px] flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:px-6">
        <AnimatePresence initial={false}>
          {error ? (
            <motion.div initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="sm:hidden">
              <ErrorBlock message={error} />
            </motion.div>
          ) : null}
        </AnimatePresence>
        <div className="min-w-0 flex-1">
          <p className="truncate text-body font-medium text-ink">{summary || 'Choose a service and a time'}</p>
          <p className="text-small text-muted">
            {service ? `${formatDuration(service.duration_min)} · ${formatMoney(service.price)}, pay at the visit` : 'No payment needed now'}
          </p>
          {error ? <p className="mt-1 text-small text-negative max-sm:hidden">{error}</p> : null}
        </div>
        <Button type="submit" variant="accent" size="lg" disabled={!ready} loading={loading} className="w-full sm:w-auto">
          Confirm booking
        </Button>
      </div>
    </div>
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
