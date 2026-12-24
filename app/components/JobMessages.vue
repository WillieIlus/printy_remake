<script setup lang="ts">
import type { UiRole } from '~/composables/useAuth'
import type { Chat } from '~/composables/useChats'

// The chat on a job page. A manager sees two: one with the client, one with the printer.
const props = defineProps<{ jobId: number; role: UiRole; names?: Record<string, string | undefined> }>()
const { changed, contacts } = useLive()
const bundle = useResource(() => api(`managed-jobs/${props.jobId}/messages/`))
const chats = ref<Chat[]>([])
watch(() => [bundle.data.value, props.names], () => { chats.value = jobChats(props.role, props.jobId, bundle.data.value, props.names) })
const audience = ref('')
const chat = computed(() => chats.value.find(c => c.audience === audience.value) || chats.value[0])
const { busy, run } = useAction()
onMounted(loadContacts)
watch(changed, news => { if (news.some(n => n.managed_job_id === props.jobId)) { bundle.reload(); loadContacts() } })
watch(chat, c => { if (c && props.role !== 'admin') markChatRead(c) })
async function send(body: string, done: () => void) {
  const result = await run(() => sendChat(props.role, chat.value!, body))
  if (result) { bundle.data.value = result; done() }
}
</script>
<template>
  <section class="chat-shell chat-shell-job">
    <h2 class="sr-only">Messages</h2>
    <DataState :loading="bundle.loading.value" :error="bundle.error.value" @retry="bundle.reload">
      <div v-if="chats.length > 1" class="chat-top">
        <div class="chat-tabs" role="group" aria-label="Who to message">
          <button v-for="c in chats" :key="c.key" type="button" :aria-pressed="c.key === chat?.key" @click="audience = c.audience">{{ contacts[c.key]?.name || c.name }}<span v-if="c.unread" class="chat-badge">{{ c.unread > 99 ? '99+' : c.unread }}</span></button>
        </div>
      </div>
      <ChatThread v-if="chat" :chat="chat" :busy="busy" @send="send" />
    </DataState>
  </section>
</template>
