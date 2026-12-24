<script setup lang="ts">
import { ArrowLeft, ArrowUpRight, AtSign, CheckCheck, SendHorizontal } from 'lucide-vue-next'
import type { Chat, ChatMessage } from '~/composables/useChats'

// One conversation: who it is with, the messages, and the box to write in.
const props = defineProps<{ chat: Chat; busy?: boolean; link?: boolean; back?: boolean }>()
const emit = defineEmits<{ send: [body: string, done: () => void]; back: [] }>()
const { contacts } = useLive()
const person = computed(() => contacts.value[props.chat.key])
const name = computed(() => person.value?.name || props.chat.name)
// Without presence data from the API there is nothing true to say, so nothing is said.
const presence = computed(() => (!person.value ? '' : person.value.online ? 'Online' : person.value.last_seen_at ? `Last seen ${dayLabel(person.value.last_seen_at).toLowerCase()} at ${clock(person.value.last_seen_at)}` : 'Offline'))

const draft = ref('')
const box = ref<HTMLTextAreaElement>()
const scroller = ref<HTMLElement>()
const clock = (at: string) => new Date(at).toLocaleTimeString('en-KE', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase()
const days = computed(() => {
  const groups: { label: string; items: ChatMessage[] }[] = []
  for (const m of props.chat.messages) {
    const label = dayLabel(m.at)
    if (groups.at(-1)?.label !== label) groups.push({ label, items: [] })
    groups.at(-1)!.items.push(m)
  }
  return groups
})
watch(() => [props.chat.key, props.chat.messages.length], () => nextTick(() => { if (scroller.value) scroller.value.scrollTop = scroller.value.scrollHeight }), { immediate: true })
watch(() => props.chat.key, () => { draft.value = '' })

function send() {
  const body = draft.value.trim()
  if (body && !props.busy) emit('send', body, () => { draft.value = '' })
}
// Enter sends. Shift+Enter starts a new line. An unfinished IME word is left alone.
function onKey(event: KeyboardEvent) {
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return
  event.preventDefault()
  send()
}
function mention() {
  draft.value = `${draft.value}${draft.value && !/\s$/.test(draft.value) ? ' ' : ''}@${name.value.split(/\s+/)[0]} `
  box.value?.focus()
}
</script>
<template>
  <div class="chat-thread">
    <header class="chat-head">
      <button v-if="back" type="button" class="chat-tool md:hidden" aria-label="Back to all chats" @click="emit('back')"><ArrowLeft :size="19" /></button>
      <ChatAvatar :name="name" :src="person?.avatar_url" :online="person?.online" :size="46" />
      <div class="min-w-0 flex-1">
        <p class="truncate text-[16px] font-semibold text-[#14161c]">{{ name }}</p>
        <p class="truncate text-xs text-[#5f6575]"><span v-if="presence" :class="person?.online ? 'font-semibold text-[#17803d]' : ''">{{ presence }}</span><template v-if="presence && chat.topic"> · </template>{{ chat.topic }}</p>
      </div>
      <NuxtLink v-if="link" :to="chat.to" class="chat-tool" :aria-label="`Open ${chat.topic}`"><ArrowUpRight :size="19" /></NuxtLink>
    </header>
    <div ref="scroller" class="chat-log" role="log" aria-live="polite" :aria-label="`Messages with ${name}`" tabindex="0">
      <p v-if="!chat.messages.length" class="m-auto max-w-[30ch] text-center text-sm text-[#5f6575]">{{ chat.canReply ? `No messages yet. Write to ${name} below.` : 'No messages yet.' }}</p>
      <template v-for="day in days" :key="day.label">
        <p class="chat-day">{{ day.label }}</p>
        <div v-for="m in day.items" :key="m.id" :class="['chat-row', { mine: m.mine }]">
          <p class="chat-meta">
            <template v-if="m.mine"><time :datetime="m.at">{{ clock(m.at) }}</time><b>You</b><CheckCheck :size="15" :class="m.readAt ? 'text-[#1f86e0]' : 'text-[#8b91a0]'" :aria-label="m.readAt ? 'Read' : 'Sent'" role="img" /></template>
            <template v-else><b>{{ m.name }}</b><time :datetime="m.at">{{ clock(m.at) }}</time></template>
          </p>
          <p class="chat-bubble">{{ m.body }}</p>
        </div>
      </template>
    </div>
    <form v-if="chat.canReply" class="chat-compose" @submit.prevent="send">
      <button type="button" class="chat-tool" :aria-label="`Mention ${name}`" title="Mention" @click="mention"><AtSign :size="18" /></button>
      <textarea ref="box" v-model="draft" rows="1" maxlength="2000" :aria-label="`Message to ${name}`" placeholder="Type a message" @keydown="onKey" />
      <button class="chat-send" :disabled="busy || !draft.trim()" aria-label="Send message"><SendHorizontal :size="18" /></button>
    </form>
  </div>
</template>
