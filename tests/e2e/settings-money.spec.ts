import { expect, test } from '@playwright/test'
import { signIn } from './helpers'

test('a phone number is saved after the code from the SMS', async ({ page }) => {
  const posted = await signIn(page, 'buyer', {
    'profiles/me/phone/': { detail: 'We sent a code to 254712345678.' },
    'profiles/me/phone/verify/': { phone: '254712345678', is_phone_verified: true },
  })
  await page.goto('/buyer/settings')
  await page.getByRole('button', { name: 'Add a phone number' }).click()
  await page.getByLabel('Phone number').fill('0712345678')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel('Code sent to 0712345678').fill('123456')
  await page.getByRole('button', { name: 'Confirm', exact: true }).click()
  await expect(page.getByText('Phone number confirmed.')).toBeVisible()
  expect(posted['profiles/me/phone/verify/']).toEqual({ phone: '0712345678', code: '123456' })
})

const quote = { id: 5, code: 'QR-5', client_name: 'Amina', client_total: '3589.00', production_cost: '2871.00', gross_margin: '718.00', status: 'quoted' }
const money = (page: any) => page.locator('section', { has: page.getByRole('heading', { name: 'Money' }) })

test('the manager sees what each side is paid', async ({ page }) => {
  await signIn(page, 'manager', { 'dashboard/partner/quotes/5/': { quote: { ...quote, printer_payout: '3015.00', printy_fee: '251.00', manager_payout: '323.00' } } })
  await page.goto('/manager/quotes/5')
  await expect(money(page)).toContainText(/Printer gets\s*KES\s3,015/)
  await expect(money(page)).toContainText(/You get\s*KES\s323/)
})

test('an older API still shows the cost and the margin', async ({ page }) => {
  await signIn(page, 'manager', { 'dashboard/partner/quotes/5/': { quote } })
  await page.goto('/manager/quotes/5')
  await expect(money(page)).toContainText(/Your margin\s*KES\s718/)
})
