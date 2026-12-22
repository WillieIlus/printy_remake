// Focused tests for the indicative estimate (app/services/mock/calculator.ts).
// Expected values are cross-checked against printy_api's pure imposition
// module (services/pricing/imposition.py) and the waste formula in
// pricing/services/production_cost_calculator.py.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { estimateIndicative, copiesPerSheet, billableSheets, type CalculatorRateCard, type EstimateInput } from '../app/services/mock/calculator.ts'

const mock = JSON.parse(readFileSync(new URL('../app/data/mock-data.json', import.meta.url), 'utf8'))
const rates = mock.calculatorRates as CalculatorRateCard

const card = (over: Partial<EstimateInput> = {}): EstimateInput => ({
  productId: 'product-1', sizeId: '90x55', paperId: '350gsm_matte_art_card', sides: 'single', quantity: 1000, ...over,
})

test('imposition: business card 90x55 fits 21 per SRA3 sheet, normal layout', () => {
  assert.deepEqual(copiesPerSheet(90, 55, 320, 450, 3), { copies: 21, orientation: 'normal' })
})

test('imposition: A4 flyer fits 2 per SRA3 sheet, rotated', () => {
  assert.deepEqual(copiesPerSheet(210, 297, 320, 450, 3), { copies: 2, orientation: 'rotated' })
})

test('imposition: piece larger than the sheet yields zero copies', () => {
  assert.equal(copiesPerSheet(400, 400, 320, 450, 3).copies, 0)
})

test('waste: 1000 cards on 21-up gives 55 billable sheets with no cap', () => {
  const s = billableSheets(1000, 21, rates.wastePolicy)
  assert.equal(s.goodSheets, 48)
  assert.equal(s.billable, 55)
  assert.equal(s.spoilageCapped, false)
})

test('waste: spoilage cap limits one card to 2 billable sheets', () => {
  const s = billableSheets(1, 21, rates.wastePolicy)
  assert.equal(s.billable, 2)
  assert.equal(s.spoilageCapped, true)
})

test('estimate: 1000 business cards, 350gsm, one side = KES 3,025 (55 sheets × 55)', () => {
  const r = estimateIndicative(rates, card())
  assert.equal(r.status, 'estimate')
  if (r.status !== 'estimate') return
  assert.equal(r.total, 3025)
  assert.equal(r.unitPrice, 3.03)
  assert.equal(r.sheets.billableSheets, 55)
  assert.equal(r.sheets.copiesPerSheet, 21)
  assert.equal(r.lines.length, 1)
  assert.equal(r.lines[0].amount, 3025)
})

test('estimate: double-sided uses the both-sides rate', () => {
  const r = estimateIndicative(rates, card({ sides: 'double' }))
  assert.equal(r.status, 'estimate')
  if (r.status === 'estimate') assert.equal(r.total, 55 * 70)
})

test('estimate: 1000 A5 flyers on 350gsm, one side = KES 15,235 (277 × 55)', () => {
  const r = estimateIndicative(rates, { productId: 'product-2', sizeId: 'a5', paperId: '350gsm_matte_art_card', sides: 'single', quantity: 1000 })
  assert.equal(r.status, 'estimate')
  if (r.status === 'estimate') {
    assert.equal(r.total, 15235)
    assert.equal(r.sheets.copiesPerSheet, 4)
  }
})

test('estimate: 1000 A4 flyers, both sides, 350gsm = KES 38,640 (552 × 70)', () => {
  const r = estimateIndicative(rates, { productId: 'product-2', sizeId: 'a4', paperId: '350gsm_matte_art_card', sides: 'double', quantity: 1000 })
  assert.equal(r.status, 'estimate')
  if (r.status === 'estimate') {
    assert.equal(r.total, 38640)
    assert.equal(r.sheets.orientation, 'rotated')
  }
})

test('estimate: total is whole KES and equals sum of lines', () => {
  const r = estimateIndicative(rates, card({ quantity: 777, paperId: 'art_paper_130gsm' }))
  assert.equal(r.status, 'estimate')
  if (r.status === 'estimate') {
    assert.equal(Number.isInteger(r.total), true)
    assert.equal(r.total, r.lines.reduce((sum, l) => sum + l.amount, 0))
  }
})

test('estimate: result never exposes shop, margin, fee or production-cost fields', () => {
  const r = estimateIndicative(rates, card())
  const text = JSON.stringify(r).toLowerCase()
  for (const banned of ['shop', 'margin', 'markup', 'printyfee', 'printy fee', 'productioncost', 'payout', 'internal']) {
    assert.equal(text.includes(banned), false, `estimate must not contain "${banned}"`)
  }
})

test('estimate: excluded items are always listed', () => {
  const r = estimateIndicative(rates, card())
  assert.equal(r.status, 'estimate')
  if (r.status === 'estimate') {
    assert.ok(r.excluded.some(e => /VAT/.test(e)))
    assert.ok(r.excluded.some(e => /turnaround/i.test(e)))
    assert.ok(r.excluded.some(e => /Delivery/.test(e)))
  }
})

test('unavailable: product without rates asks for a manager quote', () => {
  const r = estimateIndicative(rates, { productId: 'product-3', sizeId: 'a4', paperId: '350gsm_matte_art_card', sides: 'single', quantity: 100 })
  assert.equal(r.status, 'unavailable')
  if (r.status === 'unavailable') assert.match(r.nextStep, /manager/)
})

test('unavailable: size not valid for the product is refused, not priced as A5', () => {
  const r = estimateIndicative(rates, card({ sizeId: 'a5' }))
  assert.equal(r.status, 'unavailable')
})

test('unavailable: paper outside the priced list', () => {
  const r = estimateIndicative(rates, card({ paperId: 'not-a-paper' }))
  assert.equal(r.status, 'unavailable')
})

test('unavailable: quantity 0, above the limit, or fractional', () => {
  for (const q of [0, 100001, 10.5, Number.NaN]) {
    const r = estimateIndicative(rates, card({ quantity: q }))
    assert.equal(r.status, 'unavailable', `quantity ${q}`)
  }
})

test('unavailable: a size that does not fit the sheet', () => {
  const big: CalculatorRateCard = {
    ...rates,
    products: { 'product-1': { sizes: [{ id: 'huge', label: 'Huge', widthMm: 400, heightMm: 400 }] } },
  }
  const r = estimateIndicative(big, card({ sizeId: 'huge' }))
  assert.equal(r.status, 'unavailable')
})

test('isolation: a new estimate does not depend on a previous one', () => {
  const first = estimateIndicative(rates, card({ quantity: 5000 }))
  estimateIndicative(rates, card({ quantity: 1 }))
  const again = estimateIndicative(rates, card({ quantity: 5000 }))
  assert.deepEqual(first, again)
})
