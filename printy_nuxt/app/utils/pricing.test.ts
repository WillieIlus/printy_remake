import { describe, expect, it } from 'vitest'
import { tierScaledEstimate } from './pricing'

const OPTIONS = [
  { key: 'standard', total: '1391.00' },
  { key: 'faster', total: '2434.25' },
  { key: 'fastest', total: '3650.75' },
]

describe('tierScaledEstimate', () => {
  it('returns the standard range unchanged for the standard tier', () => {
    const r = tierScaledEstimate('1391', '1530', OPTIONS, 'standard')
    expect(r?.min).toBeCloseTo(1391)
    expect(r?.max).toBeCloseTo(1530)
    expect(r?.multiplier).toBeCloseTo(1)
  })

  it('scales the range by the selected tier multiplier', () => {
    const r = tierScaledEstimate('1391', '1530', OPTIONS, 'faster')
    expect(r?.multiplier).toBeCloseTo(2434.25 / 1391)
    expect(r?.min).toBeCloseTo(1391 * (2434.25 / 1391))
    expect(r?.max).toBeCloseTo(1530 * (2434.25 / 1391))
  })

  it('falls back to unscaled when speed options are missing', () => {
    const r = tierScaledEstimate('100', '110', [], 'faster')
    expect(r?.min).toBe(100)
    expect(r?.max).toBe(110)
  })

  it('returns null without an estimate range', () => {
    expect(tierScaledEstimate(null, null, OPTIONS, 'faster')).toBeNull()
  })
})
