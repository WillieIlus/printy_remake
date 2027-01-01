import { describe, expect, it } from 'vitest'
import { timeAgo } from './ago'

const NOW = new Date('2027-01-01T12:00:00Z').getTime()
const iso = (offsetSeconds: number) =>
  new Date(NOW + offsetSeconds * 1000).toISOString()

describe('timeAgo', () => {
  it('covers the fresh end', () => {
    expect(timeAgo(iso(-10), NOW)).toBe('just now')
    expect(timeAgo(iso(-60), NOW)).toBe('1 min ago')
    expect(timeAgo(iso(-600), NOW)).toBe('10 min ago')
  })
  it('covers hours and Yesterday', () => {
    expect(timeAgo(iso(-7200), NOW)).toBe('2h ago')
    expect(timeAgo(iso(-86400), NOW)).toBe('Yesterday')
    expect(timeAgo(iso(-3 * 86400), NOW)).toBe('3d ago')
  })
  it('scales to weeks, months, years', () => {
    expect(timeAgo(iso(-14 * 86400), NOW)).toBe('2w ago')
    expect(timeAgo(iso(-60 * 86400), NOW)).toBe('2mo ago')
    expect(timeAgo(iso(-400 * 86400), NOW)).toBe('1y ago')
  })
  it('stays quiet without a date', () => {
    expect(timeAgo(null, NOW)).toBe('')
    expect(timeAgo('nonsense', NOW)).toBe('')
  })
})
