// Indicative price estimate for the buyer request form.
//
// Pure functions only: no store, no Vue, no I/O. The rate data lives in
// app/data/mock-data.json under `calculatorRates` and is passed in.
//
// Method mirrors printy_api (commit 13a629a6):
//   - imposition: services/pricing/imposition.py (compute_copies_per_sheet)
//   - billable sheets: pricing/services/production_cost_calculator.py
//     (calculate_billable_sheets) with WastePolicy defaults
//   - per-sheet rates: services/pricing/mvp_rate_card.py default paper rows
//
// Output is an ESTIMATE. It is never a quote, never written to quote.total,
// and carries no shop, cost, margin or platform-fee data.

export type EstimateSides = 'single' | 'double'

export interface CalculatorRateCard {
  status: string
  basis: string
  currency: string
  sheet: { name: string; widthMm: number; heightMm: number }
  bleedMm: number
  wastePolicy: {
    fixedWasteSheets: number
    variableWastePercent: number
    minimumBillableSheets: number
    maximumSpoilagePercent: number
  }
  papers: { id: string; label: string; singleSidePerSheet: number; doubleSidePerSheet: number }[]
  products: Record<string, { sizes: { id: string; label: string; widthMm: number; heightMm: number }[] }>
  managerRateFactors: Record<string, number>
}

export interface EstimateInput {
  productId: string
  sizeId: string
  paperId: string
  sides: EstimateSides
  quantity: number
}

export interface EstimateLine {
  label: string
  amount: number
  formula: string
}

export type EstimateResult =
  | {
      status: 'estimate'
      currency: 'KES'
      quantity: number
      perSheet: number
      total: number
      unitPrice: number
      sheets: {
        copiesPerSheet: number
        orientation: 'normal' | 'rotated'
        goodSheets: number
        billableSheets: number
        spoilageCapped: boolean
      }
      lines: EstimateLine[]
      excluded: string[]
      assumptions: string[]
    }
  | {
      status: 'unavailable'
      reason: string
      nextStep: string
    }

export const MAX_ESTIMATE_QUANTITY = 100000

export const ESTIMATE_EXCLUDED = [
  'VAT, if your printer charges it',
  'Faster turnaround',
  'Delivery or collection costs',
  'Finishing such as lamination, cutting or folding',
  'Artwork design or file fixing',
]

export function isPricedProduct(rates: CalculatorRateCard, productId: string): boolean {
  return Boolean(rates.products[productId])
}

// Mirrors compute_copies_per_sheet: best of normal and rotated layouts,
// floor() on both axes, bleed on each side of the finished piece.
export function copiesPerSheet(
  finishedWidthMm: number,
  finishedHeightMm: number,
  sheetWidthMm: number,
  sheetHeightMm: number,
  bleedMm: number,
): { copies: number; orientation: 'normal' | 'rotated' } {
  const pieceW = finishedWidthMm + bleedMm * 2
  const pieceH = finishedHeightMm + bleedMm * 2
  const normal = Math.floor(sheetWidthMm / pieceW) * Math.floor(sheetHeightMm / pieceH)
  const rotated = Math.floor(sheetWidthMm / pieceH) * Math.floor(sheetHeightMm / pieceW)
  if (rotated > normal) return { copies: rotated, orientation: 'rotated' }
  return { copies: normal, orientation: 'normal' }
}

// Mirrors calculate_billable_sheets. Percentages are integers so the
// ceiling operations are exact.
export function billableSheets(quantity: number, yieldPerSheet: number, policy: CalculatorRateCard['wastePolicy']) {
  const rawSheets = Math.ceil(quantity / yieldPerSheet)
  const variableWaste = Math.ceil((rawSheets * policy.variableWastePercent) / 100)
  const totalNeeded = rawSheets + policy.fixedWasteSheets + variableWaste
  const productionBillable = Math.max(totalNeeded, policy.minimumBillableSheets)
  const maxSpoilage = Math.ceil((rawSheets * policy.maximumSpoilagePercent) / 100)
  const maxBillable = rawSheets + maxSpoilage
  const billable = Math.min(productionBillable, maxBillable)
  return {
    goodSheets: rawSheets,
    billable,
    spoilageCapped: billable < productionBillable,
    variableWaste,
    totalNeeded,
  }
}

export const formatKes = (n: number) => `KES ${Math.round(n).toLocaleString('en-KE')}`
const kes = formatKes

