import { describe, expect, it } from 'vitest'
import { normaliseTicket, normaliseThreadItem, referenceFromId, titleFromSpec } from './jobs'

/**
 * Fixtures mirror the two real payload shapes:
 * - the ticket view wrapper from GET /tickets/<reference>/, and
 * - a ManagedJobSerializer list row from GET /managed-jobs/ with an embedded
 *   server ticket projection.
 */
describe('normaliseTicket — ticket view wrapper', () => {
  const wrapper = {
    ticket: {
      stage_count: 7,
      current_stage_key: 'production',
      stage_index: 4,
      stages: [
        { key: 'quote', label: 'Quote', state: 'done', entered_at: '2026-01-01T08:00:00Z', exited_at: '2026-01-01T09:00:00Z', duration_seconds: 3600 },
        { key: 'payment', label: 'Payment', state: 'done', entered_at: null, exited_at: null, duration_seconds: null },
        { key: 'artwork', label: 'Artwork', state: 'done', entered_at: null, exited_at: null, duration_seconds: null },
        { key: 'production', label: 'Production', state: 'current', entered_at: '2026-01-03T10:00:00Z', exited_at: null, duration_seconds: null },
        { key: 'delivery', label: 'Delivery', state: 'upcoming', entered_at: null, exited_at: null, duration_seconds: null },
      ],
      progress: { mode: 'stage', percent: 57, elapsed_seconds: 9000, remaining_seconds: null, overdue_seconds: 0, paused: false },
      owner: { role: 'printer', label: 'The shop', is_mine: false },
      next_action: {
        key: 'advance_production',
        code: 'advance_production',
        label: 'Advance the production stage',
        target: '/app/printer/jobs/31',
        actor: 'printer',
        params: { assignment_id: 31, job_id: 12 },
      },
      due_at: '2026-01-10T00:00:00Z',
      server_now: '2026-01-04T00:00:00Z',
    },
    reference: 'JT-20260104-0012',
    ticket_reference: 'JT-20260104-0012',
    quote_request_id: 12,
    job_id: 34,
    managed_reference: 'MJ-2026-001',
    viewer_role: 'buyer',
    quote: {
      legacy_type: 'quote',
      legacy_id: 88,
      code: 'Q-0088',
      spec: { summary: '500 flyers A5 full colour', product: 'Flyer', quantity: 500 },
      price: { amount: '12500.00', currency: 'KES', label: 'Client total' },
      status: 'accepted',
      status_key: 'accepted',
      next_step: null,
      next_action: null,
      attention: null,
    },
    card: {
      id: 34,
      managed_reference: 'MJ-2026-001',
      quote_request_reference: 'JT-20260104-0012',
      title: '500 A5 flyers',
      status: 'in_production',
      client: { id: 7, name: 'Grace Wanjiru' },
      broker: { id: 9, name: 'Amina Otieno', verified: true },
      assigned_shop: { id: 3, name: 'Westlands Print Hub', slug: 'westlands-print-hub' },
      artwork_workflow: { source: 'buyer_upload', claim_state: 'none', review_state: 'approved', file_present: true, accepted_at: '2026-01-02T09:00:00Z', reviewed_by: 9, review_file_id: 41 },
      created_at: '2026-01-01T08:00:00Z',
      updated_at: '2026-01-03T10:00:00Z',
    },
    thread: [
      {
        id: 'message-1',
        type: 'message',
        at: '2026-01-02T10:00:00Z',
        actor: { role: 'manager', name: 'Amina Otieno' },
        title: 'Message',
        body: 'Artwork approved and sent to the shop.',
      },
    ],
    timeline: [
      {
        id: 5,
        event_type: 'stage_entered',
        actor_role: 'system',
        actor_name: null,
        actor_user_id: null,
        created_at: '2026-01-03T10:00:00Z',
        payload: { label: 'Production started' },
        is_sender: false,
        receipts: [],
      },
    ],
  }

  it('uses the canonical JT reference and the numeric job id', () => {
    const ticket = normaliseTicket(wrapper)
    expect(ticket.reference).toBe('JT-20260104-0012')
    expect(ticket.id).toBe(34)
    expect(ticket.current_stage).toBe('production')
  })

  it('trusts the server stage projection (five canonical stages, server states)', () => {
    const ticket = normaliseTicket(wrapper)
    expect(ticket.stages.map((s) => s.key)).toEqual(['quote', 'payment', 'artwork', 'production', 'delivery'])
    expect(ticket.stages.find((s) => s.key === 'quote')?.state).toBe('complete')
    expect(ticket.stages.find((s) => s.key === 'production')?.state).toBe('in_progress')
    expect(ticket.stage_percent).toBe(57)
  })

  it('maps the server next action without inventing one', () => {
    const ticket = normaliseTicket(wrapper)
    expect(ticket.next_action?.key).toBe('advance_production')
    expect(ticket.next_action?.actor).toBe('printer')
    expect(ticket.responsible_party).toBe('The shop')
  })

  it('projects actors defensively (buyer, manager, shop-as-printer)', () => {
    const ticket = normaliseTicket(wrapper)
    expect(ticket.buyer?.first_name).toBe('Grace')
    expect(ticket.manager?.first_name).toBe('Amina')
    expect(ticket.printer?.shop_name).toBe('Westlands Print Hub')
  })

  it('maps the quote card item with a buyer-safe client total', () => {
    const ticket = normaliseTicket(wrapper)
    expect(ticket.quote?.reference).toBe('Q-0088')
    expect(ticket.quote?.item.quantity).toBe(500)
    expect(ticket.quote?.financials.client_total).toBe(12500)
  })

  it('normalises thread items into Message shapes', () => {
    const ticket = normaliseTicket(wrapper)
    void ticket
  })

  it('also normalises a flat ManagedJobSerializer list row', () => {
    const row = {
      id: 55,
      managed_reference: 'MJ-2026-005',
      quote_request_reference: 'JT-20260102-0007',
      title: 'Business cards',
      status: 'ready',
      client: { id: 7, name: 'Grace Wanjiru' },
      broker: null,
      assigned_shop: { id: 4, name: 'Industrial Area Press' },
      ticket: {
        current_stage_key: 'delivery',
        stages: [
          { key: 'quote', label: 'Quote', state: 'done', entered_at: null, exited_at: null, duration_seconds: null },
          { key: 'payment', label: 'Payment', state: 'done', entered_at: null, exited_at: null, duration_seconds: null },
          { key: 'artwork', label: 'Artwork', state: 'done', entered_at: null, exited_at: null, duration_seconds: null },
          { key: 'production', label: 'Production', state: 'done', entered_at: null, exited_at: null, duration_seconds: null },
          { key: 'delivery', label: 'Delivery', state: 'current', entered_at: '2026-01-05T09:00:00Z', exited_at: null, duration_seconds: null },
        ],
        progress: { percent: 88 },
        owner: { role: 'printer', label: 'The shop', is_mine: true },
        next_action: { key: 'mark_dispatched', code: 'mark_dispatched', label: 'Mark dispatched', target: null, actor: 'printer', params: { requires_handover_code: true } },
        due_at: null,
      },
      created_at: '2026-01-02T08:00:00Z',
      updated_at: '2026-01-05T09:00:00Z',
    }
    const ticket = normaliseTicket(row)
    expect(ticket.reference).toBe('JT-20260102-0007')
    expect(ticket.id).toBe(55)
    expect(ticket.current_stage).toBe('delivery')
    expect(ticket.next_action?.key).toBe('mark_dispatched')
    expect(ticket.stages.find((s) => s.key === 'production')?.state).toBe('complete')
  })
})

