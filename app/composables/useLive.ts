type Contact = { name: string; avatar_url: string; online: boolean; last_seen_at: string | null; unread: number | null }

const POLL_MS = 8_000

/** What the poll knows: unread notifications, the jobs and quotes that just changed, and who is online. */
export function useLive() {
  return {
    unread: useState('unread', () => 0),
    /** The latest poll that brought news. Screens watch it and reload what it names. */
    changed: useState<{ managed_job_id: number | null; quote_request_id: number | null; event: string }[]>('live-changed', () => []),
    contacts: useState<Record<string, Contact>>('live-contacts', () => ({})),
  }
}

/** Older versions of printy_api have no contacts endpoint. Names then come from the job, with no photo or online dot. */
export async function loadContacts() {
  const { contacts } = useLive()
  try { contacts.value = (await api('me/contacts/')).contacts || {} } catch { contacts.value = {} }
}

/**
 * Polls while the tab is visible. The same request tells printy_api this person is here,
 * so a hidden or closed tab stops counting as online by itself.
 */
export function startLive() {
  const { unread, changed } = useLive()
  let cursor: number | null = null
  let timer: ReturnType<typeof setInterval> | undefined
  async function poll() {
    if (document.hidden) return
    try {
      const news = await api('me/changes/', { query: { since: cursor ?? 0 } })
      unread.value = news.unread_count ?? 0
      // The first answer lists old news; it only sets where to continue from.
      if (cursor !== null && news.changed?.length) changed.value = news.changed
      cursor = news.cursor ?? 0
    } catch { /* the next poll tries again */ }
  }
  onMounted(() => {
    poll()
    timer = setInterval(poll, POLL_MS)
    document.addEventListener('visibilitychange', poll)
  })
  onBeforeUnmount(() => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', poll)
  })
  return { poll }
}

/** Reloads a job page when someone else moves the job on. */
export function useJobNews(jobId: number, reload: () => unknown) {
  watch(useLive().changed, (news) => { if (news.some(n => n.managed_job_id === jobId && n.event !== 'job_message_received')) reload() })
}

/** The same for a quote page: a new price, an answer or a message. */
export function useQuoteNews(quoteId: number, reload: () => unknown) {
  watch(useLive().changed, (news) => { if (news.some(n => n.quote_request_id === quoteId)) { reload(); loadContacts() } })
}
