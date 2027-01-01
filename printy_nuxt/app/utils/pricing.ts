/**
 * Tier-scaling for the calculator's public estimate.
 *
 * The backend prices the estimate off the market median at the STANDARD
 * tier and returns all three tier totals in `speed_options`
 * (`total = standard_total * multiplier`). The selected tier's headline
 * estimate is the standard range scaled by that same multiplier — the
 * browser never invents prices, it only re-scales server numbers.
 */
export interface SpeedOptionLike {
  key: string
  total: string | number | null
}

export interface TierScaledEstimate {
  min: number
  max: number
  multiplier: number
}

export function tierScaledEstimate(
  estimateMin: number | string | null | undefined,
  estimateMax: number | string | null | undefined,
  speedOptions: SpeedOptionLike[] | null | undefined,
  selectedKey: string,
): TierScaledEstimate | null {
  const min = estimateMin != null ? Number(estimateMin) : NaN
  const max = estimateMax != null ? Number(estimateMax) : NaN
  if (!Number.isFinite(min) || !Number.isFinite(max)) return null

  const options = speedOptions ?? []
  const tierTotal = options.find((o) => o.key === selectedKey)?.total
  const standardTotal = options.find((o) => o.key === 'standard')?.total
  const tierNum = tierTotal != null ? Number(tierTotal) : NaN
  const stdNum = standardTotal != null ? Number(standardTotal) : NaN

  const multiplier =
    Number.isFinite(tierNum) && tierNum > 0 && Number.isFinite(stdNum) && stdNum > 0
      ? tierNum / stdNum
      : 1

  return { min: min * multiplier, max: max * multiplier, multiplier }
}
