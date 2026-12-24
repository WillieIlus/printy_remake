import { expect, test } from '@playwright/test'
import { signIn } from './helpers'

// The manager approves the finished work before it is sent. The API is faked, so no backend is needed.
const stages = ['quote', 'artwork', 'payment', 'production', 'finishing'].map(key => ({ key, label: key, state: 'done' }))
  .concat({ key: 'qc', label: 'Quality check', state: 'current' }, { key: 'delivery', label: 'Delivery', state: 'upcoming' })
const manager = {
  'managed-jobs/5/card/': { jobs: [{ id: 5, code: 'MJ-5', next_action: { code: 'pass_qc', actor: 'manager', label: 'Approve the quality check' }, ticket: { stages }, problem: null }] },
  'dashboard/partner/jobs/': { results: [{ id: 5, status: 'finishing', product_label: 'cards', client_name: 'Amina' }] },
}
const assignment = (action: string, label: string) => ({
  results: [{ id: 9, managed_job: 5, status: 'finishing', managed_job_status: 'finishing', production_stage_label: 'Finishing', next_allowed_actions: ['upload_proof'], printer_action: { stage_key: 'quality_check', action, label }, production_timeline_steps: [], canonical: { quantity: 100, spec_summary: {} } }],
})

test('the manager approves the finished work', async ({ page }) => {
  const posted = await signIn(page, 'manager', manager)
  await page.goto('/manager/jobs/5')
  // Sending it back is offered once, next to the approval, and dispatch is not offered yet.
  await expect(page.getByText('The print is not good enough')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Mark dispatched' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Approve the quality check' }).click()
  await expect.poll(() => posted['managed-jobs/5/actions/next/']).toEqual({ code: 'pass_qc' })
})

test('the manager sends the finished work back with a reason', async ({ page }) => {
  const posted = await signIn(page, 'manager', manager)
  await page.goto('/manager/jobs/5')
  await expect(page.getByText('Printed again after your note')).toHaveCount(0)
  await page.getByRole('button', { name: 'Not good enough' }).click()
  const send = page.getByRole('button', { name: 'Send back to print again' })
  await expect(send).toBeDisabled()
  await page.getByLabel('What has to be corrected?').fill('The blue is too dark')
  await send.click()
  await expect.poll(() => posted['managed-jobs/5/problem/']).toEqual({ action: 'print_again', note: 'The blue is too dark' })
})

test('work that was printed again shows what had to be corrected', async ({ page }) => {
  const card = manager['managed-jobs/5/card/'].jobs[0]
  await signIn(page, 'manager', { ...manager, 'managed-jobs/5/card/': { jobs: [{ ...card, problem: { kind: 'print_again', note: 'The blue is too dark' } }] } })
  await page.goto('/manager/jobs/5')
  await expect(page.getByText('The blue is too dark')).toBeVisible()
  await expect(page.getByText('Printed again after your note')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Approve the quality check' })).toBeEnabled()
})

test('the printer sees that the manager is checking', async ({ page }) => {
  await signIn(page, 'printer', { 'shop/assignments/': assignment('none', 'Waiting for the quality check'), 'managed-jobs/5/card/': { jobs: [{ ticket: { stages }, problem: null }] } })
  await page.goto('/printer/jobs/5')
  await expect(page.getByText('Your print manager checks the work now')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Waiting for the quality check' })).toHaveCount(0)
})

test('an issue is solved before the check goes on', async ({ page }) => {
  const problem = { kind: 'production', note: 'Half of the stack is damp' }
  await signIn(page, 'printer', { 'shop/assignments/': assignment('none', 'Waiting for the quality check'), 'managed-jobs/5/card/': { jobs: [{ ticket: { stages }, problem }] } })
  await page.goto('/printer/jobs/5')
  await expect(page.getByText('You reported an issue')).toBeVisible()
  await expect(page.getByText('Your print manager checks the work now')).toHaveCount(0)
})

test('the manager solves an issue before approving', async ({ page }) => {
  const card = manager['managed-jobs/5/card/'].jobs[0]
  await signIn(page, 'manager', { ...manager, 'managed-jobs/5/card/': { jobs: [{ ...card, problem: { kind: 'production', note: 'Half of the stack is damp' } }] } })
  await page.goto('/manager/jobs/5')
  await expect(page.getByRole('button', { name: 'Solved, continue production' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Approve the quality check' })).toHaveCount(0)
})

test('with an older API the printer still passes the check', async ({ page }) => {
  const posted = await signIn(page, 'printer', { 'shop/assignments/': assignment('completed', 'QC passed') })
  await page.goto('/printer/jobs/5')
  await expect(page.getByText('Your print manager checks the work now')).toHaveCount(0)
  await page.getByRole('button', { name: 'QC passed' }).click()
  await expect.poll(() => posted['job-assignments/9/advance/']).toEqual({ expected_stage: '' })
})
