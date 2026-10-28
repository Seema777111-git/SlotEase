import { useState, type FormEvent } from 'react'
import { useDeleteService, useOwnerServices, useSaveService, type OwnerService } from '../../api/owner'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/Field'
import { Icon } from '../../components/ui/Icon'
import { Panel } from '../../components/ui/Panel'
import { EmptyState, ErrorBlock, Skeleton } from '../../components/ui/States'
import { cn } from '../../lib/cn'
import { formatDuration, formatMoney } from '../../lib/format'
import { PageTitle } from './PageTitle'

const DURATIONS = [5, 10, 15, 20, 30, 45, 60, 75, 90, 120, 150, 180, 240]

export default function ServicesPage() {
  const services = useOwnerServices()
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const active = services.data?.filter((s) => s.is_active) ?? []

  return (
    <div className="mx-auto flex max-w-[880px] flex-col gap-6">
      <PageTitle
        title="Services"
        lead={services.data ? `${active.length} shown to customers${services.data.length > active.length ? ` · ${services.data.length - active.length} hidden` : ''}` : 'What customers can book, how long it takes and what it costs.'}
        actions={
          <Button size="sm" onClick={() => setEditing('new')} disabled={editing === 'new'}>
            <Icon name="plus" />
            Add service
          </Button>
        }
      />
      {editing === 'new' ? <ServiceForm onDone={() => setEditing(null)} /> : null}
      <Panel className={services.data?.length ? 'ds-bare' : undefined}>
        {services.isPending ? (
          <div className="flex flex-col gap-2 p-5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : services.error ? (
          <div className="p-5"><ErrorBlock message="Couldn't load your services." onRetry={() => services.refetch()} /></div>
        ) : services.data.length === 0 ? (
          <div className="p-5">
            <EmptyState action={<Button size="sm" variant="secondary" onClick={() => setEditing('new')}>Add your first service</Button>}>
              No services yet. Customers can book as soon as you add one.
            </EmptyState>
          </div>
        ) : (
          <ul className="ds-svc-grid">
            {services.data.map((s, i) =>
              editing === s.id ? (
                <li key={s.id} className="ds-svc-edit">
                  <ServiceForm service={s} onDone={() => setEditing(null)} embedded />
                </li>
              ) : (
                <ServiceRow key={s.id} service={s} tone={i % 4} onEdit={() => setEditing(s.id)} />
              ),
            )}
          </ul>
        )}
      </Panel>
    </div>
  )
}

function ServiceRow({ service, onEdit, tone }: { service: OwnerService; onEdit: () => void; tone: number }) {
  const save = useSaveService()
  const remove = useDeleteService()
  return (
    <li className={cn('ds-svc', !service.is_active && 'ds-svc-off')}>
      <span className={cn('ds-svc-icon', `ds-av-${tone}`)} aria-hidden>
        {service.name.slice(0, 1).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block font-bold', !service.is_active && 'text-muted')}>{service.name}</span>
        <span className="block text-small text-muted">
          {formatDuration(service.duration_min)}
          {!service.is_active ? ' · hidden from customers' : ''}
        </span>
      </span>
      <span className="text-right text-[18px] font-extrabold">{formatMoney(service.price)}</span>
      <span className="ds-svc-actions flex gap-1">
        <Button size="sm" variant="text" onClick={onEdit}>Edit</Button>
        <Button size="sm" variant="text" loading={save.isPending} onClick={() => save.mutate({ id: service.id, data: { is_active: !service.is_active } })}>
          {service.is_active ? 'Hide' : 'Show'}
        </Button>
        <Button
          size="sm"
          variant="text"
          className="text-negative"
          loading={remove.isPending}
          onClick={() => {
            if (window.confirm(`Delete "${service.name}"? If it has past bookings it will be hidden instead, so your stats stay correct.`)) remove.mutate(service.id)
          }}
        >
          Delete
        </Button>
      </span>
    </li>
  )
}

function ServiceForm({ service, onDone, embedded = false }: { service?: OwnerService; onDone: () => void; embedded?: boolean }) {
  const save = useSaveService()
  const [name, setName] = useState(service?.name ?? '')
  const [duration, setDuration] = useState(service?.duration_min ?? 30)
  const [price, setPrice] = useState(service ? String(Number(service.price)) : '')
  const errors = save.error?.code === 'VALIDATION_ERROR' ? save.error.fields : {}

  function submit(e: FormEvent) {
    e.preventDefault()
    save.mutate({ id: service?.id, data: { name: name.trim(), duration_min: duration, price: price || '0' } }, { onSuccess: onDone })
  }

  const body = (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-[1fr_160px_140px] sm:items-start">
      <TextField label="Service name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} placeholder="e.g. Haircut" autoFocus />
      <div className="flex flex-col gap-2">
        <label htmlFor={`dur-${service?.id ?? 'new'}`} className="text-body font-medium">Duration</label>
        <select id={`dur-${service?.id ?? 'new'}`} value={duration} onChange={(e) => setDuration(Number(e.target.value))} className="h-10 rounded-[10px] border border-[#e8e8e8] bg-surface px-3 text-[16px] sm:text-body">
          {[...new Set([...DURATIONS, duration])].sort((a, b) => a - b).map((d) => (
            <option key={d} value={d}>{formatDuration(d)}</option>
          ))}
        </select>
      </div>
      <TextField label="Price (₹)" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ''))} error={errors.price ? 'Enter a price like 300' : undefined} placeholder="300" />
      {save.error && save.error.code !== 'VALIDATION_ERROR' ? <div className="sm:col-span-3"><ErrorBlock message={save.error.message} /></div> : null}
      <div className="flex gap-2 sm:col-span-3">
        <Button type="submit" loading={save.isPending} disabled={name.trim().length < 2}>{service ? 'Save' : 'Add service'}</Button>
        <Button type="button" variant="secondary" onClick={onDone}>Cancel</Button>
      </div>
    </form>
  )
  return embedded ? body : <Panel className="p-5">{body}</Panel>
}
