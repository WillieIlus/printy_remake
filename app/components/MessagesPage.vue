<script setup lang="ts">
import type { UiRole } from '~/composables/useAuth'
import type { Chat } from '~/composables/useChats'

const props = defineProps<{ role: UiRole }>()
const auth = useAuth()
const route = useRoute()
const router = useRouter()
const { changed, contacts } = useLive()
const chats = ref<Chat[]>([])
const loaded = useResource(async () => { chats.value = await loadChats(props.role); return true })
const { busy, run } = useAction()

const nameOf = (c: Chat) => contacts.value[c.key]?.name || c.name
// The messages of a quote load when it is opened; until then printy_api gives the count.
const unreadOf = (c: Chat) => (c.key.startsWith('quote:') ? contacts.value[c.key]?.unread || 0 : c.unread)
const mentionsOf = (c: Chat) => c.messages.filter(m => !m.mine && !m.readAt && mentions(m.body, auth.user.value?.name)).length

// Chats somebody has written in come first. Untouched ones wait below them.
const started = (c: Chat) => +(c.key.startsWith('quote:') || c.messages.length > 0)
const newest = (a: Chat, b: Chat) => started(b) - started(a) || b.at.localeCompare(a.at)

type Tab = 'all' | 'unread' | 'mentions'
const TABS: [Tab, string][] = [['all', 'All'], ['unread', 'Unread'], ['mentions', 'Mentions']]
const tab = ref<Tab>('all')
const search = ref('')
const totals = computed(() => ({ all: 0, unread: chats.value.filter(unreadOf).length, mentions: chats.value.reduce((n, c) => n + mentionsOf(c), 0) }))
const shown = computed(() => chats.value
  // The open chat stays in the list while its last unread message is being read.
  .filter(c => tab.value === 'all' || c.key === openKey.value || (tab.value === 'unread' ? unreadOf(c) : c.messages.some(m => !m.mine && mentions(m.body, auth.user.value?.name))))
  .filter(c => `${nameOf(c)} ${c.topic}`.toLowerCase().includes(search.value.trim().toLowerCase()))
  .sort(newest))

// On a phone the list and the chat are two screens. On a wide screen the newest chat is open from the start.
const wide = ref(false)
const picked = computed(() => String(route.query.chat || ''))
const openKey = computed(() => picked.value || (wide.value ? [...chats.value].sort(newest)[0]?.key || '' : ''))
const open = computed(() => chats.value.find(c => c.key === openKey.value))
onMounted(() => {
  const query = window.matchMedia('(min-width: 768px)')
  const set = () => { wide.value = query.matches }
  set()
  query.addEventListener('change', set)
  onBeforeUnmount(() => query.removeEventListener('change', set))
})
const pick = (key?: string) => router[picked.value && key ? 'replace' : 'push']({ query: { ...route.query, chat: key } })

function put(next: Chat) {
  const i = chats.value.findIndex(c => c.key === next.key)
  if (i >= 0) chats.value[i] = { ...next, name: chats.value[i]!.name, topic: chats.value[i]!.topic }
}
/** Reloads one job (both of its chats) or one quote. */
async function refresh(kind: 'job' | 'quote', id: number, bundle?: any) {
  if (kind === 'quote') return put(await loadQuoteChat(props.role, id))
  jobChats(props.role, id, bundle || await api(`managed-jobs/${id}/messages/`)).forEach(put)
}
/** Fetches the open chat, so it is up to date without waiting for the next poll, and marks it read. */
async function opened(fetch = true) {
  const c = open.value
  if (!c) return
  if (fetch) await refresh(c.key.startsWith('job:') ? 'job' : 'quote', c.id).catch(() => {})
  const now = chats.value.find(x => x.key === c.key)
  if (now && props.role !== 'admin') {
    await markChatRead(now)
    if (contacts.value[now.key]?.unread) contacts.value[now.key]!.unread = 0
  }
}
watch(() => open.value?.key, () => opened())
watch(changed, async (news) => {
  const jobs = new Set(news.map(n => n.managed_job_id).filter(id => chats.value.some(c => c.key.startsWith(`job:${id}:`))) as number[])
  const quotes = new Set(news.map(n => n.quote_request_id).filter(id => chats.value.some(c => c.key === `quote:${id}`)) as number[])
  // A job or quote that is not in the list yet has just started.
  if (news.some(n => n.managed_job_id && !jobs.has(n.managed_job_id))) await loaded.reload()
  else await Promise.all([...[...jobs].map(id => refresh('job', id)), ...[...quotes].map(id => refresh('quote', id)), loadContacts()]).catch(() => {})
  opened(false)
})
// Online dots go stale without news, so they are asked for again.
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => { timer = setInterval(() => { if (!document.hidden) loadContacts() }, 30_000) })
onBeforeUnmount(() => clearInterval(timer))

