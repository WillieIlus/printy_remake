import { expect, test } from '@playwright/test'
import { signIn } from './helpers'

// The chat, the handover code and the problem actions. The API is faked, so no backend is needed.
const stages = ['quote', 'artwork', 'payment', 'production', 'finishing', 'qc'].map(key => ({ key, label: key, state: 'done' })).concat({ key: 'delivery', label: 'Delivery', state: 'current' })
const at = new Date().toISOString()
const messages = {
  audiences: [{ key: 'client', label: 'Client', can_reply: true }],
  stages: [{ messages: [{ id: 1, audience: 'client', body: 'Hi @Amina, it left today', is_mine: false, sender_name: 'Faith Wanjiru', created_at: at, read_at: null }] }],
}
const contacts = { contacts: { 'job:5:client': { name: 'Faith Wanjiru', avatar_url: '', online: true, last_seen_at: at, unread: 1 } } }
const tracked = { id: 5, job_code: 'MJ-5', title: 'Cards', ticket: { stages }, handover_code: 'K7M2QP', can_confirm_completion: true }

test('the client types the handover code to finish the order', async ({ page }) => {
  const posted = await signIn(page, 'buyer', { 'dashboard/client/tracked-jobs/5/': { job: tracked }, 'managed-jobs/5/messages/': messages })
  await page.goto('/buyer/jobs/5')
  const done = page.getByRole('button', { name: 'I received it' })
  await expect(done).toBeDisabled()
  await expect(page.getByLabel('Handover code')).toHaveValue('')
  await page.getByLabel('Handover code').fill('k7m-2qp')
  await done.click()
  await expect.poll(() => posted['managed-jobs/5/actions/next/']).toEqual({ code: 'confirm_delivery', handover_code: 'K7M2QP' })
})

test('the client is told when a delivery did not succeed', async ({ page }) => {
  await signIn(page, 'buyer', { 'dashboard/client/tracked-jobs/5/': { job: tracked }, 'managed-jobs/5/card/': { jobs: [{ problem: { kind: 'delivery', note: 'Nobody home', at } }] } })
  await page.goto('/buyer/jobs/5')
  await expect(page.getByText('Your parcel could not be handed over')).toBeVisible()
  await expect(page.getByText('Nobody home')).toBeVisible()
})

test('the manager dispatches with a code of their own', async ({ page }) => {
  const posted = await signIn(page, 'manager', {
    'managed-jobs/5/card/': { jobs: [{ id: 5, code: 'MJ-5', next_action: { code: 'coordinate_delivery', actor: 'manager', label: 'Coordinate delivery' }, ticket: { stages }, problem: null }] },
    'dashboard/partner/jobs/': { results: [{ id: 5, status: 'ready', product_label: 'cards', client_name: 'Amina' }] },
  })
  await page.goto('/manager/jobs/5')
  await page.locator('#handover-dispatch').fill('rider 77')
  await page.getByRole('button', { name: 'Mark dispatched' }).click()
  await expect.poll(() => posted['managed-jobs/5/delivery/mark-delivered/']).toEqual({ handover_code: 'RIDER77' })
})

test('the manager sends bad work back to be printed again', async ({ page }) => {
  const posted = await signIn(page, 'manager', {
    'managed-jobs/5/card/': { jobs: [{ id: 5, code: 'MJ-5', next_action: { code: 'none' }, ticket: { stages }, problem: null }] },
    'dashboard/partner/jobs/': { results: [{ id: 5, status: 'finishing', product_label: 'cards', client_name: 'Amina' }] },
  })
  await page.goto('/manager/jobs/5')
  await page.getByText('The print is not good enough').click()
  await page.getByLabel('What has to be corrected?').fill('Too dark')
  await page.getByRole('button', { name: 'Send back to print again' }).click()
  await expect.poll(() => posted['managed-jobs/5/problem/']).toEqual({ action: 'print_again', note: 'Too dark' })
})

test('an older API without problems offers no problem actions', async ({ page }) => {
  await signIn(page, 'manager', {
    'managed-jobs/5/card/': { jobs: [{ id: 5, code: 'MJ-5', next_action: { code: 'none' }, ticket: { stages } }] },
    'dashboard/partner/jobs/': { results: [{ id: 5, status: 'finishing', product_label: 'cards', client_name: 'Amina' }] },
  })
  await page.goto('/manager/jobs/5')
  await expect(page.getByRole('heading', { name: 'Next step' })).toBeVisible()
  await expect(page.getByText('The print is not good enough')).toHaveCount(0)
})

test('the chat shows who is online, finds mentions and sends', async ({ page }) => {
  const posted = await signIn(page, 'buyer', { 'dashboard/client/jobs/': { results: [{ id: 5, code: 'MJ-5', manager_name: 'Your manager' }] }, 'managed-jobs/5/messages/': messages, 'me/contacts/': contacts })
  await page.goto('/buyer/messages')
  await page.getByRole('button', { name: /^Mentions/ }).click()
  await page.locator('.chat-item').click()
  const thread = page.locator('.chat-thread')
  await expect(thread.getByText('Online').last()).toBeVisible()
  await expect(thread.getByText('Hi @Amina, it left today')).toBeVisible()
  await expect.poll(() => 'managed-jobs/5/messages/1/read/' in posted).toBe(true)
  await thread.getByPlaceholder('Type a message').fill('Thank you')
  await page.keyboard.press('Enter')
  await expect.poll(() => posted['managed-jobs/5/messages/']).toEqual({ body: 'Thank you', audience: 'client' })
})
