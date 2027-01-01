import type { Role } from '~/types'

/**
 * Role vocabulary bridge.
 *
 * The backend speaks `accounts/services/roles.py` vocabulary —
 * client / partner / production / super_admin — while the UI uses
 * buyer / manager / printer / admin. Every value crossing the API
 * boundary passes through one of these two maps:
 *
 * - `normaliseRole` (backend → UI): applied to inbound values in the
 *   auth store so the whole app (guards, menus, redirects) only ever
 *   sees UI vocabulary.
 * - `ROLE_TO_BACKEND_ROLE` (UI → backend): applied by the API client
 *   when it sends `X-Printy-Active-Role`.
 */

export const BACKEND_ROLE_TO_ROLE: Record<string, Role> = {
  client: 'buyer',
  partner: 'manager',
  production: 'printer',
  super_admin: 'admin',
}

export const ROLE_TO_BACKEND_ROLE: Record<string, string> = {
  buyer: 'client',
  manager: 'partner',
  printer: 'production',
  admin: 'super_admin',
}

/** Map any inbound role value (backend or UI vocabulary) to the UI role. */
export function normaliseRole(raw: string | null | undefined): Role | null {
  if (!raw) return null
  const value = String(raw).trim().toLowerCase()
  if (!value) return null
  const mapped = BACKEND_ROLE_TO_ROLE[value]
  if (mapped) return mapped
  if (['buyer', 'manager', 'printer', 'admin'].includes(value)) return value as Role
  return null
}
