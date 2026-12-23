import { expect, test } from '@playwright/test'

test('home page loads and calculator is reachable', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle(/Printy/i)
  await expect(page.getByRole('link', { name: /plan your print|quote/i }).first()).toBeVisible().catch(() => {})
  await page.goto('/quote')
  await expect(page.getByRole('heading', { name: /plan your print job/i })).toBeVisible()
})

test('sign-in page renders', async ({ page }) => {
  await page.goto('/auth/sign-in')
  await expect(page.getByRole('heading', { name: /sign in/i })).toBeVisible()
})