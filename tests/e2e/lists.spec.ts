import { expect, test, type Page } from '@playwright/test'

// Every row and counter must open something. The API is faked, so no backend is needed.
// Rows once rendered as <nuxtlink> tags: they looked right and did nothing when clicked.
const USERS: Record<string, any> = {
  buyer: { id: 1, name: 'Amina Otieno', role: 'client', roles: ['client'] },
  manager: { id: 2, name: 'Faith Wanjiru', role: 'partner', roles: ['partner'] },
  printer: { id: 3, name: 'Joseph Mwangi', role: 'production', roles: ['production'] },
  admin: { id: 4, name: 'Printy Admin', role: 'super_admin', roles: ['super_admin'] },
}
const quotes = [{ id: 7, reference: 'QR-7', customer_name: 'Amina', status: 'pending' }, { id: 8, reference: 'QR-8', customer_name: 'Brian', status: 'pending' }]
const payout = [{ id: 1, job_id: 5, job_reference: 'MJ-5', amount: '333.00', status: 'released' }]

async function signIn(page: Page, role: string, replies: Record<string, unknown>) {
  await page.route(url => url.pathname.startsWith('/api/'), (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/', '')
    const body = path === 'auth/me/' ? USERS[role] : replies[path] ?? (path === 'manager-money/summary/' ? { totals: {} } : {})
    return route.fulfill({
      json: body,
      headers: { 'access-control-allow-origin': route.request().headers().origin || '*', 'access-control-allow-credentials': 'true' },
    })
  })
}

const ROWS = [
  { role: 'buyer', from: '/buyer/quotes', api: 'dashboard/client/quotes/', reply: { results: quotes }, row: 'QR-7', to: '/buyer/quotes/7' },
  { role: 'buyer', from: '/buyer/jobs', api: 'dashboard/client/tracked-jobs/', reply: { results: [{ id: 5, job_code: 'MJ-5', title: 'Cards' }] }, row: 'MJ-5', to: '/buyer/jobs/5' },
  { role: 'manager', from: '/manager/jobs', api: 'dashboard/partner/jobs/', reply: { results: [{ id: 5, reference: 'MJ-5' }] }, row: 'MJ-5', to: '/manager/jobs/5' },
  { role: 'manager', from: '/manager/earnings', api: 'payouts/mine/', reply: { results: payout }, row: 'MJ-5', to: '/manager/jobs/5' },
  { role: 'printer', from: '/printer/jobs', api: 'shop/assignments/', reply: { results: [{ id: 9, managed_job: 5, managed_reference: 'MJ-5' }] }, row: 'MJ-5', to: '/printer/jobs/5' },
  { role: 'printer', from: '/printer/earnings', api: 'payouts/mine/', reply: { results: payout }, row: 'MJ-5', to: '/printer/jobs/5' },
  { role: 'admin', from: '/admin/users', api: 'admin/users/', reply: { results: [{ id: 6, name: 'Brian Kamau' }] }, row: 'Brian Kamau', to: '/admin/users/6' },
]
for (const r of ROWS) {
  test(`${r.from}: a row opens its record`, async ({ page }) => {
    await signIn(page, r.role, { [r.api]: r.reply })
    await page.goto(r.from)
    await page.getByRole('main').getByText(r.row).click()
    await expect(page).toHaveURL(r.to)
  })
}

test('overview counters open the list they count', async ({ page }) => {
  await signIn(page, 'buyer', { 'dashboard/client-home/': { stats: { open_jobs: 2, awaiting_payment: 1, in_production: 1 } } })
  await page.goto('/buyer')
  await page.getByRole('link', { name: /open jobs/i }).click()
  await expect(page).toHaveURL('/buyer/jobs')
})

test('a client opens only their own requests', async ({ page }) => {
  await signIn(page, 'manager', { 'dashboard/partner/clients/': { results: [{ id: 1, name: 'Amina' }] }, 'dashboard/partner/quotes/': { results: quotes } })
  await page.goto('/manager/clients')
  await page.getByRole('main').getByText('Amina').click()
  await expect(page.getByRole('main').getByText('QR-7')).toBeVisible()
  await expect(page.getByRole('main').getByText('QR-8')).toHaveCount(0)
})
