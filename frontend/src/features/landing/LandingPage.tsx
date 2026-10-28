import { lazy, Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import '@fontsource-variable/plus-jakarta-sans'
import { cn } from '../../lib/cn'
import BookingDemo from './BookingDemo'
import { FAQ, PLAN, SLIDES, STEPS, STRIP } from './content'
import './landing.css'

// three.js is the heaviest thing on the page; it loads after the words are already readable.
const Phone3D = lazy(() => import('./Phone3D'))

const SLIDE_MS = 6000

const Check = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12l5 5 9-10" />
  </svg>
)

const Logo = () => (
  <span className="lp-logo">
    <span className="lp-logo-mark" aria-hidden="true">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
    </span>
    SlotEase
  </span>
)

/** Entrance: each part rises in once as it scrolls into view; content stays visible without script. */
function useReveal() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const root = document.documentElement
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

/** Hero carousel: salon, clinic, physio. Advances on its own unless paused, hovered or motion is reduced. */
function useSlides() {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [still] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    if (paused || still) return
    const t = window.setTimeout(() => setIndex((i) => (i + 1) % SLIDES.length), SLIDE_MS)
    return () => window.clearTimeout(t)
  }, [index, paused, still])
  return { index, setIndex, paused, setPaused, running: !paused && !still }
}

