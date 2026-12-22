// Manager-level estimate: per-manager totals, median-based range, paging,
// recommendation, and the one-refresh rule. Expected values are hand-derived
// from the base estimate (1000 business cards, 350gsm, one side = 55 × KES 55 = 3,025)
// and the demo factors in mock-data.json.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  estimateForManagers, medianOf, rangeOf, pageOfManagers, recommendedManagerId,
  refreshManagers, refreshButtonMode, INITIAL_REFRESH_STATE,
  type CalculatorRateCard, type EstimateInput, type ManagerTotal,
} from '../app/services/mock/calculator.ts'

const mock = JSON.parse(readFileSync(new URL('../app/data/mock-data.json', import.meta.url), 'utf8'))
const rates = mock.calculatorRates as CalculatorRateCard
const POOL = ['manager-1', 'manager-2', 'manager-3', 'manager-4', 'manager-5']
const card: EstimateInput = { productId: 'product-1', sizeId: '90x55', paperId: '350gsm_matte_art_card', sides: 'single', quantity: 1000 }

test('per-manager totals apply each demo factor once, whole KES', () => {
  const r = estimateForManagers(rates, card, POOL)
  assert.equal(r.status, 'estimate')
  if (r.status !== 'estimate') return
  const t = Object.fromEntries(r.managers.map(m => [m.managerId, m.total]))
  assert.deepEqual(t, { 'manager-1': 3025, 'manager-2': 2904, 'manager-3': 3267, 'manager-4': 3086, 'manager-5': 3388 })
})

test('median of pool totals is 3,086', () => {
  assert.equal(medianOf([3025, 2904, 3267, 3086, 3388]), 3086)
  assert.equal(medianOf([1, 2, 3, 4]), 3) // even count: round half up of 2.5
})

test('range = median of lower half to median of upper half', () => {
  const r = rangeOf([3025, 2904, 3267, 3086, 3388])
  assert.deepEqual(r, { low: 3025, high: 3267, median: 3086 })
})

test('range for a single manager collapses to that total', () => {
  const r = rangeOf([3025])
  assert.deepEqual(r, { low: 3025, high: 3025, median: 3025 })
})

test('no manager totals returns a range of zero, not NaN', () => {
  const r = estimateForManagers(rates, card, [])
  assert.equal(r.status, 'estimate')
  if (r.status === 'estimate') assert.deepEqual(r.range, { low: 0, high: 0, median: 0 })
})

test('unavailable input passes through without manager totals', () => {
  const r = estimateForManagers(rates, { ...card, productId: 'product-3' }, POOL)
  assert.equal(r.status, 'unavailable')
})

test('paging: first three managers, then the next three wrapping around the pool', () => {
  assert.deepEqual(pageOfManagers(POOL, 0), ['manager-1', 'manager-2', 'manager-3'])
  assert.deepEqual(pageOfManagers(POOL, 3), ['manager-4', 'manager-5', 'manager-1'])
})

test('paging with fewer than three managers shows them all', () => {
  assert.deepEqual(pageOfManagers(['a', 'b'], 0), ['a', 'b'])
})

test('recommended: visible manager closest to pool median', () => {
  const r = estimateForManagers(rates, card, POOL)
  if (r.status !== 'estimate') throw new Error('expected estimate')
  const first = r.managers.filter(m => ['manager-1', 'manager-2', 'manager-3'].includes(m.managerId))
  assert.equal(recommendedManagerId(first, r.range.median), 'manager-1') // 3025 is 61 away from 3086
  const second = r.managers.filter(m => ['manager-4', 'manager-5', 'manager-1'].includes(m.managerId))
  assert.equal(recommendedManagerId(second, r.range.median), 'manager-4') // exactly the median
})

test('recommended: ties go to the lower total', () => {
  const tied: ManagerTotal[] = [
    { managerId: 'x', total: 110, unitPrice: 0 },
    { managerId: 'y', total: 90, unitPrice: 0 },
  ]
  assert.equal(recommendedManagerId(tied, 100), 'y')
})

test('recommended: empty visible list returns null', () => {
  assert.equal(recommendedManagerId([], 100), null)
})

test('one refresh only: after it is used the button becomes Let Printy choose', () => {
  assert.equal(refreshButtonMode(INITIAL_REFRESH_STATE), 'refresh')
  const once = refreshManagers(INITIAL_REFRESH_STATE)
  assert.deepEqual(once, { offset: 3, refreshesLeft: 0 })
  assert.equal(refreshButtonMode(once), 'printy-chooses')
  assert.deepEqual(refreshManagers(once), once) // further refreshes do nothing
})
