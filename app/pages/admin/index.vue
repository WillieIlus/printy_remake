<script setup lang="ts">
const home = useResource(() => api('dashboard/admin/'))
const report = useResource(() => api('admin/reporting/'))
</script>
<template>
  <AppShell>
    <PageHeader kicker="Operations" title="Operations desk" />
    <DataState :loading="home.loading.value" :error="home.error.value" @retry="home.reload">
      <StatCards v-if="home.data.value" :stats="Object.entries(home.data.value.counts).map(([label, value]) => ({ label: words(label), value: value as number }))" />
    </DataState>
    <StatCards v-if="report.data.value" class="mt-5" :stats="[
      { label: 'Managers awaiting review', value: report.data.value.managers.pending },
      { label: 'Printers awaiting review', value: report.data.value.printers.pending },
      { label: 'Disputed jobs', value: report.data.value.jobs.disputed },
      { label: 'Client money held', value: money(report.data.value.custody.held_amounts.client_total) },
    ]" />
  </AppShell>
</template>
