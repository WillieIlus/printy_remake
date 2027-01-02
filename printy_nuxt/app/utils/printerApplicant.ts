/**
 * A printer applicant is registered as a client account (the backend grants the
 * production role only once a shop exists: POST /api/shops/). Their intent and the
 * shop name are kept in this browser until the shop is created, so a failed or
 * delayed step (email verification, sign-in, shop creation) resumes instead of
 * dropping them into the buyer workspace.
 */
export interface PendingPrinterApplicant {
  shopName: string
  email: string
  savedAt: string
}

const KEY = 'printy.pendingPrinterApplicant'

export function savePendingPrinterApplicant(shopName: string, email: string): void {
  if (!import.meta.client) return
  const value: PendingPrinterApplicant = {
    shopName: shopName.trim(),
    email: email.trim(),
    savedAt: new Date().toISOString(),
  }
  window.localStorage.setItem(KEY, JSON.stringify(value))
}

export function readPendingPrinterApplicant(): PendingPrinterApplicant | null {
  if (!import.meta.client) return null
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<PendingPrinterApplicant>
    if (typeof parsed.shopName !== 'string') return null
    return {
      shopName: parsed.shopName,
      email: typeof parsed.email === 'string' ? parsed.email : '',
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
    }
  } catch {
    return null
  }
}

export function clearPendingPrinterApplicant(): void {
  if (!import.meta.client) return
  window.localStorage.removeItem(KEY)
}