async function send(body: string, done: () => void) {
  const c = open.value!
  const result = await run(() => sendChat(props.role, c, body))
  if (!result) return
  done()
  await refresh(c.key.startsWith('job:') ? 'job' : 'quote', c.id, c.key.startsWith('job:') ? result : undefined).catch(() => {})
}
const EMPTY: Record<UiRole, string> = {
  buyer: 'No chats yet. You can write to your print manager once they send you a quote.',
  manager: 'No chats yet. A chat opens when you send a client a quote, or when a job starts.',
  printer: 'No chats yet. You can write to the print manager once a job is assigned to your shop.',
  admin: 'No job conversations yet.',
}
</script>
<template>
  <div>
    <PageHeader title="Messages" :subtitle="role === 'admin' ? 'Read-only. Every conversation belongs to a job.' : role === 'printer' ? 'You write to the print manager. The manager writes to the client.' : 'Every conversation belongs to a job or a quote.'" />
    <section class="chat-shell">
      <DataState :loading="loaded.loading.value" :error="loaded.error.value" :empty="!chats.length" :empty-text="EMPTY[role]" @retry="loaded.reload">
        <div :class="['chat-top', { 'max-md:hidden': picked }]">
          <div class="chat-tabs" role="group" aria-label="Filter chats">
            <button v-for="[key, label] in TABS" :key="key" type="button" :aria-pressed="tab === key" @click="tab = key">{{ label }}<span v-if="totals[key]" class="chat-badge">{{ totals[key] > 99 ? '99+' : totals[key] }}</span></button>
          </div>
          <input v-model="search" type="search" class="chat-search" aria-label="Search chats" placeholder="Search">
        </div>
        <div class="chat-panes">
          <ul :class="['chat-list', { 'max-md:hidden': picked }]" aria-label="Chats">
            <li v-for="c in shown" :key="c.key">
              <button type="button" :class="['chat-item', { open: c.key === openKey }]" :aria-current="c.key === openKey || undefined" @click="pick(c.key)">
                <ChatAvatar :name="nameOf(c)" :src="contacts[c.key]?.avatar_url" :online="contacts[c.key]?.online" :size="46" />
                <span class="min-w-0 flex-1"><b class="block truncate">{{ nameOf(c) }}</b><span class="block truncate text-xs text-[#5f6575]">{{ c.topic }}</span></span>
                <span v-if="mentionsOf(c)" class="chat-badge mention" :aria-label="`${mentionsOf(c)} unread mentions`">@ {{ mentionsOf(c) }}</span>
                <span v-else-if="unreadOf(c)" class="chat-badge" :aria-label="`${unreadOf(c)} unread`">{{ unreadOf(c) > 99 ? '99+' : unreadOf(c) }}</span>
              </button>
            </li>
            <li v-if="!shown.length" class="px-5 py-8 text-center text-sm text-[#5f6575]">{{ search ? 'No chat matches your search.' : tab === 'unread' ? 'You have read everything.' : 'Nobody has mentioned you.' }}</li>
          </ul>
          <ChatThread v-if="open" :class="{ 'max-md:hidden': !picked }" :chat="open" :busy="busy" link back @send="send" @back="pick()" />
        </div>
      </DataState>
    </section>
  </div>
</template>