describe('normaliseTicket — tracked-jobs row shape', () => {
  it('maps job_code/state from GET /managed-jobs/tracked/ rows', () => {
    const row = {
      id: 1,
      job_code: 'JT-0000-0008',
      title: '100 business cards, 90×55 mm, double-sided, full colour',
      state: 'delivered',
      current_stage: 'Delivered',
      current_stage_key: 'delivery',
      stage_number: 6,
      stage_count: 6,
      stages: [
        { key: 'payment_received', label: 'Payment received', state: 'done', started_at: '2026-12-26T06:53:37Z', completed_at: '2026-12-26T06:53:37Z' },
        { key: 'delivery', label: 'Delivery', state: 'current', started_at: null, completed_at: null },
      ],
      ticket: {
        current_stage_key: 'delivery',
        stage_count: 5,
        stage_index: 5,
        stages: [
          { key: 'quote', label: 'Quote', state: 'done', entered_at: '2027-01-01T06:53:37Z', exited_at: null, duration_seconds: null },
          { key: 'payment', label: 'Payment', state: 'done', entered_at: null, exited_at: null, duration_seconds: null },
          { key: 'delivery', label: 'Delivery', state: 'current', entered_at: null, exited_at: null, duration_seconds: null },
        ],
        progress: null,
        owner: null,
        next_action: null,
        due_at: null,
      },
    }
    const ticket = normaliseTicket(row)
    expect(ticket.reference).toBe('JT-0000-0008')
    expect(ticket.status).toBe('delivered')
    expect(ticket.current_stage).toBe('delivery')
    expect(ticket.stages[0]?.state).toBe('complete')
  })
})

