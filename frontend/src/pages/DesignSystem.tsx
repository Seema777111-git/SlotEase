import { useEffect, useState } from 'react'
import { DayTimeline, type TimelineBooking, type TimelineSession } from '../components/brand/DayTimeline'
import { SlotPicker } from '../components/brand/SlotPicker'
import { Watermark } from '../components/brand/Watermark'
import { Wordmark } from '../components/brand/Wordmark'
import { Button } from '../components/ui/Button'
import { TextArea, TextField } from '../components/ui/Field'
import { KpiStrip } from '../components/ui/KpiStrip'
import { Panel, PanelHeader } from '../components/ui/Panel'
import { StatusPill, type AppointmentStatus } from '../components/ui/Pill'
import { EmptyState, ErrorBlock, Skeleton } from '../components/ui/States'
import { applyBrand, type Theme } from '../lib/brand'
import { formatMoney, formatPercent } from '../lib/format'

/**
 * Internal style guide (/design): every building block, rendered with the demo businesses'
 * real themes and sample data shaped like the API's, so the look can be checked in a browser.
 */

interface Demo {
  name: string
  theme: Theme
  sessions: TimelineSession[]
  today: { time: string; end: string; customer: string; service: string; price: number; status: AppointmentStatus }[]
  month: { bookings: number; noShowRate: number; revenue: number; busiest: string }
}

const DEMOS: Demo[] = [
  {
    name: 'Glow Salon',
    theme: { primary: '#B8336A', accent: '#C9822B', font: 'playfair', logo_url: null, style: 'salon' },
    sessions: [
      { open: '10:00', close: '14:00' },
      { open: '15:00', close: '20:00' },
    ],
    today: [
      { time: '10:00', end: '10:30', customer: 'Priya R', service: 'Haircut', price: 300, status: 'completed' },
      { time: '10:45', end: '11:00', customer: 'Arun K', service: 'Beard Trim', price: 150, status: 'no_show' },
      { time: '11:15', end: '12:15', customer: 'Divya M', service: 'Hair Spa', price: 800, status: 'completed' },
      { time: '15:00', end: '15:45', customer: 'Meena S', service: 'Facial', price: 900, status: 'cancelled' },
      { time: '17:30', end: '18:15', customer: 'Karthik S', service: 'Haircut + Beard', price: 400, status: 'booked' },
      { time: '18:30', end: '18:45', customer: 'Lakshmi V', service: 'Threading', price: 80, status: 'booked' },
    ],
    month: { bookings: 257, noShowRate: 11.7, revenue: 109300, busiest: 'Saturday' },
  },
  {
    name: 'Dr. Mehta Clinic',
    theme: { primary: '#1F5FA8', accent: '#2A8C82', font: 'inter', logo_url: null, style: 'clinic' },
    sessions: [
      { open: '09:00', close: '13:00' },
      { open: '14:00', close: '17:00' },
      { open: '18:00', close: '21:00' },
    ],
    today: [
      { time: '09:00', end: '09:15', customer: 'Ravi T', service: 'General Consultation', price: 400, status: 'completed' },
      { time: '09:15', end: '09:25', customer: 'Anitha G', service: 'Follow-up Visit', price: 200, status: 'completed' },
      { time: '10:30', end: '11:00', customer: 'Suresh B', service: 'Health Check-up', price: 900, status: 'no_show' },
      { time: '14:00', end: '14:15', customer: 'Kavya N', service: 'Child Consultation', price: 450, status: 'booked' },
      { time: '18:00', end: '18:15', customer: 'Ganesh P', service: 'General Consultation', price: 400, status: 'booked' },
    ],
    month: { bookings: 541, noShowRate: 9.3, revenue: 230400, busiest: 'Monday' },
  },
  {
    name: 'FlexPhysio',
    theme: { primary: '#2F7D5B', accent: '#C2622D', font: 'manrope', logo_url: null, style: 'wellness' },
    sessions: [
      { open: '08:00', close: '12:00' },
      { open: '16:00', close: '20:00' },
    ],
    today: [
      { time: '08:00', end: '09:00', customer: 'Harish K', service: 'Assessment', price: 800, status: 'completed' },
      { time: '09:15', end: '10:00', customer: 'Revathi S', service: 'Physio Session', price: 600, status: 'completed' },
      { time: '16:30', end: '17:15', customer: 'Ashwin R', service: 'Back Pain Therapy', price: 650, status: 'booked' },
    ],
    month: { bookings: 167, noShowRate: 6.5, revenue: 108150, busiest: 'Saturday' },
  },
]

const SLOTS = ['10:00', '10:15', '10:30', '11:00', '12:45', '15:00', '15:15', '16:30', '17:45', '18:00', '18:15', '19:15'].map(
  (label) => ({ start_time: `2026-10-28T${label}:00+05:30`, label }),
)

