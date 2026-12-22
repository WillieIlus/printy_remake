import { defineStore } from 'pinia'
import { usePrototypeStore } from '~/stores/prototype'
import type { Role } from '~/types/domain'

/**
 * Session facade over the single persisted prototype store. The active session (currentUserId) is the only
 * identity source; this facade adds no state of its own.
 */
export const useAuthStore = defineStore('auth-domain', () => {
  const core = usePrototypeStore()
  const role = computed<Role | null>(() => core.role)
  const user = computed(() => core.currentUser)
  /** Ordinary role switching. Administrator is refused here: it has its own entry (signInAdministrator). */
  const switchDemoRole = (next: Role, userId?: string | null): boolean => {
    if (next === 'admin') { core.error = 'Administrator access uses its own entry point.'; return false }
    return core.setRole(next, userId)
  }
  const signInAdministrator = (userId?: string) => core.signInAdministrator(userId)
  const registerBuyer = core.registerBuyer
  return { role, user, switchDemoRole, signInAdministrator, registerBuyer }
})
