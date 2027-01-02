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
 * Subscribers receive a "something changed" tick carrying the event type; they
 * re-pull their own data (single-flight, no skeleton flash). This composable
 * never parses the event payload — any event means "your lists may be stale".
 */

type Connection = 'connecting' | 'live' | 'polling' | 'off'

type TickListener = (type: string) => void

const subscribers = new Set<TickListener>()
let streamAbort: AbortController | null = null
let reconnectTimer: ReturnType<typeof setTimeout> | null = null
let reconnectDelay = 3_000
let streamStopped = false
let pollTimer: ReturnType<typeof setInterval> | null = null
let inFlight = false
let lastTickAt = 0
let started = false
/** Events coalesced during the gap / an in-flight refresh — never dropped. */
let queued = false
let trailingTimer: ReturnType<typeof setTimeout> | null = null

const POLL_MS = 15_000
const MIN_TICK_GAP_MS = 2_500

/** Shared reactive connection state (one stream for the whole app). */
export const liveConnection = ref<Connection>('off')

function runSubscribers(type: string) {
  inFlight = true
  try {
    for (const notify of subscribers) notify(type)
  } finally {
    inFlight = false
  }
}

function tick(type: string) {
  // Collapse event bursts into one refresh and never run two at once —
  // but queue a trailing run instead of dropping the events.
  const now = Date.now()
  if (inFlight || now - lastTickAt < MIN_TICK_GAP_MS) {
    queued = true
    if (trailingTimer) return
    trailingTimer = setTimeout(() => {
      trailingTimer = null
      if (!queued) return
      queued = false
      if (inFlight) {
        // Still draining the previous refresh — try again shortly.
        trailingTimer = setTimeout(() => {
          trailingTimer = null
          if (!queued || inFlight) return
          queued = false
          lastTickAt = Date.now()
          runSubscribers('changed')
        }, 500)
        return
      }
      lastTickAt = Date.now()
      runSubscribers('changed')
    }, MIN_TICK_GAP_MS)
    return
  }
  queued = false
  lastTickAt = now
  runSubscribers(type)
}

function resolveStreamUrl(): string | null {
  if (!import.meta.client) return null
  const config = useRuntimeConfig()
  const base = (config.public.apiBase as string) || '/api'
  return `${base.replace(/\/+$/, '')}/me/events/`
}

function startPolling() {
  if (pollTimer || !import.meta.client) return
  pollTimer = setInterval(() => tick('changed'), POLL_MS)
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

function stopStream() {
  streamStopped = true
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }
  streamAbort?.abort()
  streamAbort = null
}

/**
 * Read the API's SSE stream with `fetch` rather than `EventSource`.
 *
 * `EventSource` always sends `Accept: text/event-stream`, which DRF's JSON
 * renderer set rejects with 406 Not Acceptable on `/me/events/`. A fetch reader
 * sends `Accept: application/json` (DRF negotiates cleanly) and parses the
 * identical frame format: `:ok` / `: heartbeat` comments, `event: <type>`,
 * `data: {json}`. Reconnects with backoff, while polling covers the gap.
 */
async function startStream() {
  const url = resolveStreamUrl()
  if (!url) return
  streamStopped = false

  const connect = async () => {
    if (streamStopped) return
    const controller = new AbortController()
    streamAbort = controller
    try {
      const res = await fetch(url, {
        method: 'GET',
        credentials: 'include',
        headers: {
          Accept: 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        signal: controller.signal,
      })
      if (!res.ok || !res.body) throw new Error(`SSE unavailable (${res.status})`)
      liveConnection.value = 'live'
      reconnectDelay = 3_000
      tick('changed')

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      while (!streamStopped) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        let sep = buffer.search(/\r?\n\r?\n/)
        while (sep !== -1) {
          const frame = buffer.slice(0, sep)
          buffer = buffer.slice(sep).replace(/^\r?\n\r?\n/, '')
          let event = ''
          for (const line of frame.split(/\r?\n/)) {
            if (line.startsWith('event:')) event = line.slice(6).trim()
          }
          // Comment-only frames (:ok, : heartbeat) carry no event name.
          if (event) tick(event)
          sep = buffer.search(/\r?\n\r?\n/)
        }
      }
    } catch {
      // Stream aborted or dropped — fall through to reconnect.
    } finally {
      if (streamAbort === controller) streamAbort = null
    }
    if (streamStopped) return
    liveConnection.value = 'polling'
    startPolling()
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null
      void connect()
    }, reconnectDelay)
    reconnectDelay = Math.min(reconnectDelay * 2, 30_000)
  }

  void connect()
}

function onVisible() {
  if (document.visibilityState === 'visible') tick('changed')
}

function onManualRefresh() {
  tick('changed')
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
    stopStream()
    document.removeEventListener('visibilitychange', onVisible)
    window.removeEventListener('printy:refresh', onManualRefresh as EventListener)
    liveConnection.value = 'off'
  })

  return { connection: liveConnection }
}

/** Register a refresh callback (receives the event type); returns its unsubscribe. */
export function onLiveChange(notify: TickListener): () => void {
  subscribers.add(notify)
  return () => subscribers.delete(notify)
}
