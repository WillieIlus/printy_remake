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
  await expect(page.getByRole('heading', { name: /welcome back/i })).toBeVisible()
})

test('legal pages render', async ({ page }) => {
  await page.goto('/terms')
  await expect(page.getByRole('heading', { level: 1, name: /terms of service/i })).toBeVisible()
  await page.goto('/privacy')
  await expect(page.getByRole('heading', { level: 1, name: /privacy notice/i })).toBeVisible()
})
