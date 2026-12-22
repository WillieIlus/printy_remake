import { launch, newPage, go, click, has, bodyText, check, note, results, consoleIssues, sleep, shot } from './lib.mjs'

const browser = await launch()
try {
  // P1: buyer registration with a valid Kenyan number
  {
    const { page } = await newPage(browser, undefined, 'signup')
    await go(page, '/auth/sign-up')
    await page.fill('#full-name', 'Test Buyer')
    await page.fill('#new-email', 'test.buyer@example.co.ke')
    await page.fill('#phone', '+254 712 345 678')
    await page.getByRole('button', { name: /Create demo profile/i }).first().click()
    await sleep(900)
    const body = await bodyText(page)
    note('probe.signup', `url=${page.url()} | alert=${(await page.locator('[role=alert]').allTextContents()).join(' | ')} | body has 'Enter your name, a valid email': ${body.includes('Enter your name, a valid email')}`)
    await page.close()
  }

  // P2: buyer-2 quotes list / job-02 draft quote total visibility
  {
    const { page } = await newPage(browser, undefined, 'buyer')
    await go(page, '/buyer/quotes?demoUserId=buyer-2')
    await shot(page, 'probe-buyer-quotes')
    const t = await bodyText(page)
    note('probe.draftPrice', `buyer-2 quotes list contains 'KES 24,600': ${t.includes('24,600')} | 'draft' label: ${t.toLowerCase().includes('draft')}`)
    await go(page, '/buyer/quotes/quote-02?demoUserId=buyer-2')
    const q = await bodyText(page)
    note('probe.draftPriceDetail', `quote-02 buyer page shows 24,600: ${q.includes('24,600')} | status shown: ${q.match(/draft|request received|Being prepared/i)?.[0]}`)
    await shot(page, 'probe-buyer-draft-quote')
    await page.close()
  }

  // P3: buyer job-12 "Next step" card raw nextAction text
  {
    const { page } = await newPage(browser, undefined, 'buyer')
    await go(page, '/buyer/jobs/job-12?demoUserId=buyer-4')
    const t = await bodyText(page)
    note('probe.nextAction', `buyer-4 job-12 contains 'Select another production partner': ${t.includes('Select another production partner')} | contains 'Your manager is arranging': ${t.includes('arranging')}`)
    await shot(page, 'probe-buyer-job12')
    await page.close()
  }

  // P4: manager job-05 — approve visible while manager's own correction request is open
  {
    const { page } = await newPage(browser, undefined, 'manager')
    await go(page, '/manager/jobs/job-05?demoUserId=user-m2')
    note('probe.approveWhileChangesRequested', `manager-2 job-05 approve button visible: ${await has(page, 'Approve artwork')} | request corrections visible: ${await has(page, 'Request corrections')}`)
    await shot(page, 'probe-manager-job05')
    await page.close()
  }

  // P5: printer privacy — artwork uploader name and delivery address on printer ticket (job-13, printer-1 = user-p1)
  {
    const { page } = await newPage(browser, undefined, 'printer')
    await go(page, '/printer/jobs/job-13?demoUserId=user-p1')
    const t = await bodyText(page)
    note('probe.printerPrivacy', `printer job-13 shows buyer uploader 'Faith Muthoni': ${t.includes('Faith Muthoni')} | delivery 'Westlands'/'Kilimani'/'Ruiru' etc: ${/Westlands|Kilimani|Ruiru|Ngong|Karen|Kiambu|Nairobi/.test(t)} | buyer name shown: ${t.includes('Requested by')}`)
    await shot(page, 'probe-printer-job13')
    await page.close()
  }

  // P6: localStorage data layer exposure for buyer role
  {
    const { page } = await newPage(browser, undefined, 'buyer')
    await go(page, '/buyer?demoUserId=buyer-2')
    const ls = await page.evaluate(() => localStorage.getItem('printy-prototype-state-v1') || '')
    note('probe.dataLayer', `buyer-role localStorage contains productionCost: ${ls.includes('productionCost')} | contains printer names: ${ls.includes('Eliud Maina')} | contains shop names: ${ls.includes('Eastline Printworks')} | size=${ls.length}`)
    await page.close()
  }

  // P7: quote calculator existence / estimate before manager response
  {
    const { page } = await newPage(browser, undefined, 'public')
    await go(page, '/products')
    const t = await bodyText(page)
    note('probe.calculator', `public products page has price/estimate calculator text: ${/KES|calculat|estimate|per copy/i.test(t)} | links: ${(await page.locator('a').allTextContents()).filter(x=>/quot|request|calc/i.test(x)).join(' | ')}`)
    await page.close()
  }
} finally {
  await browser.close()
}
console.log('\nconsole issues (sample):', consoleIssues.slice(0, 12))