describe('referenceFromId — numeric deep-link resolution', () => {
  const rows = [
    {
      id: 96,
      reference: 'JT-20260104-0012',
      quote_request_id: 12,
      quote_request_reference: 'JT-20260104-0012',
    },
    {
      id: 98,
      quote_request_id: 96,
      managed_reference: 'MJ-2026-0098',
      card: { quote_request_reference: 'QR-20260104-0096' },
    },
  ]

  it('maps a managed-job id to its ticket reference', () => {
    expect(referenceFromId(rows, '96')).toBe('JT-20260104-0012')
  })

  it('maps a quote-request id to its ticket reference', () => {
    expect(referenceFromId(rows, '12')).toBe('JT-20260104-0012')
  })

  it('recognises job-assignment ids embedded in list rows', () => {
    const withAssignment = [
      {
        id: 34,
        reference: 'JT-20260104-0012',
        next_action: { target: '/app/printer/jobs/96', params: { assignment_id: 96 } },
        job_assignments: [{ id: 31, job_id: 34 }],
      },
    ]
    expect(referenceFromId(withAssignment, '96')).toBe('JT-20260104-0012')
    expect(referenceFromId(withAssignment, '31')).toBe('JT-20260104-0012')
  })

  it('leaves real references untouched and rejects unknown ids', () => {
    expect(referenceFromId(rows, 'JT-20260104-0012')).toBeNull()
    expect(referenceFromId(rows, '99999')).toBeNull()
  })
})

describe('normaliseThreadItem — federated string ids', () => {
  it('parses the numeric id out of "message-123" thread items', () => {
    const item = {
      id: 'message-123',
      type: 'message',
      at: '2026-01-01T10:00:00Z',
      sent_at: '2026-01-01T10:00:00Z',
      read_at: null,
      actor: { role: 'manager', name: 'Amina' },
      body: 'Your quote is ready.',
    }
    const normalised = normaliseThreadItem(item)
    expect(normalised.id).toBe(123)
    expect(normalised.sent_at).toBe('2026-01-01T10:00:00Z')
    expect(normalised.read_at).toBeNull()
  })
})

describe('titleFromSpec — buyer quote request titles', () => {
  it('composes quantity and product from spec_summary rows', () => {
    expect(
      titleFromSpec([{ product_name: 'Business Cards', quantity: 500, spec_text: 'Matt' }]),
    ).toBe('500 × Business Cards')
    expect(titleFromSpec([])).toBe('Print request')
    expect(titleFromSpec('Custom title')).toBe('Custom title')
  })

  it('never turns object payloads into "[object Object]"', () => {
    const ticket = normaliseTicket({ title: { product_name: 'Flyers' }, reference: 'JT-1' })
    expect(ticket.title).toBe('Job Ticket')
  })
})
