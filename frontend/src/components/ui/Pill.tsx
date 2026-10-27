import { cn } from '../../lib/cn'

export type AppointmentStatus = 'booked' | 'completed' | 'cancelled' | 'no_show'

const STATUS: Record<AppointmentStatus, { label: string; className: string }> = {
  booked: { label: 'Booked', className: 'bg-accent-soft text-accent-ink' },
  completed: { label: 'Completed', className: 'bg-[var(--pill-positive-bg)] text-[var(--pill-positive-ink)]' },
  no_show: { label: 'No-show', className: 'bg-[var(--pill-negative-bg)] text-[var(--pill-negative-ink)]' },
  cancelled: { label: 'Cancelled', className: 'bg-[var(--pill-neutral-bg)] text-[var(--pill-neutral-ink)]' },
}

/** Pale tint with dark text of the same hue; one status mark per row. */
export function StatusPill({ status, className }: { status: AppointmentStatus; className?: string }) {
  const s = STATUS[status]
  return (
    <span
      className={cn(
        'inline-flex h-5 flex-none items-center rounded-full px-2 text-small font-medium whitespace-nowrap',
        s.className,
        className,
      )}
    >
      {s.label}
    </span>
  )
}

export const statusLabel = (status: AppointmentStatus): string => STATUS[status].label
