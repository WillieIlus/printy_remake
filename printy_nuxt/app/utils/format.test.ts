import { describe, expect, it } from 'vitest'
import {
  compactText,
  formatDuration,
  formatKes,
  initialsOf,
  sentenceCase,
  titleCase,
} from '~/utils/format'

describe('formatKes', () => {
  it('formats whole KES with no fraction digits', () => {
    expect(formatKes(12500)).toMatch(/12,500/)
  })

  it('rounds half-up once — never shows cents', () => {
    expect(formatKes(12500.5)).toMatch(/12,501/)
    expect(formatKes(12500.49)).toMatch(/12,500/)
  })

  it('renders an em dash for nullish or NaN values', () => {
    expect(formatKes(null)).toBe('—')
    expect(formatKes(undefined)).toBe('—')
    expect(formatKes(Number.NaN)).toBe('—')
  })
})

describe('formatDuration', () => {
  it('shows minutes under an hour', () => {
    expect(formatDuration(45)).toBe('45 min')
  })

  it('shows hours and minutes', () => {
    expect(formatDuration(135)).toBe('2h 15m')
  })

  it('shows days and remaining hours', () => {
    expect(formatDuration(1560)).toBe('1 day 2 hours')
  })

  it('renders an em dash for null', () => {
    expect(formatDuration(null)).toBe('—')
  })
})

describe('initialsOf', () => {
  it('takes at most two initials', () => {
    expect(initialsOf('Amina Otieno')).toBe('AO')
    expect(initialsOf('Amina Wanjiru Otieno')).toBe('AW')
  })

  it('renders an em dash for empty names', () => {
    expect(initialsOf('')).toBe('—')
    expect(initialsOf(null)).toBe('—')
  })
})

describe('text helpers', () => {
  it('title-cases snake and kebab labels', () => {
    expect(titleCase('in_production')).toBe('In Production')
    expect(titleCase('ready-for-dispatch')).toBe('Ready For Dispatch')
  })

  it('sentence-cases and truncates with an ellipsis', () => {
    expect(sentenceCase('waiting on you')).toBe('Waiting on you')
    expect(compactText('abcdefghij', 6)).toBe('abcde…')
    expect(compactText('short', 6)).toBe('short')
  })
})