export function estimateIndicative(rates: CalculatorRateCard, input: EstimateInput): EstimateResult {
  const quantity = Number(input.quantity)
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_ESTIMATE_QUANTITY) {
    return {
      status: 'unavailable',
      reason: `Enter a whole number from 1 to ${MAX_ESTIMATE_QUANTITY.toLocaleString('en-KE')} to see an estimate.`,
      nextStep: 'Change the quantity.',
    }
  }

  const product = rates.products[input.productId]
  if (!product) {
    return {
      status: 'unavailable',
      reason: 'An indicative estimate is not available for this product yet.',
      nextStep: 'Send the request. Your manager will quote it.',
    }
  }

  const size = product.sizes.find(s => s.id === input.sizeId)
  if (!size) {
    return {
      status: 'unavailable',
      reason: 'Choose one of the sizes listed for this product.',
      nextStep: 'Pick a size to see an estimate.',
    }
  }

  const paper = rates.papers.find(p => p.id === input.paperId)
  if (!paper) {
    return {
      status: 'unavailable',
      reason: 'An estimate needs one of the listed papers.',
      nextStep: 'Pick a paper, or choose "Not sure" and your manager will advise.',
    }
  }

  const { sheet, bleedMm } = rates
  const imposition = copiesPerSheet(size.widthMm, size.heightMm, sheet.widthMm, sheet.heightMm, bleedMm)
  if (imposition.copies <= 0) {
    return {
      status: 'unavailable',
      reason: `This size does not fit on a ${sheet.name} sheet for an estimate.`,
      nextStep: 'Send the request so your manager can check the size.',
    }
  }

  const sheets = billableSheets(quantity, imposition.copies, rates.wastePolicy)
  const perSheet = input.sides === 'double' ? paper.doubleSidePerSheet : paper.singleSidePerSheet
  const total = Math.round(perSheet * sheets.billable)
  const sidesLabel = input.sides === 'double' ? 'both sides' : 'one side'

  const lines: EstimateLine[] = [
    {
      label: `Printing on ${paper.label}, ${sidesLabel}`,
      amount: total,
      formula: `${sheets.billable} sheets × ${kes(perSheet)} per sheet`,
    },
  ]

  return {
    status: 'estimate',
    currency: 'KES',
    quantity,
    perSheet,
    total,
    unitPrice: Math.round((total * 100) / quantity) / 100,
    sheets: {
      copiesPerSheet: imposition.copies,
      orientation: imposition.orientation,
      goodSheets: sheets.goodSheets,
      billableSheets: sheets.billable,
      spoilageCapped: sheets.spoilageCapped,
    },
    lines,
    excluded: ESTIMATE_EXCLUDED,
    assumptions: [
      `Printed on ${sheet.name} sheets, ${imposition.copies} ${size.label} pieces per sheet.`,
      `Includes ${sheets.billable - sheets.goodSheets} spare sheets for setup and spoilage, within policy limits.`,
      'Demo rates, not confirmed by a print partner.',
    ],
  }
}

// ---------------------------------------------------------------------------
// Manager-level estimates, range, and recommendation.
//
// Each manager's total = base estimate × that manager's demo factor, rounded
// to whole KES once. The range is the median of the lower half and the median
// of the upper half of all manager totals, so no band width is invented.
// The "recommended" manager is the displayed one closest to the pool median.
// ---------------------------------------------------------------------------

export const MANAGERS_PER_PAGE = 3

export interface ManagerTotal {
  managerId: string
  total: number
  unitPrice: number
}

export interface ManagerEstimate {
  status: 'estimate'
  currency: 'KES'
  quantity: number
  median: number
  range: { low: number; high: number; median: number }
  managers: ManagerTotal[]
  excluded: string[]
  assumptions: string[]
}

export type ManagerEstimateResult = ManagerEstimate | Extract<EstimateResult, { status: 'unavailable' }>

export function medianOf(values: number[]): number {
  if (values.length === 0) throw new Error('medianOf needs at least one value')
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  const upper = sorted[mid] as number
  if (sorted.length % 2 === 1) return upper
  const lower = sorted[mid - 1] as number
  return Math.round((lower + upper) / 2)
}

// Range from manager totals: median of values at or below the overall median,
// and median of values at or above it.
export function rangeOf(values: number[]): { low: number; high: number; median: number } {
  const median = medianOf(values)
  const lower = values.filter(v => v <= median)
  const upper = values.filter(v => v >= median)
  return { low: medianOf(lower), high: medianOf(upper), median }
}

export function estimateForManagers(
  rates: CalculatorRateCard,
  input: EstimateInput,
  managerIds: string[],
): ManagerEstimateResult {
  const base = estimateIndicative(rates, input)
  if (base.status !== 'estimate') return base
  const managers: ManagerTotal[] = managerIds.map(managerId => {
    // Integer percent keeps the product exact before the single whole-KES rounding.
    const percent = Math.round((rates.managerRateFactors[managerId] ?? 1) * 100)
    const total = Math.round((base.perSheet * base.sheets.billableSheets * percent) / 100)
    return {
      managerId,
      total,
      unitPrice: Math.round((total * 100) / base.quantity) / 100,
    }
  })
  return {
    status: 'estimate',
    currency: 'KES',
    quantity: base.quantity,
    median: managers.length ? medianOf(managers.map(m => m.total)) : 0,
    range: managers.length ? rangeOf(managers.map(m => m.total)) : { low: 0, high: 0, median: 0 },
    managers,
    excluded: base.excluded,
    assumptions: base.assumptions,
  }
}

// Rotate the visible window through the pool. Offset advances by one page.
export function pageOfManagers(pool: string[], offset: number): string[] {
  if (pool.length <= MANAGERS_PER_PAGE) return [...pool]
  const start = ((offset % pool.length) + pool.length) % pool.length
  return Array.from({ length: MANAGERS_PER_PAGE }, (_, i) => pool[(start + i) % pool.length] as string)
}

// Among the visible managers, the one whose total is closest to the pool median.
// Ties go to the lower total. Without totals, the first visible manager.
export function recommendedManagerId(visible: ManagerTotal[], poolMedian: number): string | null {
  if (visible.length === 0) return null
  let best = visible[0] as ManagerTotal
  for (const m of visible.slice(1)) {
    const d = Math.abs(m.total - poolMedian)
    const bd = Math.abs(best.total - poolMedian)
    if (d < bd || (d === bd && m.total < best.total)) best = m
  }
  return best.managerId
}

export interface RefreshState {
  offset: number
  refreshesLeft: number
}

export const INITIAL_REFRESH_STATE: RefreshState = { offset: 0, refreshesLeft: 1 }

// One refresh is allowed. Once used, the button becomes "Let Printy choose".
export function refreshManagers(state: RefreshState): RefreshState {
  if (state.refreshesLeft <= 0) return state
  return { offset: state.offset + MANAGERS_PER_PAGE, refreshesLeft: state.refreshesLeft - 1 }
}

export function refreshButtonMode(state: RefreshState): 'refresh' | 'printy-chooses' {
  return state.refreshesLeft > 0 ? 'refresh' : 'printy-chooses'
}
