import { describe, expect, it } from 'vitest'
import { authErrorMessage } from './auth'

describe('authErrorMessage', () => {
  it('reads the backend envelope message', () => {
    const err = {
      message: '[POST] "/api/auth/login/": 400 Bad Request',
      data: { code: 'BAD_REQUEST', message: 'No active account found with the given credentials.' },
    }
    expect(authErrorMessage(err, 'fallback')).toBe(
      'No active account found with the given credentials.',
    )
  })

  it('reads a DRF string detail', () => {
    expect(authErrorMessage({ data: { detail: 'Your account needs email verification.' } }, 'x')).toBe(
      'Your account needs email verification.',
    )
  })

  it('joins a DRF array detail', () => {
    expect(authErrorMessage({ data: { detail: ['First problem.', 'Second problem.'] } }, 'x')).toBe(
      'First problem. Second problem.',
    )
  })

  it('falls back to the generic error message, then the provided fallback', () => {
    expect(authErrorMessage({ message: 'Network error' }, 'fallback')).toBe('Network error')
    expect(authErrorMessage(null, 'fallback')).toBe('fallback')
  })
})
