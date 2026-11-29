import { describe, expect, it } from 'vitest'
import { formatTime12h } from '@/Lib/Utils'

describe('formatTime12h', () => {
  it('converts 24-hour HH:mm strings to 12-hour AM/PM format', () => {
    expect(formatTime12h('00:05')).toBe('12:05 AM')
    expect(formatTime12h('09:30')).toBe('09:30 AM')
    expect(formatTime12h('12:00')).toBe('12:00 PM')
    expect(formatTime12h('14:30')).toBe('02:30 PM')
    expect(formatTime12h('20:05:00')).toBe('08:05 PM')
  })

  it('returns empty string for nullish input and preserves non-time strings', () => {
    expect(formatTime12h(null)).toBe('')
    expect(formatTime12h(undefined)).toBe('')
    expect(formatTime12h('invalid')).toBe('invalid')
  })
})
