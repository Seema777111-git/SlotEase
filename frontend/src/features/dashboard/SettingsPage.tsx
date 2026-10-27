import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useAuth } from '../../api/auth'
import { useBusinessProfile, useSaveBusiness, type BusinessProfile } from '../../api/owner'
import { Wordmark } from '../../components/brand/Wordmark'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/Field'
import { ErrorBlock, Skeleton } from '../../components/ui/States'
import { applyBrand, contrast, readableOnWhite, type BrandFont, type BrandStyle, type Theme } from '../../lib/brand'
import { PageTitle } from './PageTitle'

const FONTS: [BrandFont, string][] = [['inter', 'Inter'], ['manrope', 'Manrope'], ['dm-sans', 'DM Sans'], ['playfair', 'Playfair Display'], ['poppins', 'Poppins']]
const STYLES: [BrandStyle, string][] = [['salon', 'Salon or parlour'], ['clinic', 'Clinic'], ['wellness', 'Physio or wellness']]
const TIMEZONES = ['Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Europe/London', 'America/New_York']

export default function SettingsPage() {
  const profile = useBusinessProfile()
  if (profile.isPending) return <Skeleton className="mx-auto h-96 max-w-[1152px] rounded-card" />
  if (profile.error) return <ErrorBlock message="Couldn't load your settings." onRetry={() => profile.refetch()} />
  return <SettingsForm profile={profile.data} />
}

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 border-t border-border py-8 first:border-t-0 first:pt-0 md:grid-cols-[minmax(0,360px)_minmax(0,1fr)] md:gap-10">
      <div className="flex flex-col gap-1 md:pt-2">
        <h2 className="text-[16px] font-medium">{title}</h2>
        <p className="text-body text-muted">{description}</p>
      </div>
      <div className="flex flex-col gap-4 rounded-[16px] bg-[#fafafa] p-4 sm:p-5">{children}</div>
    </section>
  )
}

function Select<T extends string>({ id, label, value, options, onChange }: { id: string; label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-body font-medium">{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as T)} className="h-10 rounded-[10px] border border-[#e8e8e8] bg-surface px-3 text-[16px] sm:text-body">
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  )
}

function SettingsForm({ profile }: { profile: BusinessProfile }) {
  const save = useSaveBusiness()
  const { setBusiness, business } = useAuth()
  const [form, setForm] = useState({ name: profile.name, slug: profile.slug, phone: profile.phone, timezone: profile.timezone })
  const [theme, setTheme] = useState<Theme>(profile.theme)
  const [saved, setSaved] = useState(false)
  const errors = save.error?.code === 'VALIDATION_ERROR' ? save.error.fields : {}
  const usable = readableOnWhite(theme.primary)
  const adjusted = usable.toUpperCase() !== theme.primary.toUpperCase()

  // Live preview: the whole dashboard takes the colour while you choose; leaving restores the saved one.
  useEffect(() => applyBrand(theme), [theme])
  useEffect(() => () => applyBrand(profile.theme), [profile.theme])

  function submit(e: FormEvent) {
    e.preventDefault()
    setSaved(false)
    save.mutate(
      { ...form, theme: { ...theme, logo_url: theme.logo_url || null } },
      {
        onSuccess: (p) => {
          setSaved(true)
          setBusiness({ ...business!, name: p.name, slug: p.slug, phone: p.phone, timezone: p.timezone, theme: p.theme })
        },
      },
    )
  }

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => { setSaved(false); setForm((f) => ({ ...f, [k]: e.target.value })) }
  const setT = <K extends keyof Theme>(k: K, v: Theme[K]) => { setSaved(false); setTheme((t) => ({ ...t, [k]: v })) }
  const bookingUrl = `${window.location.host}/${form.slug}`

  return (
    <form onSubmit={submit} className="mx-auto flex max-w-[1152px] flex-col gap-6" noValidate>
      <PageTitle
        title="Settings"
        lead="Your business details and how your booking page looks."
        actions={
          <>
            {saved ? <span role="status" className="text-small text-positive">Saved</span> : null}
            <Button type="submit" loading={save.isPending}>Save changes</Button>
          </>
        }
      />
      {save.error && save.error.code !== 'VALIDATION_ERROR' ? <ErrorBlock message={save.error.message} /> : null}

      <div>
        <Section title="Business" description="Shown at the top of your booking page and in WhatsApp messages.">
          <TextField label="Business name" value={form.name} onChange={set('name')} error={errors.name} />
          <TextField label="Phone" type="tel" value={form.phone} onChange={set('phone')} error={errors.phone ? 'Enter a 10-digit mobile number' : undefined} hint="Customers call and WhatsApp this number" />
          <Select id="tz" label="Timezone" value={form.timezone} options={TIMEZONES.map((t) => [t, t.replace('_', ' ')])} onChange={(v) => { setSaved(false); setForm((f) => ({ ...f, timezone: v })) }} />
        </Section>

        <Section title="Booking link" description="The address you share with customers.">
          <TextField
            label="Link name"
            value={form.slug}
            onChange={(e) => { setSaved(false); setForm((f) => ({ ...f, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })) }}
            error={errors.slug ?? (save.error?.code === 'SLUG_TAKEN' ? save.error.message : undefined)}
            hint={form.slug !== profile.slug ? `Links you already shared (${window.location.host}/${profile.slug}) will stop working.` : bookingUrl}
          />
        </Section>

        <Section title="Look" description="Your colour goes on the booking button, chosen times and your mark. Everything else stays calm and readable.">
          <div className="flex flex-col gap-2">
            <label htmlFor="colour" className="text-body font-medium">Brand colour</label>
            <div className="flex items-center gap-3">
              <input id="colour" type="color" value={theme.primary} onChange={(e) => setT('primary', e.target.value.toUpperCase())} className="h-10 w-14 cursor-pointer rounded-[8px] border border-[#e8e8e8] bg-surface p-1" />
              <span className="text-body">{theme.primary.toUpperCase()}</span>
            </div>
            <p className="text-small text-muted">
              {adjusted
                ? `This colour is too light for text (${contrast(theme.primary, '#FFFFFF').toFixed(1)}:1). We'll use a deeper shade, ${usable}, so buttons stay readable.`
                : `Readable on white (${contrast(theme.primary, '#FFFFFF').toFixed(1)}:1).`}
            </p>
          </div>
          <Select id="font" label="Name font" value={theme.font} options={FONTS} onChange={(v) => setT('font', v)} />
          <Select id="style" label="Business type" value={theme.style} options={STYLES} onChange={(v) => setT('style', v)} />
          <TextField label="Logo link (optional)" placeholder="https://…/logo.png" value={theme.logo_url ?? ''} onChange={(e) => setT('logo_url', e.target.value || null)} error={errors['theme.logo_url'] ? 'Use an https:// link to an image' : undefined} hint="A square image works best. Leave empty to use your initials." />
          <div className="flex flex-col gap-2 rounded-card border border-border bg-surface p-4">
            <span className="text-small text-muted">Preview</span>
            <Wordmark name={form.name || 'Your business'} logoUrl={theme.logo_url} />
            <div className="flex flex-wrap gap-2">
              <span className="inline-flex h-11 items-center rounded-control bg-accent px-4 font-medium text-white">Confirm booking</span>
              <span className="inline-flex h-11 items-center rounded-control border border-control px-4 font-medium">10:30 am</span>
              <span className="inline-flex h-11 items-center rounded-control bg-accent px-4 font-medium text-white">11:00 am</span>
            </div>
          </div>
        </Section>
      </div>
    </form>
  )
}
