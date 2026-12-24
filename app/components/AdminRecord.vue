<script setup lang="ts">
// Read-only view of an admin record: shows the plain fields the server returns.
const props = defineProps<{ path: string; back: string }>()
const { data, error, loading, reload } = useResource<any>(() => api(props.path))
const HIDDEN = /snapshot|metadata|message|description|^id$|_id$|^title$/
const fields = computed(() => Object.entries(data.value || {})
  .filter(([k, v]) => !HIDDEN.test(k) && v !== null && v !== '' && typeof v !== 'object')
  .map(([k, v]) => [words(k), typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v) ? dateTime(v) : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : v]))
</script>
<template>
  <DataState :loading="loading" :error="error" @retry="reload">
    <PageHeader :back="back" :title="data?.reference || data?.name || 'Record'"><StatusBadge :status="data?.status" :label="data?.status_label" /></PageHeader>
    <dl class="app-surface grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
      <div v-for="[label, value] in fields" :key="String(label)"><dt class="mini-label">{{ label }}</dt><dd class="mt-1 break-words text-sm text-ink">{{ value }}</dd></div>
    </dl>
  </DataState>
</template>
