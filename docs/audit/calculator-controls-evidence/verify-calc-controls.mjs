import { launch, newPage, check, sleep, consoleIssues } from './lib.mjs'
const BASE = process.env.PRINTY_BASE || 'http://127.0.0.1:3007'
const SHOTS = '/home/user/printy_remake/docs/audit/calculator-controls-evidence'
const cs = (page, sel, props) => page.locator(sel).first().evaluate((el, props) => {
  const s = getComputedStyle(el); const out = {}; for (const p of props) out[p] = s.getPropertyValue(p); return out
}, props)
const browser = await launch()
{
  const { ctx, page } = await newPage(browser, { width: 1366, height: 900 }, 'desktop')
  await page.goto(BASE + '/quote', { waitUntil: 'load' }); await sleep(1500)
  await page.screenshot({ path: `${SHOTS}/desktop-full.png`, fullPage: true })

  // Products
  const products = page.locator('[data-testid^="product-"]')
  check('P1 ten rectangular product cards', (await products.count()) === 10, await products.count())
  const xs = []
  for (let i = 0; i < 3; i++) xs.push(Math.round((await products.nth(i).boundingBox()).x))
  check('P2 desktop grid is three columns', xs[0] < xs[1] && xs[1] < xs[2] && Math.abs((await products.nth(0).boundingBox()).y - (await products.nth(2).boundingBox()).y) < 2, JSON.stringify(xs))
  const box = await products.nth(0).boundingBox()
  check('P3 product card is rectangular (radius 14px, not pill)', (await cs(page, '[data-testid="product-product-2"]', ['border-radius'])) && (await cs(page, '[data-testid="product-product-2"]', ['border-radius']))['border-radius'] === '14px')
  check('P4 default product selected (aria-pressed)', (await products.nth(0).getAttribute('aria-pressed')) === 'true')
  const selBorder = (await cs(page, '[data-testid="product-product-1"]', ['border-top-color']))['border-top-color']
  const unselBorder = (await cs(page, '[data-testid="product-product-2"]', ['border-top-color']))['border-top-color']
  check('P5 selected card has orange border; unselected does not', selBorder === 'rgb(229, 71, 37)' && unselBorder !== selBorder, `${selBorder} vs ${unselBorder}`)
  await page.locator('[data-testid="product-product-2"]').click(); await sleep(300)
  check('P6 clicking a product changes state (one selected)', (await page.locator('[data-testid="product-product-2"]').getAttribute('aria-pressed')) === 'true' && (await page.locator('[data-testid="product-product-1"]').getAttribute('aria-pressed')) === 'false')
  check('P7 product switch resets size to that product options', (await page.locator('[data-testid="size-a5"]').getAttribute('aria-pressed')) === 'true')

  // Chips: selection changes state, single choice
  await page.locator('[data-testid="paper-art_paper_130gsm"]').click(); await sleep(200)
  const papers = page.locator('[data-testid^="paper-"]')
  let pressedCount = 0; for (let i = 0; i < await papers.count(); i++) if ((await papers.nth(i).getAttribute('aria-pressed')) === 'true') pressedCount++
  check('C1 paper chip click selects it; exactly one selected', pressedCount === 1 && (await page.locator('[data-testid="paper-art_paper_130gsm"]').getAttribute('aria-pressed')) === 'true')
  const selChip = await cs(page, '[data-testid="paper-art_paper_130gsm"]', ['background-image', 'color', 'border-top-color', 'border-radius', 'box-shadow'])
  const unselChip = await cs(page, '[data-testid="paper-art_paper_170gsm"]', ['background-image', 'color', 'border-radius', 'box-shadow'])
  check('C2 selected chip: orange gradient, white text, orange shadow, pill radius', /229, 71, 37|240, 106, 75/.test(selChip['background-image']) && selChip.color === 'rgb(255, 255, 255)' && selChip['border-radius'] === '999px' && /229, 71, 37/.test(selChip['box-shadow']), selChip['background-image'].slice(0, 90))
  check('C3 unselected chip: raised paper gradient, not orange', !/229, 71, 37/.test(unselChip['background-image']) && unselChip['box-shadow'] !== 'none', unselChip['background-image'].slice(0, 90))
  await page.locator('[data-testid="sides-double"]').click(); await sleep(200)
  check('C4 sides chip works (both sides selected)', (await page.locator('[data-testid="sides-double"]').getAttribute('aria-pressed')) === 'true' && (await page.locator('[data-testid="sides-single"]').getAttribute('aria-pressed')) === 'false')

  // Hover and pressed
  const chip = page.locator('[data-testid="size-a4"]')
  await chip.hover(); await sleep(250)
  check('C5 hover lifts chip (translateY -1px)', (await cs(page, '[data-testid="size-a4"]', ['transform']))['transform'] !== 'none')
  await page.mouse.move(0, 0); await sleep(200)
  const b = await chip.boundingBox()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await sleep(250)
  const pressedTf = (await cs(page, '[data-testid="size-a4"]', ['transform']))['transform']
  const pressedSh = (await cs(page, '[data-testid="size-a4"]', ['box-shadow']))['box-shadow']
  check('C6 pressed chip moves inward and shows inset shadow', pressedTf !== 'none' && /inset/.test(pressedSh), `${pressedTf} | ${pressedSh.slice(0, 60)}`)
  await page.mouse.up(); await sleep(300)
  check('C7 mouse click on chip selects it', (await chip.getAttribute('aria-pressed')) === 'true')
  await page.mouse.move(0, 0)

  // Keyboard
  await page.locator('[data-testid="sides-single"]').focus()
  await page.keyboard.press('Space'); await sleep(200)
  check('K1 keyboard Space selects a chip', (await page.locator('[data-testid="sides-single"]').getAttribute('aria-pressed')) === 'true')
  await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab'); await sleep(150)
  const outline = (await cs(page, '[data-testid="sides-single"]', ['outline-style', 'outline-color']))
  check('K2 focus-visible shows outline on chip', outline['outline-style'] === 'solid' || (await page.locator('[data-testid="sides-single"]').evaluate(el => el.matches(':focus-visible'))), JSON.stringify(outline))
  await page.locator('[data-testid="product-product-3"]').focus(); await page.keyboard.press('Enter'); await sleep(200)
  check('K3 keyboard Enter selects product card', (await page.locator('[data-testid="product-product-3"]').getAttribute('aria-pressed')) === 'true')

  // Quantity
  await page.locator('[data-testid="quantity-1000"]').click(); await sleep(200)
  check('Q1 preset 1,000 sets quantity input', (await page.locator('#quantity').inputValue()) === '1000' && (await page.locator('[data-testid="quantity-1000"]').getAttribute('aria-pressed')) === 'true')
  await page.locator('[data-testid="qty-plus"]').click(); await sleep(150)
  check('Q2 plus key steps by 50', (await page.locator('#quantity').inputValue()) === '1050')
  await page.locator('[data-testid="qty-minus"]').click(); await page.locator('[data-testid="qty-minus"]').click(); await sleep(150)
  check('Q3 minus key steps back and preset state follows', (await page.locator('#quantity').inputValue()) === '950' && (await page.locator('[data-testid="quantity-1000"]').getAttribute('aria-pressed')) === 'false')
  await page.locator('#quantity').fill('1'); await page.locator('[data-testid="qty-minus"]').click(); await sleep(150)
  check('Q4 stepper never goes below 1', (await page.locator('#quantity').inputValue()) === '1')
  await page.locator('[data-testid="quantity-500"]').click(); await sleep(150)

  // Disabled appearance (style check only: no real option is disabled in the data)
  await page.locator('[data-testid="size-a4"]').evaluate(el => { el.disabled = true })
  const dis = await cs(page, '[data-testid="size-a4"]', ['opacity', 'cursor'])
  check('D1 disabled chip has a clear disabled appearance', dis.opacity === '0.5' && dis.cursor === 'not-allowed', JSON.stringify(dis))
  await page.locator('[data-testid="size-a4"]').evaluate(el => { el.disabled = false })

  // Screenshots of states
  await page.locator('[data-testid="product-product-1"]').evaluate(el => el.scrollIntoView({ block: 'center' })); await sleep(200)
  const group = page.locator('[role="group"][aria-labelledby="size-label"]')
  await group.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${SHOTS}/desktop-viewport.png` })
  await page.locator('form').first().screenshot({ path: `${SHOTS}/desktop-form.png` })
  await page.screenshot({ path: `${SHOTS}/desktop-top.png`, clip: { x: 0, y: 0, width: 1366, height: 900 } })
  await ctx.close()
}
{
  const { ctx, page } = await newPage(browser, { width: 390, height: 844, isMobile: true, hasTouch: false }, 'mobile')
  await page.goto(BASE + '/quote', { waitUntil: 'load' }); await sleep(1500)
  const sw = await page.evaluate(() => document.documentElement.scrollWidth)
  check('M1 no horizontal overflow at 390px', sw <= 390, `scrollWidth=${sw}`)
  const mx = []; for (let i = 0; i < 2; i++) mx.push(Math.round((await page.locator('[data-testid^="product-"]').nth(i).boundingBox()).x))
  check('M2 mobile product grid is two columns', mx[1] > mx[0] + 100, JSON.stringify(mx))
  await page.locator('form').first().screenshot({ path: `${SHOTS}/mobile-form.png` })
  await page.screenshot({ path: `${SHOTS}/mobile-viewport.png` })
  await ctx.close()
}
await browser.close()
const fails = (await import('./lib.mjs')).results.filter(r => !r.pass)
console.log(`TOTAL ${(await import('./lib.mjs')).results.length} fails=${fails.length}`)
console.log('console issues:', JSON.stringify(consoleIssues.slice(0, 6)))
