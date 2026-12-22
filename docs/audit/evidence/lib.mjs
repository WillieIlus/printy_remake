import { chromium as pwChromium } from 'playwright-core'
import sparticuz from '@sparticuz/chromium'
import { mkdirSync } from 'node:fs'

export const BASE = process.env.PRINTY_BASE || 'http://127.0.0.1:3001'
export const SHOTS = '/home/user/printy_remake/docs/audit/screenshots'
mkdirSync(SHOTS, { recursive: true })

export const results = []
export const consoleIssues = []
export function check(id, pass, detail = '') {
  results.push({ id, pass: !!pass, detail: String(detail).slice(0, 600) })
  console.log(`${pass ? 'PASS' : 'FAIL'} ${id} ${detail ? '— ' + String(detail).slice(0, 300) : ''}`)
}
export function note(id, detail) {
  results.push({ id, pass: null, detail: String(detail).slice(0, 600) })
  console.log(`NOTE ${id} — ${String(detail).slice(0, 300)}`)
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export async function launch() {
  const executablePath = await sparticuz.executablePath()
  return pwChromium.launch({ executablePath, args: sparticuz.args, headless: true })
}

export async function newPage(browser, viewport = { width: 1366, height: 900 }, label = 'page') {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') consoleIssues.push({ label, type: m.type(), text: m.text().slice(0, 300) }) })
  page.on('pageerror', (e) => consoleIssues.push({ label, type: 'pageerror', text: String(e.message).slice(0, 300) }))
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('favicon')) consoleIssues.push({ label, type: 'http', text: `${r.status()} ${r.url().slice(0, 160)}` }) })
  return { ctx, page }
}

export async function go(page, path) {
  await page.goto(BASE + path, { waitUntil: 'load' })
  await sleep(900)
}

// Click a visible button whose accessible name contains `name`. Waits for the simulated action to settle.
export async function click(page, name, { exact = false, settle = 1000 } = {}) {
  const btn = page.getByRole('button', { name, exact }).filter({ hasNotText: /^$/ }).first()
  const count = await page.getByRole('button', { name, exact }).count()
  if (!count) return { ok: false, reason: `no button "${name}"` }
  if (await btn.isDisabled()) return { ok: false, reason: `button "${name}" disabled` }
  await btn.click()
  await sleep(settle)
  const status = await statusText(page)
  return { ok: true, status }
}

export async function has(page, name) {
  return (await page.getByRole('button', { name }).count()) > 0
}

export async function statusText(page) {
  const toast = await page.locator('[role=status]').first().textContent().catch(() => '')
  const err = await page.locator('[role=alert]').first().textContent().catch(() => '')
  return { toast: (toast || '').trim(), error: (err || '').trim() }
}

export async function bodyText(page) {
  return (await page.locator('body').innerText().catch(() => '')) || ''
}

export async function shot(page, name) {
  const file = `${SHOTS}/${name}.png`
  await page.screenshot({ path: file, fullPage: true }).catch(() => {})
  return file
}

export function jobIdFromUrl(url) {
  const m = url.match(/\/jobs\/([^/?#]+)/)
  return m ? m[1] : null
}
