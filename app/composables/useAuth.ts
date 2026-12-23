export type UiRole = 'buyer' | 'manager' | 'printer' | 'admin'

export const ROLE_TO_UI: Record<string, UiRole> = { client: 'buyer', partner: 'manager', production: 'printer', super_admin: 'admin' }
export const UI_TO_ROLE: Record<UiRole, string> = { buyer: 'client', manager: 'partner', printer: 'production', admin: 'super_admin' }

export function useAuth() {
  const user = useState<any>('authUser', () => null)
  const loaded = useState<boolean>('authLoaded', () => false)
  const activeRole = useState<string>('activeRole', () => '')

  const roles = computed<UiRole[]>(() => {
    const list: string[] = user.value?.roles?.length ? user.value.roles : user.value?.role ? [user.value.role] : []
    return [...new Set(list.map(r => ROLE_TO_UI[r]).filter(Boolean) as UiRole[])]
  })
  const role = computed<UiRole | null>(() => ROLE_TO_UI[activeRole.value || user.value?.active_role || user.value?.role] ?? roles.value[0] ?? null)
  const home = computed(() => (role.value ? `/${role.value}` : '/'))

  async function fetchMe() {
    try {
      const me = await api('auth/me/')
      user.value = me?.user ?? me
    } catch {
      user.value = null
    }
    loaded.value = true
    return user.value
  }

  /** Switches workspace for accounts that hold more than one role. */
  function switchRole(next: UiRole) {
    activeRole.value = UI_TO_ROLE[next]
    localStorage.setItem('printy-active-role', activeRole.value)
  }

  async function login(email: string, password: string) {
    activeRole.value = ''
    localStorage.removeItem('printy-active-role')
    await api('auth/login/', { method: 'POST', body: { email, password } })
    return fetchMe()
  }

  async function logout() {
    try { await api('auth/logout/', { method: 'POST', body: {} }) } catch { /* the session is discarded either way */ }
    user.value = null
    activeRole.value = ''
    localStorage.removeItem('printy-active-role')
    await navigateTo('/auth/sign-in')
  }

  return { user, loaded, roles, role, home, fetchMe, login, logout, switchRole }
}
