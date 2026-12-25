<script setup lang="ts">
// The manager looks at the finished work. It can only be sent after an approval.
const props = defineProps<{ jobId: number; sentBack?: string }>()
const emit = defineEmits<{ done: [] }>()
const failed = ref(false)
const note = ref('')
const { busy, run } = useAction()
async function decide(path: string, body: Record<string, string>, message: string) {
  if (await run(() => api(`managed-jobs/${props.jobId}/${path}/`, { method: 'POST', body }), message)) emit('done')
}
const approve = () => decide('actions/next', { code: 'pass_qc' }, 'Approved. The job is ready to send.')
const sendBack = () => decide('problem', { action: 'print_again', note: note.value.trim() }, 'Sent back to the printer.')
</script>
<template>
  <div class="space-y-3">
    <div v-if="sentBack" class="rounded-lg border border-line bg-canvas p-4">
      <p class="text-sm font-bold text-ink">Printed again after your note</p>
      <p class="mt-1 whitespace-pre-line text-sm text-ink">{{ sentBack }}</p>
    </div>
    <p class="text-sm text-ink">The printer has finished. Check the quantity and the print against the artwork and the order. Nothing can be sent before you approve it.</p>
    <div class="flex flex-wrap gap-2">
      <button type="button" class="btn btn-primary" :disabled="busy" @click="approve">Approve the quality check</button>
      <button v-if="!failed" type="button" class="btn btn-secondary" :disabled="busy" @click="failed = true">Not good enough</button>
    </div>
    <form v-if="failed" class="space-y-2" @submit.prevent="sendBack">
      <label class="label" for="qc-note">What has to be corrected?</label>
      <textarea id="qc-note" v-model="note" class="field" rows="2" maxlength="1000" required />
      <div class="flex flex-wrap gap-2">
        <button class="btn btn-danger" :disabled="busy || !note.trim()">Send back to print again</button>
        <button type="button" class="btn btn-quiet" :disabled="busy" @click="failed = false">Cancel</button>
      </div>
    </form>
  </div>
</template>
