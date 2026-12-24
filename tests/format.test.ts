import { describe, expect, it } from 'vitest'
import { appRoute, localUrl, matchProduct, money, normalisePhone, originOf, PHONE_PATTERN, productName, quoteStatus, tone, words } from '../app/utils/format'

describe('money', () => {
  it('keeps cents only when there are any', () => {
    expect(money(1862)).toBe('KES 1,862')
    expect(money('3258.5')).toBe('KES 3,258.50')
  })
  it('shows a dash for a missing amount, not zero', () => {
    expect(money(null)).toBe('—')
    expect(money('')).toBe('—')
    expect(money(0)).toBe('KES 0')
  })
})

describe('quoteStatus', () => {
  it('shows a declined offer even when the request still says responded', () => {
    expect(quoteStatus({ status: 'quoted', status_label: 'Responded', latest_response: { status: 'rejected' } })).toEqual({ status: 'rejected', label: 'Declined' })
  })
  it('otherwise keeps the server status', () => {
    expect(quoteStatus({ status: 'quoted', status_label: 'Responded', latest_response: { status: 'sent' } })).toEqual({ status: 'quoted', label: 'Responded' })
    expect(tone('rejected')).toBe('status-red')
  })
})

describe('matchProduct', () => {
  const products = [{ key: 'business_card' }, { key: 'flyer' }, { key: 'large_format', available: false }]
  it('matches a listed product to its calculator product', () => {
    expect(matchProduct(products, 'Business Cards Business Cards - Standard')?.key).toBe('business_card')
    expect(matchProduct(products, 'flyer')?.key).toBe('flyer')
  })
  it('finds nothing for an unknown, unavailable or missing product', () => {
    expect(matchProduct(products, 'Mugs')).toBeUndefined()
    expect(matchProduct(products, 'Large Format Banners')).toBeUndefined()
    expect(matchProduct(products, undefined)).toBeUndefined()
  })
})

describe('links and input', () => {
  it('maps backend deep links onto app routes', () => {
    expect(appRoute('/app/buyer/orders/7?type=request')).toBe('/buyer/quotes/7')
    expect(appRoute('/app/buyer/orders/7')).toBe('/buyer/jobs/7')
    expect(appRoute('/app/manager/quotes/3/')).toBe('/manager/quotes/3')
  })
  it('serves backend files through this origin', () => {
    expect(localUrl('http://127.0.0.1:8000/api/job-files/1/download/')).toBe('/api/job-files/1/download/')
  })
  it('points backend files at the API on static hosting', () => {
    const api = originOf('https://api.printy.ke/api/')
    expect(api).toBe('https://api.printy.ke')
    expect(localUrl('http://internal:8000/api/job-files/1/download/', api)).toBe('https://api.printy.ke/api/job-files/1/download/')
    expect(localUrl('/media/photos/a.jpg', api)).toBe('https://api.printy.ke/media/photos/a.jpg')
    expect(localUrl('https://cdn.example.com/a.jpg', api)).toBe('https://cdn.example.com/a.jpg')
    expect(originOf('')).toBe('')
  })
  it('accepts Kenyan numbers', () => {
    expect(normalisePhone('0712 345 678')).toBe('254712345678')
    expect(PHONE_PATTERN.test('+254712345678')).toBe(true)
    expect(PHONE_PATTERN.test('12345')).toBe(false)
  })
  it('never shows a sentence as a product name', () => {
    expect(productName('business_card')).toBe('Business card')
    expect(productName('Send this to the client')).toBe('')
    expect(words('awaiting_payment')).toBe('Awaiting payment')
  })
})
