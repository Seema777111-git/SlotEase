import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// Teach the merger our font-size tokens, so `text-body` is a size and never removes `text-white`.
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ['title', 'section', 'kpi', 'body', 'small'] } },
})

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
