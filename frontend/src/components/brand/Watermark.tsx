import { cn } from '../../lib/cn'

/**
 * The booking world as a faint mark: a clock face whose hour ticks become a week of day slots.
 * Purely decorative (aria-hidden, no pointer events) and kept at about 5% so it never
 * competes with text. Lives behind the booking page header only.
 */
export function Watermark({ className }: { className?: string }) {
  const ticks = Array.from({ length: 12 }, (_, i) => i)
  const days = Array.from({ length: 7 }, (_, i) => i)
  return (
    <svg
      aria-hidden
      viewBox="0 0 240 240"
      className={cn('pointer-events-none select-none text-accent-ink opacity-[0.06]', className)}
    >
      <circle cx="120" cy="120" r="104" fill="none" stroke="currentColor" strokeWidth="6" />
      {ticks.map((i) => {
        const a = (i / 12) * Math.PI * 2
        const long = i % 3 === 0
        const r1 = long ? 78 : 86
        return (
          <line
            key={i}
            x1={120 + Math.sin(a) * r1}
            y1={120 - Math.cos(a) * r1}
            x2={120 + Math.sin(a) * 96}
            y2={120 - Math.cos(a) * 96}
            stroke="currentColor"
            strokeWidth={long ? 6 : 3}
            strokeLinecap="round"
          />
        )
      })}
      {days.map((d) => (
        <rect key={d} x={57 + d * 18} y={150} width={12} height={d === 5 ? 34 : 12 + ((d * 7) % 16)} rx="3" fill="currentColor" />
      ))}
      <path d="M120 120V62M120 120l38 22" stroke="currentColor" strokeWidth="7" strokeLinecap="round" fill="none" />
      <circle cx="120" cy="120" r="8" fill="currentColor" />
    </svg>
  )
}
