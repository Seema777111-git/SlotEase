import { cn } from '../../lib/cn'

function initials(name: string): string {
  const words = name.replace(/^dr\.?\s+/i, '').split(/\s+/).filter(Boolean)
  return (words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')
}

/** The business's own mark: its logo if it has one, otherwise a monogram in its hue. */
export function Wordmark({
  name,
  logoUrl,
  size = 'md',
  className,
}: {
  name: string
  logoUrl?: string | null
  size?: 'md' | 'lg'
  className?: string
}) {
  const box = size === 'lg' ? 'size-12 text-[18px]' : 'size-8 text-[13px]'
  return (
    <span className={cn('inline-flex items-center gap-3', className)}>
      {logoUrl ? (
        <img src={logoUrl} alt="" className={cn(box, 'rounded-[8px] object-cover')} />
      ) : (
        <span
          aria-hidden
          className={cn(box, 'grid flex-none place-items-center rounded-[8px] bg-accent font-brand font-semibold text-white uppercase')}
        >
          {initials(name)}
        </span>
      )}
      <span className={cn('font-brand font-semibold text-ink', size === 'lg' ? 'text-[24px] leading-8' : 'text-[16px] leading-6')}>
        {name}
      </span>
    </span>
  )
}
