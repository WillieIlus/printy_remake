import type { H3Event } from 'h3'

/**
 * Forwards a request to the Django backend (printy_api) on the same origin the
 * browser already uses, so its HttpOnly auth cookies stay first-party.
 */
export function forwardToBackend(event: H3Event) {
  const { apiBase, partitionedCookies } = useRuntimeConfig(event)
  return proxyRequest(event, `${String(apiBase).replace(/\/$/, '')}${event.path}`, {
    fetchOptions: { redirect: 'manual' },
    onResponse(ev) {
      // Only needed when the app is embedded in a cross-site iframe.
      // A browser that granted storage access keeps ordinary cookies instead.
      if (String(partitionedCookies) !== 'true' || getHeader(ev, 'x-storage-access')) return
      const cookies = ev.node.res.getHeader('set-cookie')
      if (!cookies) return
      const list = Array.isArray(cookies) ? cookies : [String(cookies)]
      ev.node.res.setHeader('set-cookie', list.map(c => /;\s*partitioned/i.test(c) ? c : `${c}; Partitioned`))
    },
  })
}
