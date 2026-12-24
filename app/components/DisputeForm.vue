<script setup lang="ts">
// The server decides whether this job can be disputed; its message is shown if not.
const props = defineProps<{ jobId: number; disputed?: boolean }>()
const emit = defineEmits<{ opened: [] }>()
const reason = ref('')
const { busy, run } = useAction()
async function open() {
  if (!window.confirm('Open a dispute? The job stops and payouts on this job are held until Printy has looked at it.')) return
  if (await run(() => api(`managed-jobs/${props.jobId}/dispute/`, { method: 'POST', body: { reason: reason.value } }), 'Dispute opened. Printy will review it.')) { reason.value = ''; emit('opened') }
}
</script>
<template>
  <section class="app-surface p-5">
    <div v-if="disputed" role="status">
      <h2 class="font-bold text-ink">Dispute open</h2>
      <p class="mt-1 text-sm text-muted">Printy is reviewing it. Payouts on this job are on hold until it is resolved.</p>
    </div>
    <details v-else>
      <summary class="cursor-pointer text-sm text-muted">Report a problem or ask to cancel</summary>
      <form class="mt-3 space-y-2" @submit.prevent="open">
        <textarea v-model="reason" class="field" rows="3" maxlength="1000" aria-label="What went wrong" placeholder="What went wrong, or why should it be cancelled?" required />
        <button class="btn btn-danger" :disabled="busy">Open dispute</button>
      </form>
    </details>
  </section>
</template>
