import { describe, expect, it } from 'vitest'
import { normaliseRole, ROLE_TO_BACKEND_ROLE } from './roles'

describe('normaliseRole', () => {
  it('maps the backend vocabulary onto UI roles', () => {
    expect(normaliseRole('client')).toBe('buyer')
    expect(normaliseRole('partner')).toBe('manager')
    expect(normaliseRole('production')).toBe('printer')
    expect(normaliseRole('super_admin')).toBe('admin')
  })

  it('passes UI vocabulary through untouched', () => {
    expect(normaliseRole('buyer')).toBe('buyer')
    expect(normaliseRole('manager')).toBe('manager')
    expect(normaliseRole('printer')).toBe('printer')
    expect(normaliseRole('admin')).toBe('admin')
  })

  it('tolerates case, whitespace and junk', () => {
    expect(normaliseRole(' Client ')).toBe('buyer')
    expect(normaliseRole('')).toBeNull()
    expect(normaliseRole(null)).toBeNull()
    expect(normaliseRole(undefined)).toBeNull()
    expect(normaliseRole('nonsense')).toBeNull()
  })

  it('keeps the header map consistent with the inbound map', () => {
    expect(ROLE_TO_BACKEND_ROLE[normaliseRole('partner') ?? '']).toBe('partner')
    expect(ROLE_TO_BACKEND_ROLE[normaliseRole('client') ?? '']).toBe('client')
  })
})
