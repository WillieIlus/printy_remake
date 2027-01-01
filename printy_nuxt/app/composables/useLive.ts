import { onBeforeUnmount, onMounted, ref } from 'vue'

/**
 * Live updates for the authenticated app (the old UI's speed pattern).
 *
 * - Primary: the API's SSE stream `GET /api/me/events/` (Redis pub/sub on the
 *   server — events arrive the moment they happen).
 * - Fallback: an 15s silent poll that also covers SSE reconnect windows,
 *   exactly like the old client's socket + poll pair.
 * - Either way, tab-focus triggers an immediate silent refresh.
 *
 * Subscribers receive a "something changed" tick; they re-pull their own data
 * (single-flight, no skeleton flash). This composable never parses the event
 * payload — any event means "your lists may be stale".
 */

type Connection = 'connecting' | 'live' | 'polling' | 'off'

const subscribers = new Set<() => void>()
let source: EventSource | null = null
let pollTimer: ReturnType<typeof setInterval> | null = null
let inFlight = false
let lastTickAt = 0
let started = false

const POLL_MS = 15_000
const MIN_TICK_GAP_MS = 2_500

/** Shared reactive connection state (one stream for the whole app). */
export const liveConnection = ref<Connection>('off')

function tick() {
  // Collapse event bursts into one refresh and never run two at once.
  const now = Date.now()
  if (inFlight || now - lastTickAt < MIN_TICK_GAP_MS) return
  lastTickAt = now
  inFlight = true
  try {
    for (const notify of subscribers) notify()
  } finally {
    inFlight = false
  }
}

function resolveStreamUrl(): string | null {
  if (!import.meta.client) return null
  const config = useRuntimeConfig()
  const base = (config.public.apiBase as string) || '/api'
  return `${base.replace(/\/+$/, '')}/me/events/`
}

function startPolling() {
  if (pollTimer || !import.meta.client) return
  pollTimer = setInterval(tick, POLL_MS)
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

function startStream() {
  const url = resolveStreamUrl()
  if (!url) return
  try {
    source = new EventSource(url, { withCredentials: true })
  } catch {
    liveConnection.value = 'polling'
    startPolling()
    return
  }
  source.onopen = () => {
    liveConnection.value = 'live'
    tick()
  }
  // Any named event or default message means: refresh what you show.
  source.onmessage = tick
  for (const name of ['job', 'quote', 'payment', 'artwork', 'message', 'notification']) {
    source.addEventListener(name, tick as EventListener)
  }
  source.onerror = () => {
    // EventSource retries on its own; until it reopens, the poll covers us.
    liveConnection.value = 'polling'
    startPolling()
  }
}

function onVisible() {
  if (document.visibilityState === 'visible') tick()
}

function onManualRefresh() {
  tick()
}

/**
 * Start the shared live connection. Safe to call from the app layout's setup;
 * it stops itself on unmount and never runs for signed-out visitors.
 */
export function useLive() {
  const auth = useAuthStore()

  onMounted(() => {
    if (started || !auth.isAuthenticated) return
    started = true
    liveConnection.value = 'connecting'
    startStream()
    startPolling()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('printy:refresh', onManualRefresh as EventListener)
  })

  onBeforeUnmount(() => {
    if (!started) return
    started = false
    stopPolling()
    source?.close()
    source = null
    document.removeEventListener('visibilitychange', onVisible)
    window.removeEventListener('printy:refresh', onManualRefresh as EventListener)
    liveConnection.value = 'off'
  })

  return { connection: liveConnection }
}

/** Register a refresh callback; returns its unsubscribe. */
export function onLiveChange(notify: () => void): () => void {
  subscribers.add(notify)
  return () => subscribers.delete(notify)
}
