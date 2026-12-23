<script setup lang="ts">
const props = defineProps<{ jobId: string | number }>()
const { data, error, loading, reload } = useResource(() => api(`managed-jobs/${props.jobId}/messages/`))
const body = ref('')
const audience = ref('')
const { busy, run } = useAction()
const audiences = computed<any[]>(() => (data.value?.audiences || []).filter((a: any) => a.can_reply))
watch(audiences, list => { if (!audience.value) audience.value = list[0]?.key || '' })
const messages = computed<any[]>(() => (data.value?.stages || [])
  .flatMap((s: any) => s.messages.map((m: any) => ({ ...m, stageLabel: s.label })))
  .sort((a: any, b: any) => String(a.created_at).localeCompare(String(b.created_at))))
async function send() {
  if (!body.value.trim()) return
  const result = await run(() => api(`managed-jobs/${props.jobId}/messages/`, { method: 'POST', body: { body: body.value.trim(), audience: audience.value } }))
  if (result) { data.value = result; body.value = '' }
}
</script>
<template>
  <section class="app-surface p-5">
    <h2 class="font-bold text-ink">Messages</h2>
    <DataState :loading="loading" :error="error" :empty="!messages.length" empty-text="No messages on this job yet." @retry="reload">
      <ul class="mt-4 max-h-[420px] space-y-3 overflow-auto">
        <li v-for="m in messages" :key="m.id" class="rounded-lg bg-canvas p-3">
          <p class="text-xs text-muted"><b class="text-ink">{{ m.sender_name || words(m.sender_role) }}</b> · {{ m.stageLabel }} · {{ dateTime(m.created_at) }}</p>
          <p class="mt-1 whitespace-pre-line text-sm text-copy">{{ m.body }}</p>
        </li>
      </ul>
    </DataState>
    <form v-if="audiences.length" class="mt-4 space-y-2" @submit.prevent="send">
      <select v-if="audiences.length > 1" v-model="audience" class="field" aria-label="Send to">
        <option v-for="a in audiences" :key="a.key" :value="a.key">To {{ a.label }}</option>
      </select>
      <textarea v-model="body" class="field" rows="2" aria-label="Message" placeholder="Write a message" />
      <button class="btn btn-secondary" :disabled="busy || !body.trim()">Send message</button>
    </form>
  </section>
</template>
