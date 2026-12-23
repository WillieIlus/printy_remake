import { expect, test } from '@playwright/test'

/**
 * Full four-role journey.
 *
 * This spec is intentionally skipped until a seeded backend is available in CI.
 * It documents the flow that must be automated:
 *   1. Guest opens /quote, configures a product, sees a server-priced preview.
 *   2. Guest signs in (or signs up) and submits the intake.
 *   3. Buyer opens /buyer/quotes, accepts the manager's quote, uploads artwork.
 *   4. Manager opens /manager/quotes, replies to a buyer question, sends the quote.
 *   5. Printer opens /printer/jobs, advances the job through production/QC.
 *   6. Buyer confirms handover; job completes.
 *   7. Admin opens /admin/disputes and resolves a seeded dispute.
 *
 * To enable: remove test.skip and point PLAYWRIGHT_BASE_URL at a running stack
 * with seeded users (buyer, manager, printer, admin) and NUXT_API_BASE set.
 */
test.skip('full four-role journey', async ({ page }) => {
  await page.goto('/quote')
  await expect(page.getByRole('heading', { name: /plan your print job/i })).toBeVisible()
})