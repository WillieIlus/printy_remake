import { describe, expect, it } from 'vitest'
import { shortRoleTitle, timeGreeting } from './greeting'

describe('timeGreeting', () => {
  it('greets the morning, afternoon and evening in Swahili', () => {
    expect(timeGreeting(6)).toBe('Habari ya asubuhi')
    expect(timeGreeting(13)).toBe('Habari ya mchana')
    expect(timeGreeting(18)).toBe('Habari ya jioni')
  })

  it('salutes the night owls', () => {
    expect(timeGreeting(23)).toBe('Bingwa wa usiku')
    expect(timeGreeting(3)).toBe('Bingwa wa usiku')
    expect(timeGreeting(4.9)).toBe('Bingwa wa usiku')
  })

  it('bounds the day cleanly', () => {
    expect(timeGreeting(5)).toBe('Habari ya asubuhi')
    expect(timeGreeting(12)).toBe('Habari ya mchana')
    expect(timeGreeting(17)).toBe('Habari ya jioni')
    expect(timeGreeting(22)).toBe('Bingwa wa usiku')
  })
})

describe('shortRoleTitle', () => {
  it('maps every UI role to a short title', () => {
    expect(shortRoleTitle('buyer')).toBe('Buyer')
    expect(shortRoleTitle('manager')).toBe('Print manager')
    expect(shortRoleTitle('printer')).toBe('Print partner')
    expect(shortRoleTitle('admin')).toBe('Printy admin')
  })

  it('stays friendly without a role', () => {
    expect(shortRoleTitle(null)).toBe('Welcome')
    expect(shortRoleTitle('junk')).toBe('Welcome')
  })
})
