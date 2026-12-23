/**
 * 'blocked': the site is embedded and the browser drops its cookies, so asking for access may help.
 * 'newtab':  access was refused; only opening the site in its own tab will work.
 * 'off':     cookies are switched off in the browser, which a page cannot change.
 */
export type CookieState = 'ok' | 'blocked' | 'newtab' | 'off'

export function useCookieAccess() {
  const state = useState<CookieState>('cookieState', () => 'ok')
  const granted = useState<boolean>('storageAccess', () => false)

  async function probe() {
    const headers: Record<string, string> = granted.value ? { 'x-storage-access': '1' } : {}
    await $fetch('/cookie-check', { method: 'POST', headers })
    return (await $fetch<{ ok: boolean }>('/cookie-check')).ok
  }

  async function check() {
    // A static site has no /cookie-check route and is not the preview-in-a-frame case it exists for.
    if (apiOrigin()) return
    if (!navigator.cookieEnabled) { state.value = 'off'; return }
    // Outside a frame the site's cookies are first-party and need no permission.
    if (window.self === window.top) { state.value = 'ok'; return }
    try { state.value = (await probe()) ? 'ok' : 'blocked' }
    catch { /* offline: the page reports that itself */ }
  }

  /** Must run directly from a click, or the browser refuses without asking. */
  async function allow() {
    try {
      await document.requestStorageAccess()
      granted.value = true
      state.value = (await probe()) ? 'ok' : 'newtab'
    } catch {
      state.value = 'newtab'
    }
    return state.value === 'ok'
  }

  return { state, granted, check, allow }
}
