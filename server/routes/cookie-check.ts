/**
 * Tells the browser whether it keeps the kind of cookie sign-in depends on.
 * POST sets a short-lived probe; GET reports whether it came back.
 */
export default defineEventHandler((event) => {
  if (event.method !== 'POST') return { ok: getCookie(event, 'printy-probe') === '1' }
  const partitioned = String(useRuntimeConfig(event).partitionedCookies) === 'true' && !getHeader(event, 'x-storage-access')
  setCookie(event, 'printy-probe', '1', { path: '/', maxAge: 60, httpOnly: true, secure: true, sameSite: 'none', partitioned })
  return { ok: true }
})
