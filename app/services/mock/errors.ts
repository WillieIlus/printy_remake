// Expected, user-facing refusals. Anything that is NOT a DomainError is an unexpected failure: the store shows a
// generic message to the user and keeps the raw error for development diagnostics (see stores/prototype.ts).
export class DomainError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'DomainError'
  }
}

export function isDomainError(error: unknown): error is DomainError {
  return error instanceof DomainError
}

/**
 * What the user sees for a failed action. Expected refusals keep their domain message. Anything else is unexpected:
 * the user gets a generic message with no internal detail, and the raw error is kept in `detail` for development.
 */
export function userFacingFailure(error: unknown): { message: string; unexpected: boolean; detail?: string } {
  if (isDomainError(error)) return { message: error.message, unexpected: false }
  const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error)
  return {
    message: 'That action could not be completed. Nothing was changed. Try again, or contact your Printy manager.',
    unexpected: true,
    detail,
  }
}