export default function DesignSystem() {
  const [index, setIndex] = useState(0)
  const [slot, setSlot] = useState<string | null>(SLOTS[4].start_time)
  const demo = DEMOS[index]

  useEffect(() => applyBrand(demo.theme), [demo])

  const active = demo.today.filter((a) => a.status !== 'cancelled')
  const revenue = active.filter((a) => a.status !== 'no_show').reduce((sum, a) => sum + a.price, 0)
  const noShows = demo.today.filter((a) => a.status === 'no_show').length
  const timeline: TimelineBooking[] = demo.today.map((a, i) => ({
    id: i,
    start: a.time,
    end: a.end,
    status: a.status,
    label: a.customer,
  }))

  return (
    <main className="mx-auto flex max-w-[1152px] flex-col gap-6 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[24px] leading-8 font-bold sm:text-title">SlotEase design system</h1>
          <p className="mt-1 text-[16px] text-muted">
            Every block in one business's colours. Switch the business to see its brand applied.
          </p>
        </div>
        <div role="radiogroup" aria-label="Business theme" className="flex gap-2">
          {DEMOS.map((d, i) => (
            <Button key={d.name} size="sm" variant={i === index ? 'primary' : 'secondary'} role="radio" aria-checked={i === index} onClick={() => setIndex(i)}>
              {d.name}
            </Button>
          ))}
        </div>
      </header>

      <section aria-labelledby="today" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Wordmark name={demo.name} logoUrl={demo.theme.logo_url} />
          <Button variant="accent" size="sm">
            New booking
          </Button>
        </div>
        <h2 id="today" className="text-section font-semibold">
          Today · {active.length} bookings, {noShows} no-show{noShows === 1 ? '' : 's'}
        </h2>
        <KpiStrip
          items={[
            { label: 'Bookings today', value: active.length, caption: 'not counting cancellations' },
            { label: 'No-shows today', value: noShows, tone: noShows ? 'negative' : 'default', caption: `of ${active.length} bookings` },
            { label: 'Est. revenue today', value: formatMoney(revenue), caption: 'completed + still booked' },
            { label: 'No-show rate, this month', value: formatPercent(demo.month.noShowRate), caption: `${demo.month.bookings} bookings · busiest ${demo.month.busiest}` },
          ]}
        />
        <Panel>
          <PanelHeader title="Today's timeline" aside={<span>Hatched = break</span>} />
          <div className="px-5 pt-2 pb-5">
            <DayTimeline sessions={demo.sessions} bookings={timeline} now="16:20" />
          </div>
        </Panel>
      </section>

      <section aria-labelledby="list" className="grid items-start gap-6 lg:grid-cols-[1fr_384px]">
        <Panel>
          <PanelHeader id="list" title="Appointments" aside={<span className="num">{demo.today.length} today</span>} />
          <table className="w-full text-body">
            <thead>
              <tr className="text-left text-small text-muted">
                <th className="px-5 py-2 font-normal">Time</th>
                <th className="py-2 font-normal">Customer</th>
                <th className="py-2 font-normal max-sm:hidden">Service</th>
                <th className="py-2 text-right font-normal">Price</th>
                <th className="px-5 py-2 text-right font-normal">Status</th>
              </tr>
            </thead>
            <tbody>
              {demo.today.map((a) => (
                <tr key={a.time} className="h-[var(--row-height)] border-t border-rule">
                  <td className="num px-5">{a.time}</td>
                  <td className="font-medium">
                    {a.customer}
                    <span className="block text-small font-normal text-muted sm:hidden">{a.service}</span>
                  </td>
                  <td className="text-muted max-sm:hidden">{a.service}</td>
                  <td className="num text-right">{formatMoney(a.price)}</td>
                  <td className="px-5 text-right">
                    <StatusPill status={a.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>

        <div className="flex flex-col gap-6">
          <Panel className="relative overflow-hidden">
            <Watermark className="absolute -top-10 -right-10 size-32" />
            <PanelHeader title="Book a slot" />
            <div className="flex flex-col gap-4 px-5 pt-2 pb-5">
              <SlotPicker slots={SLOTS.slice(0, 8)} value={slot} onChange={setSlot} />
              <TextField label="Your name" placeholder="e.g. Priya R" autoComplete="name" />
              <TextField label="Phone" type="tel" inputMode="tel" hint="WhatsApp number, 10 digits" autoComplete="tel" />
              <TextField label="Phone (showing an error)" error="Enter a 10-digit phone number" defaultValue="98400" type="tel" />
              <TextArea label="Note (optional)" placeholder="Anything the team should know" />
              <Button variant="accent" size="lg">
                Confirm booking
              </Button>
            </div>
          </Panel>
        </div>
      </section>

      <section aria-labelledby="states" className="flex flex-col gap-4">
        <h2 id="states" className="text-section font-semibold">
          States and controls
        </h2>
        <div className="grid gap-6 md:grid-cols-2">
          <Panel>
            <PanelHeader title="Loading" />
            <div className="flex flex-col gap-3 px-5 pt-2 pb-5">
              <Skeleton className="h-8 w-28" />
              <Skeleton className="h-[var(--row-height)] w-full" />
              <Skeleton className="h-[var(--row-height)] w-full" />
            </div>
          </Panel>
          <Panel>
            <PanelHeader title="Empty and error" />
            <div className="flex flex-col gap-3 px-5 pt-2 pb-5">
              <EmptyState action={<Button size="sm" variant="secondary">Add a service</Button>}>
                No services yet. Customers can book once you add one.
              </EmptyState>
              <ErrorBlock message="Couldn't load today's appointments. Last updated 09:14." onRetry={() => undefined} />
            </div>
          </Panel>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button>Save changes</Button>
          <Button variant="accent">Confirm booking</Button>
          <Button variant="secondary">Cancel</Button>
          <Button variant="text">View all</Button>
          <Button variant="danger">Delete service</Button>
          <Button loading>Saving</Button>
          <Button disabled>Disabled</Button>
          <StatusPill status="booked" />
          <StatusPill status="completed" />
          <StatusPill status="no_show" />
          <StatusPill status="cancelled" />
        </div>
      </section>
    </main>
  )
}
