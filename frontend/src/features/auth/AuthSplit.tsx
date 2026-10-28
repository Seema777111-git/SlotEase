import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import '@fontsource-variable/plus-jakarta-sans'
import { cn } from '../../lib/cn'
import './auth.css'

const PANELS = [
  { key: 'salon', tab: 'Salon', src: '/landing/auth-salon.webp', alt: 'A smiling woman after a haircut at a salon', slug: 'glow-salon' },
  { key: 'clinic', tab: 'Clinic', src: '/landing/auth-clinic.webp', alt: 'A smiling doctor in a white coat', slug: 'dr-mehta-clinic' },
  { key: 'physio', tab: 'Physio', src: '/landing/auth-physio.webp', alt: 'A physiotherapist checking a patient’s shoulder', slug: 'flexphysio' },
]
const PANEL_MS = 6000

/** The photo side: salon, clinic and physio take turns; the tabs pick one and stop the turn. */
function PhotoPanel() {
  const [index, setIndex] = useState(0)
  const [held, setHeld] = useState(false)
  const [still] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    if (held || still) return
    const t = window.setTimeout(() => setIndex((i) => (i + 1) % PANELS.length), PANEL_MS)
    return () => window.clearTimeout(t)
  }, [index, held, still])
  const panel = PANELS[index]

  return (
    <aside className="au-panel" aria-label="SlotEase for salons, clinics and physio centres">
      {PANELS.map((p, i) => (
        <img key={p.key} src={p.src} alt={i === index ? p.alt : ''} className={cn('au-panel-img', i === index && 'au-panel-img-on')} decoding="async" />
      ))}
      <div className="au-panel-shade" aria-hidden="true" />
      <div className="au-tabs" role="group" aria-label="Business type">
        {PANELS.map((p, i) => (
          <button
            key={p.key}
            type="button"
            className={cn('au-tab', i === index && 'au-tab-on')}
            aria-pressed={i === index}
            onClick={() => {
              setIndex(i)
              setHeld(true)
            }}
          >
            {p.tab}
          </button>
        ))}
      </div>
      <div className="au-card au-card-link">
        <span className="au-card-icon" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg>
        </span>
        <span>
          <b>Your booking link</b>
          <small>slotease.app/{panel.slug}</small>
        </span>
      </div>
      <div className="au-card au-card-count" aria-hidden="true">
        <small>Today’s bookings</small>
        <b>12</b>
        <span className="au-bars"><i /><i /><i /><i className="au-bar-on" /><i /></span>
      </div>
      <div className="au-panel-foot">
        <p className="au-panel-line">Your customers book.<br />You run the day.</p>
        <ul className="au-ticks">
          <li>Ready in about five minutes</li>
          <li>No app for your customers</li>
          <li>₹499 a month</li>
        </ul>
        <span className="au-dots" aria-hidden="true">
          {PANELS.map((p, i) => <i key={p.key} className={cn(i === index && 'au-dot-on')} />)}
        </span>
      </div>
    </aside>
  )
}

/** Sign-up and log-in screens: the form on warm white, a photo panel beside it (above it on a phone). */
export function AuthSplit({ title, lead, children, footer }: { title: string; lead: string; children: ReactNode; footer: ReactNode }) {
  useEffect(() => {
    document.title = `${title} · SlotEase`
  }, [title])
  return (
    <div className="au">
      <main className="au-main">
        <Link to="/" className="au-logo">
          <span className="au-logo-mark" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
          </span>
          SlotEase
        </Link>
        <div className="au-form">
          <nav className="au-switch" aria-label="Account">
            <NavLink to="/login" className={({ isActive }) => cn('au-switch-item', isActive && 'au-switch-on')}>
              Log in
            </NavLink>
            <NavLink to="/register" className={({ isActive }) => cn('au-switch-item', isActive && 'au-switch-on')}>
              Sign up
            </NavLink>
          </nav>
          <h1>{title}</h1>
          <p className="au-lead">{lead}</p>
          {children}
          <p className="au-foot">{footer}</p>
        </div>
      </main>
      <PhotoPanel />
    </div>
  )
}