/** Live 3D only where it pays: a wide screen with a mouse and motion allowed. Phones get a still of the same phone. */
function useLive3D() {
  const [capable] = useState(
    () => window.matchMedia('(min-width: 1024px) and (pointer: fine)').matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  // The still shows first; three.js loads on the visitor's first move, so it never delays the first screen.
  const [woken, setWoken] = useState(false)
  useEffect(() => {
    if (!capable) return
    const wake = () => setWoken(true)
    const events = ['pointermove', 'scroll', 'keydown'] as const
    events.forEach((e) => window.addEventListener(e, wake, { once: true, passive: true }))
    return () => events.forEach((e) => window.removeEventListener(e, wake))
  }, [capable])
  return capable && woken
}

export default function LandingPage() {
  useReveal()
  const live3D = useLive3D()
  const { index, setIndex, setPaused, running } = useSlides()
  const slide = SLIDES[index]
  const [openFaq, setOpenFaq] = useState(0)

  useEffect(() => {
    document.title = 'SlotEase · Online booking for salons, clinics and physio'
  }, [])

  return (
    <div className="lp">
      <a href="#main" className="lp-skip">Skip to content</a>

      <header
        className="lp-hero"
        onPointerEnter={() => setPaused(true)}
        onPointerLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        {SLIDES.map((s, i) => (
          <img
            key={s.key}
            src={s.bg}
            srcSet={`${s.bg.replace('.webp', '-sm.webp')} 900w, ${s.bg} 1920w`}
            sizes="100vw"
            alt=""
            className={cn('lp-hero-bg', i === index && 'lp-hero-bg-on')}
            style={{ objectPosition: s.bgPosition }}
            fetchPriority={i === 0 ? 'high' : 'low'}
            decoding="async"
          />
        ))}
        <div className="lp-hero-shade" aria-hidden="true" />

        <nav className="lp-nav lp-wrap" aria-label="Main">
          <Logo />
          <span className="lp-nav-links">
            <a href="#how">How it works</a>
            <a href="#pricing">Pricing</a>
            <a href="#faq">Questions</a>
          </span>
          <span className="lp-nav-actions">
            <Link to="/login">Log in</Link>
            <Link to="/register" className="lp-btn lp-btn-light lp-btn-sm">Sign up</Link>
          </span>
        </nav>

        <div className="lp-hero-body lp-wrap">
          <div className="lp-hero-copy">
            <span className="lp-chip">For salons, clinics and physio centres</span>
            <h1>
              Bookings that <span className="lp-grad">never clash.</span>
            </h1>
            <p className="lp-hero-lead">Online bookings for salons and clinics. Your customers pick a free time. No app, no phone calls.</p>
            <div className="lp-hero-actions">
              <Link to="/register" className="lp-btn lp-btn-primary" aria-label="Start: create your booking page">Start free trial →</Link>
              <Link to={`/${slide.slug}`} className="lp-btn lp-btn-glass">See a booking page</Link>
            </div>
            <p className="lp-hero-ticks">
              <span><Check /> 15-minute slots, your breaks kept</span>
              <span><Check /> ₹499 a month after the trial</span>
            </p>
            <div className="lp-tabs" role="group" aria-label="Business type">
              {SLIDES.map((s, i) => (
                <button key={s.key} type="button" className={cn('lp-tab', i === index && 'lp-tab-on')} aria-pressed={i === index} onClick={() => setIndex(i)}>
                  {s.tab}
                </button>
              ))}
              <span className={cn('lp-tab-bar', running && 'lp-tab-bar-run')} key={`${index}-${running}`} aria-hidden="true">
                <i />
              </span>
            </div>
            <p className="lp-sr" aria-live="polite">Showing {slide.name}, a {slide.tab.toLowerCase()} booking page.</p>
          </div>

          <div className="lp-hero-visual">
            {live3D ? (
              <Suspense fallback={null}>
                <Phone3D slide={slide} />
              </Suspense>
            ) : (
              SLIDES.map((s, i) => (
                <img
                  key={s.key}
                  src={`/landing/phone-${s.key}.webp`}
                  alt=""
                  aria-hidden="true"
                  className={cn('lp-phone-still', i === index && 'lp-phone-still-on')}
                  loading={i === 0 ? 'eager' : 'lazy'}
                  decoding="async"
                />
              ))
            )}
            <div className="lp-float lp-float-booked" key={slide.key}>
              <span className="lp-tick"><Check /></span>
              <span>
                <b>Booked!</b>
                <small>{slide.booked} · APT-0007</small>
              </span>
            </div>
            <div className="lp-float lp-float-taken">
              <span className="lp-dot" aria-hidden="true" />This slot was just booked
            </div>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="lp-strip" aria-labelledby="built">
          <div className="lp-wrap lp-center lp-reveal">
            <p className="lp-eyebrow">Built for you</p>
            <h2 id="built">Made for every kind<br />of appointment.</h2>
            <p className="lp-lead">Salons · Beauty parlours · Clinics · Physio centres. Each business gets its own page, colours and hours.</p>
          </div>
          <div className="lp-rows">
            {STRIP.map((row, r) => (
              <div key={r} className={cn('lp-row', r === 1 && 'lp-row-back')}>
                {[0, 1].map((copy) => (
                  <ul key={copy} className="lp-row-set" aria-hidden={copy === 1}>
                    {row.map((p) => (
                      <li key={p.src} className="lp-photo">
                        <img src={`/landing/${p.src}.webp`} alt={copy === 0 ? p.alt : ''} loading="lazy" decoding="async" width="300" height="360" style={p.position ? { objectPosition: p.position } : undefined} />
                        <span>{p.label}</span>
                      </li>
                    ))}
                  </ul>
                ))}
              </div>
            ))}
          </div>
          <div className="lp-center">
            <Link to="/glow-salon" className="lp-btn lp-btn-dark">See a booking page →</Link>
          </div>
        </section>

        <section className="lp-wrap lp-section" aria-labelledby="pick">
          <div className="lp-soft">
            <div className="lp-soft-inner">
              <div className="lp-reveal">
                <span className="lp-chip lp-chip-soft">For your customers</span>
                <h2 id="pick" className="lp-h2-md">Your customers pick a free time.</h2>
                <p className="lp-lead">Only real gaps show: your hours, your breaks and how long each service takes. No app. No login. Just a name and number.</p>
                <div className="lp-stepper" aria-hidden="true">
                  <span>1 · Day</span><span>2 · Time</span><span className="lp-stepper-on">3 · Book</span>
                </div>
              </div>
              <BookingDemo />
            </div>
          </div>
        </section>

        <section id="how" className="lp-wrap lp-section lp-how" aria-labelledby="how-title">
          <figure className="lp-how-pic lp-reveal">
            <img src="/landing/hairwash.webp" alt="A customer relaxing during a hair wash at a salon" loading="lazy" decoding="async" width="900" height="1350" />
            <figcaption className="lp-float lp-float-static">
              <span className="lp-dot" aria-hidden="true" />This slot was just booked. Next free: 16:00
            </figcaption>
          </figure>
          <div>
            <p className="lp-eyebrow">How it works</p>
            <h2 id="how-title">Waiting is the<br />worst part.</h2>
            <ol className="lp-steps">
              {STEPS.map(([title, text], i) => (
                <li key={title} className="lp-reveal">
                  <span className={cn('lp-step-no', i === STEPS.length - 1 && 'lp-step-no-on')}>{String(i + 1).padStart(2, '0')}</span>
                  <span>
                    <b>{title}</b>
                    {text}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="lp-wrap lp-section" aria-labelledby="day">
          <div className="lp-day">
            <div className="lp-reveal">
              <p className="lp-eyebrow lp-eyebrow-ink">For the owner</p>
              <h2 id="day">Your day on<br />one screen.</h2>
              <p className="lp-lead lp-lead-ink">Bookings, no-shows and the money still to come. One tap for Done or No-show. WhatsApp confirmation ready to send.</p>
              <Link to="/login?demo=1" className="lp-btn lp-btn-dark">Open the demo dashboard</Link>
            </div>
            <div className="lp-board" role="img" aria-label="The Today screen: 12 bookings, 1 no-show, ₹4,850 expected, and the day's appointments by status">
              <div className="lp-board-head">
                <span><b>Today</b><small>Next: Karthik S · Haircut + beard at 17:30</small></span>
                <span className="lp-board-link">Copy booking link</span>
              </div>
              <div className="lp-board-kpis">
                <span className="k1"><small>Bookings</small><b>12</b></span>
                <span className="k2"><small>No-shows</small><b>1</b></span>
                <span className="k3"><small>Est. revenue</small><b>₹4,850</b></span>
                <span className="k4"><small>No-show rate</small><b>6%</b></span>
              </div>
              <div className="lp-board-rows">
                <i>09:30</i><span className="r-done">Priya R · Haircut<em>Done</em></span>
                <i>10:45</i><span className="r-miss">Arun K · Beard trim<em>No-show</em></span>
                <i>14:00</i><span className="r-break">Lunch break</span>
                <i>15:45</i><span className="r-booked">Meena S · Facial<em>Booked</em></span>
                <i>17:30</i><span className="r-booked2">Karthik S · Haircut + beard<em>Booked</em></span>
              </div>
            </div>
          </div>
        </section>

        <section id="pricing" className="lp-price" aria-labelledby="price-title">
          <div className="lp-wrap lp-price-inner">
            <div className="lp-reveal">
              <p className="lp-eyebrow lp-eyebrow-light">Pricing</p>
              <h2 id="price-title" className="lp-h2-xl">Try it free.<br /><span>Then ₹499 a month.</span></h2>
              <p className="lp-lead lp-lead-light">One plan, everything in. Create your booking page. It takes about five minutes.</p>
            </div>
            <div className="lp-plan lp-reveal">
              <p className="lp-plan-price"><b>₹499</b> / month</p>
              <ul>
                {PLAN.map((p) => <li key={p}><Check />{p}</li>)}
              </ul>
              <Link to="/register" className="lp-btn lp-btn-primary lp-btn-block">Start free trial →</Link>
            </div>
          </div>
        </section>

        <section id="faq" className="lp-wrap lp-section lp-faq" aria-labelledby="faq-title">
          <div>
            <p className="lp-eyebrow">Questions</p>
            <h2 id="faq-title">Asked by owners like you.</h2>
          </div>
          <div className="lp-faq-list">
            {FAQ.map(([q, a], i) => {
              const open = openFaq === i
              return (
                <div key={q} className={cn('lp-q', open && 'lp-q-open')}>
                  <h3>
                    <button type="button" aria-expanded={open} aria-controls={`faq-${i}`} onClick={() => setOpenFaq(open ? -1 : i)}>
                      {q}
                      <span aria-hidden="true">{open ? '–' : '+'}</span>
                    </button>
                  </h3>
                  <p id={`faq-${i}`} hidden={!open}>{a}</p>
                </div>
              )
            })}
          </div>
        </section>

        <section className="lp-wrap lp-section-end">
          <div className="lp-cta">
            <h2>Create your booking page. It takes about five minutes.</h2>
            <Link to="/register" className="lp-btn lp-btn-white">Start free trial →</Link>
          </div>
        </section>
      </main>

      <footer className="lp-foot">
        <div className="lp-wrap lp-foot-grid">
          <div>
            <Logo />
            <p>Online booking for salons, clinics and physiotherapy centres.</p>
          </div>
          <nav aria-label="Product">
            <b>Product</b>
            <Link to="/login?demo=1">Try the demo</Link>
            <Link to="/register">Create a page</Link>
            <Link to="/login">Log in</Link>
          </nav>
          <nav aria-label="Demo booking pages">
            <b>See a booking page</b>
            <Link to="/glow-salon">Glow Salon</Link>
            <Link to="/dr-mehta-clinic">Dr. Mehta Clinic</Link>
            <Link to="/flexphysio">FlexPhysio</Link>
          </nav>
          <div>
            <b>Credits</b>
            <a href="https://www.pexels.com/" rel="noopener noreferrer" target="_blank">Photos: Pexels</a>
          </div>
        </div>
        <p className="lp-wrap lp-foot-note">© 2026 SlotEase. Demo businesses and bookings on this site are sample data.</p>
      </footer>
    </div>
  )
}
