import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../api/auth'
import { toApiError } from '../../api/client'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/Field'
import { ErrorBlock } from '../../components/ui/States'

const DEMO = { email: 'demo@slotease.app', password: 'demo1234' }

function AuthShell({ title, lead, children, footer }: { title: string; lead: string; children: ReactNode; footer: ReactNode }) {
  useEffect(() => {
    document.title = `${title} · SlotEase`
  }, [title])
  return (
    <div className="min-h-dvh bg-ground">
      <main className="mx-auto flex max-w-[440px] flex-col gap-8 px-4 py-12 sm:py-20">
        <Link to="/" className="inline-flex items-center gap-2 self-start text-[16px] font-semibold text-ink">
          <img src="/favicon.svg" alt="" className="size-7" />
          SlotEase
        </Link>
        <div className="flex flex-col gap-2">
          <h1 className="text-[24px] leading-8 font-semibold">{title}</h1>
          <p className="text-[16px] text-muted">{lead}</p>
        </div>
        {children}
        <p className="text-body text-muted">{footer}</p>
      </main>
    </div>
  )
}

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
    <AuthShell
      title="Log in to your business"
      lead="See today's appointments and manage your bookings."
      footer={
        <>
          New to SlotEase?{' '}
          <Link to="/register" className="font-medium text-ink underline underline-offset-2">
            Create your booking page
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <TextField label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <TextField label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {error ? <ErrorBlock message={error} /> : null}
        <Button type="submit" size="lg" loading={busy} disabled={!email || !password}>
          Log in
        </Button>
      </form>
      <div className="flex flex-col gap-3 rounded-card bg-raised p-4">
        <p className="text-body">
          <span className="font-medium">Trying SlotEase?</span> Open the demo salon with a month of real-looking bookings.
        </p>
        <Button variant="secondary" onClick={(e) => submit(e as unknown as FormEvent, DEMO)} disabled={busy} className="self-start">
          Open the demo dashboard
        </Button>
      </div>
    </AuthShell>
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
    <AuthShell
      title="Create your booking page"
      lead="Customers book online, you run the day from one screen. ₹499 a month after setup."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-ink underline underline-offset-2">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <TextField label="Business name" placeholder="e.g. Glow Salon" value={form.business_name} onChange={set('business_name')} error={errors.business_name} autoComplete="organization" required />
        <TextField label="Business phone" type="tel" inputMode="tel" hint="Customers tap this to call or WhatsApp you" value={form.phone} onChange={set('phone')} error={errors.phone ? 'Enter a 10-digit mobile number' : undefined} required />
        <TextField label="Your email" type="email" autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} required />
        <TextField label="Password" type="password" autoComplete="new-password" hint="At least 8 characters" value={form.password} onChange={set('password')} error={errors.password ? 'Use at least 8 characters' : undefined} required />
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
        <Button type="submit" size="lg" loading={busy}>
          Create booking page
        </Button>
      </form>
    </AuthShell>
  )
}
