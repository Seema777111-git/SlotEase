import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { SplitFlapBoard, type BoardDay } from './SplitFlapBoard'
import './landing.css'

/**
 * SlotEase's public page, dressed as a railway departure board (Taste Skill direction
 * "Dressed as something else", seed 1841229412; pricing redrawn to "The ticket" because there
 * is one plan). Idea: the reception's paper diary becomes a live board where a slot can be
 * taken only once. Live thing: the giant slot in "One slot, one booking".
 */

const DAYS: BoardDay[] = [
  {
    title: 'Glow Salon · Saturday',
    rows: [
      { time: '10:00', name: 'Priya R', service: 'Haircut', status: 'DONE' },
      { time: '11:15', name: 'Divya M', service: 'Hair spa', status: 'DONE' },
      { time: '14:00', name: '', service: 'Lunch break', status: 'BREAK' },
      { time: '17:30', name: 'Karthik S', service: 'Haircut+Beard', status: 'BOOKED' },
      { time: '18:30', name: 'Lakshmi V', service: 'Threading', status: 'BOOKED' },
      { time: '19:15', name: '', service: '', status: 'FREE' },
    ],
  },
  {
    title: 'Dr. Mehta Clinic · Monday',
    rows: [
      { time: '09:00', name: 'Ravi T', service: 'Consultation', status: 'DONE' },
      { time: '09:15', name: 'Anitha G', service: 'Follow-up', status: 'DONE' },
      { time: '13:00', name: '', service: 'Lunch break', status: 'BREAK' },
      { time: '14:00', name: 'Kavya N', service: 'Child consult', status: 'BOOKED' },
      { time: '17:00', name: '', service: 'Evening break', status: 'BREAK' },
      { time: '18:00', name: 'Ganesh P', service: 'Consultation', status: 'BOOKED' },
    ],
  },
  {
    title: 'FlexPhysio · Wednesday',
    rows: [
      { time: '08:00', name: 'Harish K', service: 'Assessment', status: 'DONE' },
      { time: '09:15', name: 'Revathi S', service: 'Physio session', status: 'DONE' },
      { time: '12:00', name: '', service: 'Break', status: 'BREAK' },
      { time: '16:30', name: 'Ashwin R', service: 'Back pain', status: 'BOOKED' },
      { time: '17:15', name: '', service: '', status: 'FREE' },
      { time: '18:00', name: 'Nithya N', service: 'Sports massage', status: 'BOOKED' },
    ],
  },
]

const LINEUP: { heading: string; rows: [string, string, string, string][] }[] = [
  {
    heading: 'Monday at Dr. Mehta Clinic',
    rows: [
      ['Ravi T', 'General consultation', 'Done', '09:00 – 09:15'],
      ['Anitha G', 'Follow-up visit', 'Done', '09:15 – 09:25'],
      ['Suresh B', 'Health check-up', 'No-show', '10:30 – 11:00'],
      ['LUNCH BREAK', '', '', '13:00 – 14:00'],
      ['Kavya N', 'Child consultation', 'Booked', '14:00 – 14:15'],
      ['Meena S', 'General consultation', 'Booked', '15:30 – 15:45'],
      ['EVENING BREAK', '', '', '17:00 – 18:00'],
      ['Ganesh P', 'General consultation', 'Booked', '18:00 – 18:15'],
    ],
  },
  {
    heading: 'Saturday at Glow Salon',
    rows: [
      ['Priya R', 'Haircut', 'Done', '10:00 – 10:30'],
      ['Arun K', 'Beard trim', 'No-show', '10:45 – 11:00'],
      ['Divya M', 'Hair spa', 'Done', '11:15 – 12:15'],
      ['LUNCH BREAK', '', '', '14:00 – 15:00'],
      ['Karthik S', 'Haircut + beard', 'Booked', '17:30 – 18:15'],
      ['Lakshmi V', 'Threading', 'Booked', '18:30 – 18:45'],
    ],
  },
]

const STEPS: [string, string][] = [
  ['First, share your link.', 'slotease.app/glow-salon on WhatsApp, Instagram or a QR card at the counter.'],
  ['Then customers pick a free time.', 'Only real gaps show: your hours, your breaks and how long each service takes.'],
  ['You see it on today’s board.', 'Each booking lands on your dashboard with its own reference number.'],
  ['Nobody gets the same slot.', 'The database itself refuses a second booking, and the customer sees the next free times.'],
]

