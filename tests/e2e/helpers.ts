import type { Page } from '@playwright/test'

export const USERS: Record<string, any> = {
  buyer: { id: 1, name: 'Amina Otieno', role: 'client', roles: ['client'] },
  manager: { id: 2, name: 'Faith Wanjiru', role: 'partner', roles: ['partner'] },
  printer: { id: 3, name: 'Joseph Mwangi', role: 'production', roles: ['production'] },
  admin: { id: 4, name: 'Printy Admin', role: 'super_admin', roles: ['super_admin'] },
}

/** Signs in with a faked API. Returns the bodies the page posted, by path. */
export async function signIn(page: Page, role: string, replies: Record<string, unknown>) {
  const posted: Record<string, any> = {}
  await page.route(url => url.pathname.startsWith('/api/'), (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname.replace('/api/', '')
    if (request.method() === 'POST') posted[path] = request.postDataJSON()
    const body = path === 'auth/me/' ? USERS[role] : replies[path] ?? (path === 'manager-money/summary/' ? { totals: {} } : {})
    return route.fulfill({
      json: body,
      headers: { 'access-control-allow-origin': request.headers().origin || '*', 'access-control-allow-credentials': 'true' },
    })
  })
  return posted
}
