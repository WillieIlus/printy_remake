<script setup lang="ts">
const props = defineProps<{ role?: 'buyer' | 'manager' }>()
const role = props.role || 'buyer'
const jobs = useResource(() => api(role === 'buyer' ? 'dashboard/client/jobs/' : 'dashboard/partner/jobs/'))
const inbox = useResource(() => (role === 'buyer' ? api('client/messages/') : Promise.resolve([])))
const list = computed(() => asList(jobs.data.value))
const selected = ref<number | null>(null)
watch(list, l => { selected.value ??= l[0]?.id ?? null })
</script>
<template>
  <div>
    <PageHeader title="Messages" subtitle="Conversations are attached to the job they are about." />
    <DataState :loading="jobs.loading.value" :error="jobs.error.value" @retry="jobs.reload">
      <template v-if="list.length">
        <label class="label" for="msg-job">Job</label>
        <select id="msg-job" v-model="selected" class="field mb-4 max-w-md"><option v-for="j in list" :key="j.id" :value="j.id">{{ j.code || j.job_code || j.reference }}</option></select>
        <JobMessages v-if="selected" :key="selected" :job-id="selected" />
      </template>
      <p v-else class="app-surface p-6 text-center text-sm text-muted">Job messaging opens once a quote has been paid.</p>
    </DataState>
    <section v-if="asList(inbox.data.value).length" class="app-surface mt-5 overflow-hidden">
      <h2 class="px-5 pt-5 font-bold text-ink">Quote messages</h2>
      <RecordList :rows="asList(inbox.data.value).map(m => ({ id: m.id, to: m.quote_request_id ? `/buyer/quotes/${m.quote_request_id}` : undefined, title: m.subject || m.shop_name, meta: `${m.snippet} · ${dateTime(m.created_at)}` }))" />
    </section>
  </div>
</template>
