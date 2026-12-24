<script setup lang="ts">
// The code goes with the parcel. The client types it on arrival, and that completes the job.
const props = defineProps<{ busy?: boolean }>()
const emit = defineEmits<{ dispatch: [code: string] }>()
const code = ref('')
const problem = ref('')
function submit() {
  const clean = handoverCode(code.value)
  problem.value = clean.length < 4 || clean.length > 12 ? 'Use 4 to 12 letters or digits, or press Make a code.' : ''
  if (!problem.value && !props.busy) emit('dispatch', clean)
}
function make() { code.value = makeHandoverCode(); problem.value = '' }
</script>
<template>
  <form class="space-y-2" novalidate @submit.prevent="submit">
    <label class="label" for="handover-dispatch">Handover code</label>
    <p class="text-sm text-muted">Write this code on the parcel or give it to the rider. The client types it when the parcel arrives, and that completes the job.</p>
    <div class="flex flex-wrap gap-2">
      <input id="handover-dispatch" v-model="code" class="field min-w-0 flex-1 font-bold uppercase tracking-[.18em]" maxlength="16" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="K7M-4Q9" :aria-invalid="!!problem" aria-describedby="handover-problem">
      <button type="button" class="btn btn-secondary" :disabled="busy" @click="make">Make a code</button>
    </div>
    <p id="handover-problem" role="alert" class="text-sm text-danger">{{ problem }}</p>
    <button class="btn btn-primary" :disabled="busy">Mark dispatched</button>
  </form>
</template>