const NOTES_LEFT: [string, string, number][] = [
  ['Today’s numbers', 'Bookings, no-shows and the money still to come, counted from the rows below.', 8],
  ['The day at a glance', 'One strip from opening to closing; breaks are hatched so nobody books lunch.', 33],
  ['Done or no-show', 'One tap once the time has started. Your no-show rate follows.', 60],
]
const NOTES_RIGHT: [string, string, number][] = [
  ['Your booking link', 'Copy it from the top of the screen and paste it anywhere.', 2],
  ['Who is next', 'The line under the title names the next customer and what they booked.', 18],
  ['WhatsApp confirmation', 'Opens WhatsApp with the booking typed in. You press send.', 74],
]

const FAQ: [string, string][] = [
  ['Do my customers need an app?', 'No. Your page opens in any phone browser. They pick a time, type their name and number, and get a booking ID.'],
  ['Does SlotEase send WhatsApp messages?', 'Not on its own yet. After booking, the customer and you each get a WhatsApp button with the message already typed. Automatic reminders are planned.'],
  ['Can customers pay online?', 'Not yet. They pay at the visit, as today. Advance payment through Razorpay is planned to cut no-shows further.'],
  ['We close for lunch and in the evening.', 'Set up to three sessions a day. Nothing can be booked in the gaps, and a service never runs into a break.'],
  ['Can each staff member have a calendar?', 'Not yet. Today there is one calendar per business; separate staff calendars are planned.'],
  ['Who can see my customers?', 'Only you. Every business is kept apart, and each screen is tested so one business can never read another’s bookings.'],
]

const CREDITS = [
  '“At the Railway Station”, Alfred Stevens, c. 1874, public domain, Art Institute of Chicago',
  '“Railway station departure board in Winterthur”, Marek Ślusarczyk (Tupungato), CC BY 3.0, Wikimedia Commons',
  '“Flap type train departures board”, Kaidai, CC BY-SA 3.0, Wikimedia Commons',
  '“Adelaide–Port Pirie goods train timetable”, South Australian Railways, 1955, public domain, Wikimedia Commons',
]

/** Entrance: each section's parts rise in once, staggered; content stays visible without script. */
function useReveal() {
  useEffect(() => {
    const root = document.documentElement
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    root.classList.add('lp-js')
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('lp-in')
            io.unobserve(e.target)
          }
        }),
      { rootMargin: '0px 0px -10% 0px' },
    )
    document.querySelectorAll('.lp-reveal').forEach((el) => io.observe(el))
    return () => {
      io.disconnect()
      root.classList.remove('lp-js')
    }
  }, [])
}

function useFonts() {
  useEffect(() => {
    const id = 'lp-fonts'
    if (document.getElementById(id)) return
    const link = document.createElement('link')
    link.id = id
    link.rel = 'stylesheet'
    link.href = 'https://fonts.googleapis.com/css2?family=Bebas+Neue&family=EB+Garamond:ital,wght@0,400;0,500;1,400&display=swap'
    document.head.appendChild(link)
  }, [])
}

