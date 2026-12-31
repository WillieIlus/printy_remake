import type { Role } from '~/types'

/** Backend role vocabulary → route roots. */
const ROLE_HOME: Partial<Record<Role, string>> = {
  buyer: '/buyer',
  manager: '/manager',
  printer: '/printer',
  admin: '/admin',
}

/**
 * Per-page role guard. Usage:
 *   definePageMeta({ role: 'manager' })
 * Admins may always enter.
 */
export default defineNuxtRouteMiddleware((to) => {
  const required = (to.meta as { role?: Role }).role
  if (!required) return

  const auth = useAuthStore()
  const role = auth.activeRole

  if (!role) {
    return navigateTo({ path: '/auth/sign-in', query: { redirect: to.fullPath } })
  }

  if (role !== required && role !== 'admin') {
    return navigateTo(ROLE_HOME[role] ?? "/buyer")
  }
})
