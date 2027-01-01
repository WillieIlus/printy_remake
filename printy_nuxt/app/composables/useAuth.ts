import { storeToRefs } from 'pinia'
import { useAuthStore } from '~/stores/auth'

/**
 * Thin facade over the auth Pinia store so components and middleware share one
 * entry point (matches the layout described in the repository README).
 */
export function useAuth() {
  const store = useAuthStore()
  const { user, role, isAuthenticated, bootstrapped, loading } =
    storeToRefs(store)

  return {
    store,
    user,
    role,
    isAuthenticated,
    bootstrapped,
    loading,
    activeRole: store.activeRole,
    isBuyer: store.isBuyer,
    isManager: store.isManager,
    isPrinter: store.isPrinter,
    isAdmin: store.isAdmin,
    fullName: store.fullName,
    initials: store.initials,
    signIn: store.signIn.bind(store),
    signOut: store.signOut.bind(store),
    register: store.register.bind(store),
    fetchSession: store.fetchSession.bind(store),
  }
}
