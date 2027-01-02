import { describe, expect, it, vi, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const quoteRequest = {
  item_type: 'quote_request',
  attention: { label: 'Waiting on your manager' },
  created_at: '2026-12-28T18:14:00Z',
  updated_at: '2026-12-28T18:14:00Z',
  quote_request: {
    id: 86,
    request_reference: 'JT-20261228-0086',
    status: 'sent',
    spec_summary: [{ product_name: 'Business Cards', quantity: 500, spec_text: 'Matt' }],
    latest_response: null,
  },
  ticket: {
    current_stage_key: 'quote',
    stages: [
      { key: 'quote', label: 'Quote', state: 'current' },
      { key: 'payment', label: 'Payment', state: 'upcoming' },
    ],
    progress: { percent: 10 },
    owner: { role: 'manager', label: 'Manager', is_mine: false },
    next_action: { code: 'none', label: 'Waiting on your manager', target: null, actor: 'manager' },
  },
}

const managedRow = {
  id: 34,
  reference: 'JT-20261220-0079',
  title: '500 Flyers',
  status: 'in_production',
  stages: [],
  created_at: '2026-12-20T10:00:00Z',
}

const calls: string[] = []
const api = {
  get: vi.fn(async (url: string) => {
    calls.push(url)
    if (url === '/managed-jobs/') return [managedRow]
    if (url === '/calculator/buyer-quotes/') return [quoteRequest]
    if (url === '/auth/me/') return { role: 'client', active_role: 'production', primary_role: 'client', roles: ['client', 'production'], first_name: 'Rift', last_name: 'P', email: 'rift@printy.ke', id: 3 }
    if (url === '/managed-jobs/99/card/') return { jobs: [{ id: 99, code: 'QR-20261201-0005', title: 'Posters A2' }] }
    if (url.startsWith('/tickets/')) return {
      reference: 'JT-20261228-0086',
      quote_request_id: 86,
      job_id: null,
      ticket: quoteRequest.ticket,
      card: null,
      quote: { legacy_id: 11, code: 'Q-11', spec: { product: 'Business Cards', quantity: 500 }, price: { amount: '12500.00', currency: 'KES' }, status: 'sent' },
      thread: [{ id: 'message-123', type: 'message', at: '2026-12-28T18:14:00Z', actor: { role: 'manager', name: 'Amina' }, body: 'Your quote is ready.' }],
      timeline: [],
    }
    throw new Error('unexpected GET ' + url)
  }),
  post: vi.fn(async () => ({})),
  setRole: vi.fn(),
}

;(globalThis as any).useApi = () => api
import { useJobsStore } from '~/stores/jobs'
import { resolvePublicApiBase, roleHeader } from '~/composables/useApi'
import { useAuthStore } from '~/stores/auth'
import { enrichRowsMissingReference, managedRowReference } from '~/stores/jobs'

describe('buyer listing + opening flow', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    const auth = useAuthStore()
    auth.setRole('buyer')
    auth.user = { id: 7, role: 'client', first_name: 'Test', last_name: 'Buyer' } as any
  })

  it('lists both managed jobs and quote requests with readable titles', async () => {
    const jobs = useJobsStore()
    await jobs.fetchList()
    expect(jobs.error).toBeNull()
    expect(jobs.items.length).toBe(2)
    expect(jobs.items.map((t) => t.title)).toContain('500 × Business Cards')
    expect(jobs.items.every((t) => !t.title.includes('[object Object]'))).toBe(true)
    expect(calls).toContain('/calculator/buyer-quotes/')
  })

  it('opens a quote-stage ticket and loads its thread', async () => {
    const jobs = useJobsStore()
    await jobs.fetchByReference('JT-20261228-0086')
    expect(jobs.error).toBeNull()
    expect(jobs.current?.reference).toBe('JT-20261228-0086')
    expect(jobs.messages.length).toBe(1)
    expect(jobs.messages[0]?.id).toBe(123)
    expect(jobs.ticketReference).toBe('JT-20261228-0086')
  })
})

describe('resolvePublicApiBase', () => {
  it('uses the baked-in build env when present', () => {
    expect(resolvePublicApiBase('https://api.printy.ke/api/', 'printy.ke')).toBe('https://api.printy.ke/api')
  })

  it('falls back to the production API origin on printy.ke', () => {
    expect(resolvePublicApiBase('', 'printy.ke')).toBe('https://api.printy.ke/api')
    expect(resolvePublicApiBase('', 'www.printy.ke')).toBe('https://api.printy.ke/api')
  })

  it('keeps the relative /api proxy locally', () => {
    expect(resolvePublicApiBase('', 'localhost')).toBe('/api')
    expect(resolvePublicApiBase('', '127.0.0.1')).toBe('/api')
  })
})

describe('active role header', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('sends the backend role name for the selected app role', () => {
    const auth = useAuthStore()
    auth.setRole('buyer')
    expect(roleHeader()).toEqual({ 'X-Printy-Active-Role': 'client' })
    auth.setRole('manager')
    expect(roleHeader()).toEqual({ 'X-Printy-Active-Role': 'partner' })
    auth.setRole('printer')
    expect(roleHeader()).toEqual({ 'X-Printy-Active-Role': 'production' })
    auth.setRole('admin')
    expect(roleHeader()).toEqual({ 'X-Printy-Active-Role': 'super_admin' })
  })

  it('sends no header when no role is active', () => {
    useAuthStore().setRole(null)
    expect(roleHeader()).toEqual({})
  })
})

describe('managed-job list rows', () => {
  it('resolves a reference only from the row whose own id matches', () => {
    const rows = [{ id: 34, ticket_reference: 'JT-20261220-0079' }]
    expect(managedRowReference(rows as any, '34')).toBe('JT-20261220-0079')
    // 86 is a quote-request id elsewhere; it must not match managed row 34.
    expect(managedRowReference(rows as any, '86')).toBeNull()
  })

  it('fills the reference and title from the job card when a row lacks them', async () => {
    const rows: any[] = [{ id: 99, status: 'in_production' }]
    await enrichRowsMissingReference(rows)
    expect(rows[0].ticket_reference).toBe('QR-20261201-0005')
    expect(rows[0].title).toBe('Posters A2')
    expect(calls).toContain('/managed-jobs/99/card/')
  })
})

describe('role selection and session refresh', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('keeps the selected active role on session refresh (not the primary role)', async () => {
    const auth = useAuthStore()
    await auth.fetchSession()
    expect(auth.activeRole).toBe('printer')
  })

  it('lists only the roles the account holds', async () => {
    const auth = useAuthStore()
    await auth.fetchSession()
    expect(auth.heldRoles).toEqual(['buyer', 'printer'])
  })

  it('refuses to select a role the account does not hold', async () => {
    const auth = useAuthStore()
    auth.user = { id: 9, email: 'x@y.ke', roles: ['client'] } as any
    auth.role = 'buyer'
    auth.setRole('manager')
    expect(auth.activeRole).toBe('buyer')
    auth.setRole('buyer')
    expect(auth.activeRole).toBe('buyer')
  })
})
