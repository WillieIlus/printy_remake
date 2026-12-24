<script setup lang="ts">
// The chat on a quote page. It uses the quote the page loaded, and the page reloads it on news.
const props = defineProps<{ quote: any; role: 'buyer' | 'manager' }>()
const emit = defineEmits<{ sent: [] }>()
const chat = computed(() => quoteChat(props.role, props.quote))
const { busy, run } = useAction()
onMounted(loadContacts)
watch(chat, c => markChatRead(c), { immediate: true })
async function send(body: string, done: () => void) {
  if (await run(() => sendChat(props.role, chat.value, body))) { done(); emit('sent') }
}
</script>
<template>
  <section class="chat-shell chat-shell-job">
    <h2 class="sr-only">Messages about this quote</h2>
    <ChatThread :chat="{ ...chat, topic: '' }" :busy="busy" @send="send" />
  </section>
</template>
