import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../api/auth'
import { toApiError } from '../../api/client'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/Field'
import { ErrorBlock } from '../../components/ui/States'
import { AuthSplit } from './AuthSplit'

const DEMO = { email: 'demo@slotease.app', password: 'demo1234' }

/** Already signed in? Go where the visitor was heading (a new owner starts by adding services). */
function useRedirectIfSignedIn(fallback = '/dashboard') {
  const { status } = useAuth()
  const [params] = useSearchParams()
  return status === 'signed-in' ? <Navigate to={params.get('next') || fallback} replace /> : null
}

export function LoginPage() {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [params] = useSearchParams()
  const wantsDemo = params.get('demo') === '1'
  const [busy, setBusy] = useState(wantsDemo)
  const demoStarted = useRef(false)
  const redirect = useRedirectIfSignedIn()

  // "Try the demo" links from the homepage log straight into the demo salon.
  useEffect(() => {
    if (!wantsDemo || demoStarted.current) return
    demoStarted.current = true // once, even though login's identity changes with the session
    login(DEMO.email, DEMO.password).catch((err) => {
      setError(toApiError(err).message)
      setBusy(false)
    })
  }, [wantsDemo, login])

  if (redirect) return redirect

  async function submit(e: FormEvent, creds = { email, password }) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await login(creds.email, creds.password) // the signed-in redirect above takes over
    } catch (err) {
      setError(toApiError(err).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthSplit
      title="Log in to your business"
      lead="See today's appointments and manage your bookings."
      footer={
        <>
          New to SlotEase?{' '}
          <Link to="/register">
            Create your booking page
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <TextField label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <TextField label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {error ? <ErrorBlock message={error} /> : null}
        <Button type="submit" size="lg" loading={busy} disabled={!email || !password} className="au-submit">
          Log in
        </Button>
      </form>
      <div className="au-demo">
        <span className="au-demo-icon" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 3l14 9-14 9z" /></svg>
        </span>
        <p>
          <b>Trying SlotEase?</b> Open the demo salon with a month of real-looking bookings.
        </p>
      </div>
      <Button variant="secondary" onClick={(e) => submit(e as unknown as FormEvent, DEMO)} disabled={busy} className="au-demo-btn">
        Open the demo dashboard
      </Button>
    </AuthSplit>
  )
}

const TIMEZONES = [
  ['Asia/Kolkata', 'India (IST)'],
  ['Asia/Dubai', 'UAE (GST)'],
  ['Asia/Singapore', 'Singapore'],
  ['Europe/London', 'United Kingdom'],
  ['America/New_York', 'US Eastern'],
] as const

export function RegisterPage() {
  const { register } = useAuth()
  const [form, setForm] = useState({ business_name: '', phone: '', email: '', password: '', timezone: 'Asia/Kolkata' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const redirect = useRedirectIfSignedIn('/dashboard/services')
  if (redirect) return redirect

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setErrors({})
    try {
      await register(form) // the signed-in redirect sends a new owner to Services
    } catch (err) {
      const apiErr = toApiError(err)
      if (apiErr.code === 'VALIDATION_ERROR') setErrors(apiErr.fields)
      else if (apiErr.code === 'EMAIL_TAKEN') setErrors({ email: apiErr.message })
      else setError(apiErr.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthSplit
      title="Create your booking page"
      lead="Customers book online, you run the day from one screen. ₹499 a month after setup."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <TextField label="Business name" placeholder="e.g. Glow Salon" value={form.business_name} onChange={set('business_name')} error={errors.business_name} autoComplete="organization" required />
        <TextField label="Business phone" type="tel" inputMode="tel" hint="Customers tap this to call or WhatsApp you" value={form.phone} onChange={set('phone')} error={errors.phone ? 'Enter a 10-digit mobile number' : undefined} required />
        <div className="au-pair">
          <TextField label="Your email" type="email" autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} required />
          <TextField label="Password" type="password" autoComplete="new-password" hint="At least 8 characters" value={form.password} onChange={set('password')} error={errors.password ? 'Use at least 8 characters' : undefined} required />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="tz" className="text-body font-medium">
            Timezone
          </label>
          <select id="tz" value={form.timezone} onChange={set('timezone')} className="h-10 rounded-[10px] border border-[#e8e8e8] bg-surface px-3 text-[16px] sm:text-body">
            {TIMEZONES.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
        {error ? <ErrorBlock message={error} /> : null}
        <Button type="submit" size="lg" loading={busy} className="au-submit">
          Create booking page →
        </Button>
      </form>
    </AuthSplit>
  )
}
