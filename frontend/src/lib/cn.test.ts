import { describe, expect, it } from 'vitest'
import { cn } from './cn'

describe('cn', () => {
  it('keeps a text colour next to a custom font-size token', () => {
    expect(cn('text-body', 'text-white')).toBe('text-body text-white')
  })
  it('still lets a later size win over an earlier one', () => {
    expect(cn('text-body', 'text-small')).toBe('text-small')
  })
})
