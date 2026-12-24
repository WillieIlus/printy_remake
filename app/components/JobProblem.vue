<script setup lang="ts">
// What went wrong on a job, and what its manager can do about it.
const props = defineProps<{ jobId: number; role: 'buyer' | 'manager' | 'printer'; problem?: any; status?: string }>()
const emit = defineEmits<{ done: [] }>()
const note = ref('')
const { busy, run } = useAction()
const TITLES: Record<string, Record<string, string>> = {
  production: { manager: 'The printer reported an issue', printer: 'You reported an issue. Your manager is looking at it.' },
  print_again: { manager: 'You sent this back to be printed again', printer: 'Print this job again' },
  delivery: { manager: 'The delivery did not succeed', printer: 'The delivery did not succeed. The manager is arranging a new one.', buyer: 'Your parcel could not be handed over. Your manager is arranging a new delivery.' },
}
const title = computed(() => TITLES[props.problem?.kind]?.[props.role])
const manager = computed(() => props.role === 'manager')
// An older printy_api does not know problems. Then nothing here is offered.
const form = computed(() => {
  if (!manager.value || props.problem === undefined || props.problem?.kind === 'delivery') return null
  if (['finishing', 'ready'].includes(props.status || '')) return { action: 'print_again', open: 'The print is not good enough', ask: 'What has to be corrected?', button: 'Send back to print again', done: 'Sent back to the printer.' }
  if (props.status === 'delivered') return { action: 'delivery_failed', open: 'The delivery did not succeed', ask: 'What happened? The client sees this too.', button: 'Record failed delivery', done: 'Recorded. The client has been told.' }
  return null
})
async function act(action: string, message: string) {
  if (await run(() => api(`managed-jobs/${props.jobId}/problem/`, { method: 'POST', body: { action, note: note.value.trim() } }), message)) { note.value = ''; emit('done') }
}
</script>
<template>
  <div v-if="title || form" class="space-y-3">
    <div v-if="title" class="rounded-lg border border-line bg-canvas p-4" role="status">
      <p class="text-sm font-bold text-danger">{{ title }}</p>
      <p v-if="problem.note" class="mt-1 whitespace-pre-line text-sm text-ink">{{ problem.note }}</p>
      <p v-if="problem.at" class="mt-1 text-xs text-muted">{{ dateTime(problem.at) }}</p>
      <button v-if="manager && problem.kind === 'production'" type="button" class="btn btn-primary mt-3" :disabled="busy" @click="act('continue', 'The printer can go on.')">Solved, continue production</button>
      <button v-if="manager && problem.kind === 'delivery'" type="button" class="btn btn-primary mt-3" :disabled="busy" @click="act('deliver_again', 'New delivery recorded. The code stays the same.')">Send it out again</button>
    </div>
    <details v-if="form">
      <summary class="cursor-pointer text-sm text-muted">{{ form.open }}</summary>
      <form class="mt-3 space-y-2" @submit.prevent="act(form.action, form.done)">
        <textarea v-model="note" class="field" rows="2" maxlength="1000" :aria-label="form.ask" :placeholder="form.ask" required />
        <button class="btn btn-danger" :disabled="busy || !note.trim()">{{ form.button }}</button>
      </form>
    </details>
  </div>
</template>
