import { describe, expect, it } from 'vitest'
import { legacyRoute } from './legacyRoutes'

describe('legacyRoute — backend /app/* deep links', () => {
  it('maps buyer order links by type', () => {
    expect(legacyRoute('/app/buyer/orders/7?type=request')).toBe('/buyer/jobs/JT-7?type=request')
    expect(legacyRoute('/app/buyer/orders/7')).toBe('/buyer/jobs/7')
  })

  it('maps buyer jobs, requests and quotes onto the unified ticket view', () => {
    expect(legacyRoute('/app/buyer/jobs/12')).toBe('/buyer/jobs/12')
    expect(legacyRoute('/app/buyer/requests/9')).toBe('/buyer/jobs/JT-9')
    expect(legacyRoute('/app/buyer/quotes/9/')).toBe('/buyer/jobs/JT-9')
  })

  it('maps the buyer workspace and its quote tab', () => {
    expect(legacyRoute('/app/buyer')).toBe('/buyer')
    expect(legacyRoute('/app/buyer?tab=quote')).toBe('/buyer/quote-request?tab=quote')
  })

  it('maps manager quote and job links', () => {
    expect(legacyRoute('/app/manager/quotes/3/')).toBe('/manager/pricing/3?request=3')
    expect(legacyRoute('/app/manager/jobs/5')).toBe('/manager/jobs/5')
    expect(legacyRoute('/app/manager?job=44')).toBe('/manager/jobs/44?job=44')
    expect(legacyRoute('/app/manager?quote_request=8')).toBe('/manager/pricing/8?quote_request=8&request=8')
    expect(legacyRoute('/app/manager')).toBe('/manager')
  })

  it('maps printer assignment and shop links', () => {
    expect(legacyRoute('/app/printer/jobs/31')).toBe('/printer/jobs/31')
    expect(legacyRoute('/app/printer/rates')).toBe('/printer/shop')
    expect(legacyRoute('/app/printer/shop')).toBe('/printer/shop')
  })

  it('passes current role sub-pages through after stripping /app', () => {
    expect(legacyRoute('/app/manager/messages')).toBe('/manager/messages')
    expect(legacyRoute('/app/admin/tickets/12')).toBe('/admin/tickets/12')
    expect(legacyRoute('/app/printer/earnings')).toBe('/printer/earnings')
  })

  it('sends unknown /app surfaces home', () => {
    expect(legacyRoute('/app/something-removed')).toBe('/')
  })

  it('does not invent a destination for the unbuilt client portal', () => {
    expect(legacyRoute('/app/client-invite?token=abc')).toBeNull()
  })
})

describe('legacyRoute — public links', () => {
  it('maps /track/<code> to the query-driven tracker', () => {
    expect(legacyRoute('/track/QR-TRACK-0003')).toBe('/track?code=QR-TRACK-0003')
    expect(legacyRoute('/track/JT-20260104-0012/')).toBe('/track?code=JT-20260104-0012')
  })

  it('maps renamed top-level pages', () => {
    expect(legacyRoute('/quote')).toBe('/calculator')
    expect(legacyRoute('/products')).toBe('/calculator')
    expect(legacyRoute('/sign-in?next=/buyer')).toBe('/auth/sign-in?next=%2Fbuyer')
    expect(legacyRoute('/sign-up')).toBe('/auth/register/buyer')
    expect(legacyRoute('/join/manager')).toBe('/auth/register/manager')
    expect(legacyRoute('/join/printer')).toBe('/auth/register/printer')
    expect(legacyRoute('/notifications')).toBe('/buyer/notifications')
  })

  it('maps the older /dashboard scheme', () => {
    expect(legacyRoute('/dashboard/client/jobs/55')).toBe('/buyer/jobs/55')
    expect(legacyRoute('/dashboard/partner/quotes/3')).toBe('/manager')
    expect(legacyRoute('/dashboard/partner')).toBe('/manager')
    expect(legacyRoute('/dashboard/production')).toBe('/printer')
    expect(legacyRoute('/dashboard/admin')).toBe('/admin')
  })
})

describe('legacyRoute — current routes are untouched', () => {
  it.each([
    '/',
    '/calculator',
    '/track',
    '/buyer',
    '/buyer/jobs/12',
    '/manager/pricing/3',
    '/printer/jobs/31',
    '/admin/tickets/2',
    '/share/abc123',
    '/q/abc123',
    '/auth/sign-in',
    '/auth/reset-password?key=abc-def',
    '/settings',
  ])('leaves %s alone', (path) => {
    expect(legacyRoute(path)).toBeNull()
  })

  it('ignores non-path and empty input', () => {
    expect(legacyRoute('')).toBeNull()
    expect(legacyRoute(null)).toBeNull()
    expect(legacyRoute(undefined)).toBeNull()
    expect(legacyRoute('https://printy.ke/app/buyer')).toBeNull()
  })
})
