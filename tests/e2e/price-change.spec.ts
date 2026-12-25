import { expect, test } from '@playwright/test'
import { signIn } from './helpers'

// A new price has to be confirmed before the backend accepts the quote. The API is faked.
test('the client sees the old and the new price and accepts in one step', async ({ page }) => {
  const calls: string[] = []
  page.on('request', r => { if (r.method() === 'POST') calls.push(new URL(r.url()).pathname.replace('/api/client/responses/9', '')) })
  await signIn(page, 'buyer', {
    'dashboard/client/quotes/7/': { quote: { id: 7, code: 'QR-7', status: 'quoted', spec_summary: [], latest_response: { id: 9, status: 'sent', total: '5200.00' } } },
    'client/responses/': [{ id: 9, request_id: 7, price_updated: true, price_updated_old_total: '4000.00', price_updated_new_total: '5200.00' }],
    'client/responses/9/acknowledge/': { status: 'acknowledged' },
    'client/responses/9/accept/': { status: 'accepted' },
  })
  await page.goto('/buyer/quotes/7')
  await expect(page.getByText('Your manager changed the price from')).toContainText(/4,000.*5,200/)
  await page.getByRole('button', { name: 'Accept the new price' }).click()
  await expect.poll(() => calls.filter(c => c.startsWith('/a'))).toEqual(['/acknowledge/', '/accept/'])
})

test('a client without an account sees the price after the code and confirms a change by paying', async ({ page }) => {
  const base = 'client-portal/links/abc/'
  const posted = await signIn(page, 'buyer', {
    [base]: { code: 'QR-7', status: 'quoted', status_label: 'Quoted', is_job: false },
    [`${base}otp/request/`]: { detail: 'sent' },
    [`${base}otp/verify/`]: { otp_token: 'tok', offer: { total: '5200.00', price_updated: true, old_total: '4000.00', date_updated: false, new_date: null } },
    [`${base}acknowledge/`]: { detail: 'ok' },
    [`${base}payment/`]: { detail: 'ok' },
  })
  await page.goto('/client/abc')
  await page.getByRole('button', { name: 'Send me a verification code' }).click()
  await page.getByLabel('Verification code').fill('123456')
  await page.getByRole('button', { name: 'Verify' }).click()
  await expect(page.getByText('Your manager changed the price from')).toContainText(/4,000.*5,200/)
  await page.getByRole('button', { name: 'Pay with M-Pesa' }).click()
  await expect.poll(() => posted[`${base}payment/`]).toEqual({ otp_token: 'tok' })
  expect(posted[`${base}acknowledge/`]).toEqual({ otp_token: 'tok', acknowledge: 'both' })
})

test('a dispute takes the production buttons away from the printer', async ({ page }) => {
  await signIn(page, 'printer', {
    'shop/assignments/': [{ id: 3, managed_job: 5, status: 'in_production', managed_job_status: 'disputed', next_allowed_actions: ['mark_delivered'], printer_action: { stage_key: 'printing', action: 'completed', label: 'Finish printing' }, production_timeline_steps: [], can_undo: true }],
  })
  await page.goto('/printer/jobs/5')
  await expect(page.getByText('A dispute is open on this job')).toBeVisible()
  await expect(page.getByRole('button', { name: /Finish printing|Undo|Mark dispatched|Report an issue/ })).toHaveCount(0)
})
