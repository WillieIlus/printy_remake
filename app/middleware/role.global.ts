import { routeDecision } from '~/services/mock/session'

// The active role comes from the signed-in demo session, never from the URL. A role route without a session goes to
// sign-in; a route that does not match the session goes to the session's own workspace. Nothing in the URL can change
// the session. The decision is made by services/mock/session.ts.
// Client-only: the server has no browser session, so it must not make role decisions.
export default defineNuxtRouteMiddleware((to) => {
  if (import.meta.server) return
  const store = usePrototypeStore()
  const target = routeDecision(store.actor, to.path.split('/')[1] || '')
  if (target) return navigateTo(target)
})