export default function LandingPage() {
  useFonts()
  useReveal()
  useEffect(() => {
    document.title = 'SlotEase · Online booking for salons, clinics and physio'
  }, [])

  return (
    <div className="lp">
      <header className="lp-hero">
        <nav className="lp-nav" aria-label="Main">
          <span className="lp-nav-mark">SlotEase</span>
          <span className="lp-nav-links">
            <Link to="/login">Log in</Link>
            <Link to="/login?demo=1" className="lp-nav-demo">Try the demo</Link>
          </span>
        </nav>
        <SplitFlapBoard days={DAYS} />
        <h1 className="lp-wordmark">
          <span>SlotEase</span>
        </h1>
        <p className="lp-hero-line">Online bookings for salons and clinics that never clash.</p>
        <div className="lp-hero-row">
          <span>15-minute slots, your breaks kept</span>
          <Link to="/register" className="lp-hero-action">₹499 a month · Start</Link>
          <span>No app for your customers</span>
        </div>
      </header>

      <section className="lp-problem" aria-labelledby="problem">
        <figure className="lp-problem-pic lp-reveal">
          <img src="/assets/at-the-railway-station.jpg" width="1631" height="2250" alt="A painting of a woman in a shawl waiting on a red bench at a railway station" loading="lazy" decoding="async" />
          <figcaption>At the Railway Station, Alfred Stevens, about 1874</figcaption>
        </figure>
        <div className="lp-problem-text lp-reveal">
          <h2 id="problem">Waiting is the worst part.</h2>
          <p className="lp-lead">
            Calls in the middle of a haircut. WhatsApp threads at midnight. Two people who were both told five-thirty. A diary
            nobody else can read.
          </p>
          <p>
            SlotEase moves booking to a link. Customers see only the times that are really free and book in about thirty
            seconds. You see the whole day on one screen.
          </p>
        </div>
      </section>

      <SlotShowcase />

      <section className="lp-steps" aria-labelledby="step-1">
        {STEPS.map(([line, sentence], i) => (
          <div key={line} className="lp-step lp-reveal" style={{ ['--i' as string]: i }}>
            {i === 0 ? <h2 id="step-1" className="lp-step-line">{line}</h2> : <p className="lp-step-line">{line}</p>}
            <p className="lp-step-text">{sentence}</p>
          </div>
        ))}
      </section>

      <figure className="lp-rest">
        <img src="/assets/039-bahnhof-winterthur-railway-station-departure-board.jpg" width="1920" height="1339" alt="A large blue departure board in a station hall listing the next trains with times and platforms" loading="lazy" decoding="async" />
        <figcaption>
          <span>A departure board does one job: everyone knows what is next. Your booking page does the same.</span>
          <span>Winterthur station, Switzerland</span>
        </figcaption>
      </figure>

      <section className="lp-features" aria-labelledby="features">
        <h2 id="features" className="lp-features-title lp-reveal">Your day on one screen</h2>
        <div className="lp-features-plate">
          <ul className="lp-notes lp-notes-left">
            {NOTES_LEFT.map(([t, d, top]) => (
              <li key={t} style={{ top: `${top}%` }} className="lp-reveal">
                <strong>{t}</strong>
                {d}
              </li>
            ))}
          </ul>
          <TodayFragment />
          <ul className="lp-notes lp-notes-right">
            {NOTES_RIGHT.map(([t, d, top]) => (
              <li key={t} style={{ top: `${top}%` }} className="lp-reveal">
                <strong>{t}</strong>
                {d}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="lp-lineup" aria-labelledby="lineup">
        <h2 id="lineup" className="lp-sr">What a day looks like</h2>
        <img className="lp-lineup-strip" src="/assets/flap-type-train-departures-board.jpg" width="1024" height="495" alt="An old split-flap train departures board with red times" loading="lazy" decoding="async" />
        {LINEUP.map((day) => (
          <div key={day.heading} className="lp-lineup-day">
            <h3 className="lp-lineup-heading">{day.heading}</h3>
            <table className="lp-lineup-table">
              <thead className="lp-sr">
                <tr><th>Customer</th><th>Service</th><th>Status</th><th>Time</th></tr>
              </thead>
              <tbody>
                {day.rows.map(([who, what, status, time]) => (
                  <tr key={time} data-break={!what || undefined} className="lp-reveal">
                    <td>{who}</td>
                    <td>{what}</td>
                    <td>{status}</td>
                    <td>{time}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </section>

      <section className="lp-pricing" aria-labelledby="pricing">
        <img className="lp-pricing-ground" src="/assets/adelaide-mile-end-port-pirie-goods-train.jpg" width="1264" height="1327" alt="" loading="lazy" decoding="async" />
        <div className="lp-ticket lp-reveal">
          <div className="lp-ticket-main">
            <h2 id="pricing">One plan, everything in</h2>
            <ul>
              <li>Unlimited bookings and customers</li>
              <li>Your booking page in your colours</li>
              <li>Today, week and monthly stats</li>
              <li>WhatsApp messages ready to send</li>
            </ul>
          </div>
          <div className="lp-ticket-stub">
            <p className="lp-ticket-price">
              ₹499<span>a month</span>
            </p>
            <Link to="/register" className="lp-ticket-action">Start your page</Link>
          </div>
        </div>
      </section>

      <section className="lp-faq" aria-labelledby="faq">
        <div className="lp-faq-head">
          <h2 id="faq">Questions</h2>
        </div>
        {FAQ.map(([q, a]) => (
          <div key={q} className="lp-faq-band">
            <h3 className="lp-reveal">{q}</h3>
            <p className="lp-reveal">{a}</p>
          </div>
        ))}
      </section>

      <Link to="/register" className="lp-cta" aria-label="Start: create your booking page">
        <span className="lp-cta-note">Create your booking page. It takes about five minutes.</span>
        <svg className="lp-cta-arrow" viewBox="0 0 48 48" aria-hidden><path d="M12 36 36 12M16 12h20v20" fill="none" stroke="currentColor" strokeWidth="4" /></svg>
        <span className="lp-cta-word" aria-hidden>START</span>
      </Link>

      <footer className="lp-footer">
        <div className="lp-footer-cols">
          <ul>
            <li>SlotEase</li>
            <li>Online booking for salons, clinics and physiotherapy centres.</li>
          </ul>
          <ul>
            <li>Product</li>
            <li><Link to="/login?demo=1">Try the demo</Link></li>
            <li><Link to="/register">Create a page</Link></li>
            <li><Link to="/login">Log in</Link></li>
          </ul>
          <ul>
            <li>See a booking page</li>
            <li><Link to="/glow-salon">Glow Salon</Link></li>
            <li><Link to="/dr-mehta-clinic">Dr. Mehta Clinic</Link></li>
            <li><Link to="/flexphysio">FlexPhysio</Link></li>
          </ul>
          <ul>
            <li>Pictures</li>
            {CREDITS.map((c) => <li key={c}>{c}</li>)}
          </ul>
        </div>
        <svg className="lp-footer-mark" viewBox="0 0 520 100" role="img" aria-label="SlotEase">
          <text x="0" y="92" textLength="520" lengthAdjust="spacingAndGlyphs">SLOTEASE</text>
        </svg>
        <p className="lp-footer-legal">© 2026 SlotEase. Demo businesses and bookings on this site are sample data.</p>
      </footer>
    </div>
  )
}

/** The live thing: one slot, blown up. Book it once; a second visitor is refused. */
function SlotShowcase() {
  const [state, setState] = useState<'free' | 'booked' | 'refused'>('free')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const press = () => {
    if (state === 'free') setState('booked')
    else {
      setState('refused')
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setState('booked'), 2400)
    }
  }
  const word = state === 'free' ? 'free' : 'taken'
  return (
    <section className="lp-show" data-state={state} aria-labelledby="show">
      <div className="lp-show-copy">
        <h2 id="show">This slot is {word}.</h2>
        <p>
          {state === 'free'
            ? 'Book this slot. Then press it again, as if you were a second customer on another phone.'
            : state === 'booked'
              ? 'Booked. Now press it again, as the second customer.'
              : 'Refused. The second customer is told it was just booked and sees the next free times.'}
        </p>
        {state !== 'free' ? (
          <button type="button" className="lp-show-reset" onClick={() => setState('free')}>
            Free the slot again
          </button>
        ) : null}
      </div>
      <button type="button" className="lp-slot" data-ui onClick={press} aria-live="polite">
        <span className="lp-slot-time">5:30<small>pm</small></span>
        <span className="lp-slot-meta">Sat 31 Oct · Haircut + beard · 45 min</span>
        <span className="lp-slot-state">
          {state === 'free' ? 'Free · tap to book' : state === 'booked' ? 'Booked · APT-20261031-0007' : 'This slot was just booked'}
        </span>
      </button>
    </section>
  )
}

/** A real slice of the Today screen, at true size, built from the app's own look. */
function TodayFragment() {
  const rows: [string, string, string, 'done' | 'noshow' | 'booked'][] = [
    ['10:00 am', 'Priya R', 'Haircut', 'done'],
    ['10:45 am', 'Arun K', 'Beard trim', 'noshow'],
    ['11:15 am', 'Divya M', 'Hair spa', 'done'],
    ['5:30 pm', 'Karthik S', 'Haircut + beard', 'booked'],
    ['6:30 pm', 'Lakshmi V', 'Threading', 'booked'],
  ]
  const label = { done: 'Completed', noshow: 'No-show', booked: 'Booked' }
  return (
    <div className="lp-app" data-ui aria-label="The SlotEase Today screen">
      <div className="lp-app-top">
        <div>
          <p className="lp-app-title">Today</p>
          <p className="lp-app-sub">Saturday, 31 October · Next: 5:30 pm Karthik S</p>
        </div>
        <span className="lp-app-btn">Copy booking link</span>
      </div>
      <dl className="lp-app-kpis">
        <div><dt>Bookings</dt><dd>5</dd></div>
        <div><dt>No-shows</dt><dd className="lp-neg">1</dd></div>
        <div><dt>Est. revenue</dt><dd>₹1,580</dd></div>
      </dl>
      <div className="lp-app-strip">
        <span style={{ left: '0%', width: '6%' }} className="k-done" />
        <span style={{ left: '7.5%', width: '2.5%' }} className="k-noshow" />
        <span style={{ left: '11%', width: '11%' }} className="k-done" />
        <span className="k-break" style={{ left: '44%', width: '11%' }} />
        <span style={{ left: '83%', width: '8%' }} className="k-booked" />
        <span style={{ left: '94%', width: '3%' }} className="k-booked" />
      </div>
      <ul className="lp-app-rows">
        {rows.map(([t, n, s, k]) => (
          <li key={t}>
            <span>{t}</span>
            <span><b>{n}</b>{s}</span>
            <span className={`lp-pill p-${k}`}>{label[k]}</span>
            {k === 'booked' ? <span className="lp-app-act">Done · No-show</span> : <span className="lp-app-act lp-muted">Undo</span>}
          </li>
        ))}
      </ul>
    </div>
  )
}
