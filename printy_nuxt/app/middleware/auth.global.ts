import type { Role } from '~/types'
import { legacyRoute } from '~/utils/legacyRoutes'

const PROTECTED: Array<{ prefix: string; roles: Role[] }> = [
  { prefix: '/buyer', roles: ['buyer', 'admin'] },
  { prefix: '/manager', roles: ['manager', 'admin'] },
  { prefix: '/printer', roles: ['printer', 'admin'] },
  { prefix: '/admin', roles: ['admin'] },
]

const ROLE_HOME: Partial<Record<Role, string>> = {
  buyer: '/buyer',
  manager: '/manager',
  printer: '/printer',
  admin: '/admin',
}

/**
 * Session bootstrap + route protection.
 *
 * Frontend hiding is never the security boundary — every mutation also checks
 * the backend permission. This middleware only keeps users out of screens their
 * role cannot use and sends them to the right workspace after sign-in.
 */
export default defineNuxtRouteMiddleware(async (to) => {
  // Normalise backend/legacy /app/*, /track/<code> and renamed top-level URLs
  // onto current routes before the session and role guards evaluate them.
  const legacyTarget = legacyRoute(to.fullPath)
  if (legacyTarget) {
    return navigateTo(legacyTarget, { replace: true })
  }

  const auth = useAuthStore()

  if (!auth.bootstrapped) {
    await auth.fetchSession()
  }

  const meta = to.meta as { public?: boolean; layout?: string } | undefined
  if (meta?.public) return

  const match = PROTECTED.find((p) => to.path.startsWith(p.prefix))

  // Shared authenticated screens (settings, shared ticket links) need a session
  // but no specific role.
  const needsSession = Boolean(match) || to.path.startsWith('/settings')

  if (!needsSession) return

  if (!auth.isAuthenticated) {
    return navigateTo({
      path: '/auth/sign-in',
      query: { redirect: to.fullPath },
    })
  }

  if (match && auth.activeRole && !match.roles.includes(auth.activeRole)) {
    return navigateTo(ROLE_HOME[auth.activeRole] ?? "/buyer")
  }
})
