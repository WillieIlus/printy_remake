import type { UiRole } from '~/composables/useAuth'

export type ChatMessage = { id: number; body: string; mine: boolean; name: string; at: string; readAt: string | null }
export type Chat = {
  /** The same key printy_api uses in me/contacts/: "job:5:client" or "quote:7". */
  key: string
  id: number
  audience: string
  name: string
  topic: string
  to: string
  messages: ChatMessage[]
  unread: number
  canReply: boolean
  at: string
  /** Quotes only: the offer that replies are attached to. */
  responseId?: number
}

/** The other person, before me/contacts/ gives a name. */
const PEOPLE: Record<UiRole, Record<string, string>> = {
  buyer: { client: 'Your print manager' },
  printer: { printer: 'Print manager' },
  manager: { client: 'Client', printer: 'Printer' },
  admin: { client: 'Client and manager', printer: 'Printer and manager' },
}

const isUnread = (m: ChatMessage) => !m.mine && !m.readAt

/** One job holds one conversation per audience: the client's and the printer's never mix. */
export function jobChats(role: UiRole, id: number, bundle: any, names: Record<string, string | undefined> = {}, topic = '', at = ''): Chat[] {
  const all = (bundle?.stages || []).flatMap((stage: any) => stage.messages || [])
  return (bundle?.audiences || []).map((a: any) => {
    const messages: ChatMessage[] = all.filter((m: any) => m.audience === a.key)
      .map((m: any) => ({ id: m.id, body: m.body, mine: !!m.is_mine, name: m.sender_name || words(m.sender_role), at: m.created_at, readAt: m.read_at || null }))
      .sort((x: ChatMessage, y: ChatMessage) => x.at.localeCompare(y.at))
    return {
      key: `job:${id}:${a.key}`, id, audience: a.key, topic, messages,
      name: names[a.key] || PEOPLE[role][a.key] || a.label,
      to: `/${role}/jobs/${id}`,
      // Admins can read every conversation. They do not take part.
      unread: role === 'admin' ? 0 : messages.filter(isUnread).length,
      canReply: role !== 'admin' && !!a.can_reply,
      at: messages.at(-1)?.at || at,
    }
  })
}

/** Status notes ("Quote sent to your client") are stored with the messages. They are not part of the chat. */
export function quoteMessages(role: UiRole, conversation: any[] = []): ChatMessage[] {
  return conversation
    .filter(m => m.message_type === 'quote_conversation' || !/^(quote|system|email)_/.test(m.message_type || ''))
    .map(m => ({
      id: m.id, body: m.message, mine: (m.sender_role === 'client') === (role === 'buyer'),
      name: m.sender_name, at: m.created_at, readAt: m.read_at || null,
    }))
    .sort((a, b) => a.at.localeCompare(b.at))
}

export const quoteThread = (quote: any) => quote?.responses?.find((r: any) => r.id === quote.latest_response?.id)?.conversation || quote?.latest_response?.conversation || []

const canReplyToQuote = (quote: any) => ['sent', 'revised', 'modified', 'accepted'].includes(quote?.latest_response?.status)

export function quoteChat(role: UiRole, quote: any): Chat {
  return {
    key: `quote:${quote.id}`, id: quote.id, audience: '',
    name: (role === 'manager' ? quote.customer_name : quote.assigned_manager?.display_name) || PEOPLE[role].client!,
    topic: `Quote ${quote.code || quote.reference || quote.request_reference}`,
    to: `/${role}/quotes/${quote.id}`,
    messages: quoteMessages(role, quoteThread(quote)),
    unread: 0,
    canReply: canReplyToQuote(quote),
    at: quote.updated_at || quote.created_at || '',
    responseId: quote.latest_response?.id,
  }
}

const quotePath = (role: UiRole) => (role === 'manager' ? 'dashboard/partner/quotes/' : 'dashboard/client/quotes/')
export const loadQuoteChat = async (role: UiRole, id: number) => quoteChat(role, (await api(`${quotePath(role)}${id}/`)).quote)

export async function sendChat(role: UiRole, chat: Chat, body: string) {
  if (chat.key.startsWith('job:')) return api(`managed-jobs/${chat.id}/messages/`, { method: 'POST', body: { body, audience: chat.audience } })
  return role === 'manager'
    ? api(`shop/responses/${chat.responseId}/reply/`, { method: 'POST', body: { message: body } })
    : api(`client/responses/${chat.responseId}/reply/`, { method: 'POST', body: { message_type: 'client_question', message: body } })
}

/** Tells printy_api what has been seen, so the sender's ticks turn blue and the badges clear. */
export async function markChatRead(chat: Chat) {
  const seen = chat.messages.filter(isUnread)
  if (!seen.length) return
  chat.unread = 0
  const now = new Date().toISOString()
  try {
    if (chat.key.startsWith('job:')) for (const m of seen) { await api(`managed-jobs/${chat.id}/messages/${m.id}/read/`, { method: 'POST', body: {} }); m.readAt = now }
    else { await api(`quote-requests/${chat.id}/messages/read/`, { method: 'POST', body: {} }); seen.forEach((m) => { m.readAt = now }) }
  } catch { /* they stay unread on the server and are tried again next time */ }
}

const JOBS: Record<UiRole, string> = { buyer: 'dashboard/client/jobs/', manager: 'dashboard/partner/jobs/', printer: 'shop/assignments/', admin: 'admin/jobs/' }
/** Every job is one request for its messages, so only the newest ones are loaded. */
export const CHAT_LIMIT = 20

export async function loadChats(role: UiRole): Promise<Chat[]> {
  const [jobs, quotes] = await Promise.all([
    api(JOBS[role]).then(asList),
    ['buyer', 'manager'].includes(role) ? api(quotePath(role)).then(asList) : [],
    loadContacts(),
  ])
  // A printer can hold several assignments for one job.
  const newest = [...new Map(jobs.map(j => [j.managed_job ?? j.id, j])).values()]
    .sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')) || b.id - a.id).slice(0, CHAT_LIMIT)
  const perJob = await Promise.all(newest.map(async (j) => {
    const id = j.managed_job ?? j.id
    const product = productName(j.product_label || j.canonical?.spec_summary?.product_type)
    const topic = [j.code || j.quote_request_reference || j.reference, product].filter(Boolean).join(' · ')
    // A job without a shop has no printer to write to yet.
    const names = { client: role === 'buyer' ? j.manager_name : j.client_name, printer: role === 'printer' ? '' : j.assigned_shop_name || j.shop_name }
    try {
      return jobChats(role, id, await api(`managed-jobs/${id}/messages/`), names, topic, j.updated_at)
        .filter(c => c.messages.length || c.audience !== 'printer' || role === 'printer' || names.printer)
    } catch { return [] }
  }))
  // Once a request is paid the conversation goes on in the job.
  const open = quotes.filter(q => q.latest_response && !q.managed_job && canReplyToQuote(q)).map(q => quoteChat(role, q))
  return [...perJob.flat(), ...open]
}
