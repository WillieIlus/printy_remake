<script setup lang="ts">
const route = useRoute()
const phone = ref('')
const result = ref<any>(null)
const error = ref('')
const { busy } = useAction()
async function look() {
  error.value = ''
  try {
    result.value = await api(`track/${encodeURIComponent(String(route.params.code))}/`, { query: phone.value ? { phone: phone.value } : {} })
  } catch (e: any) {
    result.value = null
    if (phone.value || e?.response?.status !== 404) error.value = errorMessage(e)
  }
}
onMounted(look)
const stages = computed<any[]>(() => {
  const list = result.value?.ticket?.stages || result.value?.timeline?.stages || result.value?.stages || []
  return list.map((s: any) => ({ key: s.key || s.stage, label: s.label, state: s.state || (s.is_current ? 'current' : s.completed_at || s.is_done ? 'done' : 'upcoming') }))
})
</script>
<template>
  <PublicShell>
    <div class="mx-auto max-w-[760px]">
      <PageHeader :title="`Order ${route.params.code}`" />
      <section v-if="result" class="app-surface space-y-5 p-6">
        <StageList v-if="stages.length" :stages="stages" />
        <p v-if="result.current_stage_label || result.stage_label || result.timing?.stage_label" class="text-sm text-ink">Current stage: <b>{{ result.current_stage_label || result.stage_label || result.timing?.stage_label }}</b></p>
        <p v-if="result.due_date || result.timing?.due_date" class="text-sm text-muted">Expected by {{ dateTime(result.due_date || result.timing?.due_date) }}</p>
      </section>
      <form v-else class="app-surface space-y-4 p-6" @submit.prevent="look">
        <p class="text-sm text-muted">Enter the phone number on this order to see its progress.</p>
        <div><label class="label" for="phone">Phone number</label><input id="phone" v-model="phone" class="field" inputmode="tel" required></div>
        <p v-if="error" class="text-sm text-danger" role="alert">{{ error }}</p>
        <button class="btn btn-primary" :disabled="busy">Track order</button>
      </form>
    </div>
  </PublicShell>
</template>
