import { motion, useReducedMotion, type HTMLMotionProps } from 'framer-motion'
import { forwardRef, type ReactNode } from 'react'
import { cn } from '../../lib/cn'

type Variant = 'primary' | 'accent' | 'secondary' | 'text' | 'danger'
type Size = 'sm' | 'md' | 'lg'

const VARIANTS: Record<Variant, string> = {
  // Near-black primary per the style; the brand hue is kept for the one booking action.
  primary: 'bg-primary text-white hover:bg-black',
  accent: 'bg-accent text-white hover:bg-accent-ink',
  secondary: 'bg-surface text-ink border border-control hover:bg-raised',
  text: 'bg-transparent text-ink hover:bg-raised',
  danger: 'bg-surface text-negative border border-control hover:bg-[var(--pill-negative-bg)]',
}

const SIZES: Record<Size, string> = {
  sm: 'h-8 px-3 text-body', // 32px: toolbars, rows
  md: 'h-10 px-4 text-body', // 40px: forms
  lg: 'h-12 px-5 text-[16px]', // 48px: the booking action on a phone
}

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  children?: ReactNode
  variant?: Variant
  size?: Size
  loading?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading = false, disabled, className, children, ...rest },
  ref,
) {
  const reduce = useReducedMotion()
  return (
    <motion.button
      ref={ref}
      whileTap={reduce || disabled || loading ? undefined : { scale: 0.97 }}
      transition={{ duration: 0.12 }}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex select-none items-center justify-center gap-2 rounded-control font-medium whitespace-nowrap',
        'transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...rest}
    >
      {loading ? <span className="inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden /> : null}
      {children}
    </motion.button>
  )
})
