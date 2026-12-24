<script setup lang="ts">
const home = useResource(() => api('dashboard/admin/'))
const report = useResource(() => api('admin/reporting/'))
// Only counters with a list behind them are shown. The API also counts unsent calculator drafts and
// everyone's notifications, but has no admin list for either.
const PAGES: Record<string, string> = {
  users: '/admin/users', shops: '/admin/printers', quote_requests: '/admin/quotes/requests', quotes: '/admin/quotes',
  managed_jobs: '/admin/jobs', job_assignments: '/admin/jobs', job_files: '/admin/jobs', payments: '/admin/payments',
}
</script>
<template>
  <AppShell>
    <PageHeader kicker="Operations" title="Operations desk" />
    <DataState :loading="home.loading.value" :error="home.error.value" @retry="home.reload">
      <StatCards v-if="home.data.value" :stats="Object.entries(home.data.value.counts).filter(([key]) => PAGES[key]).map(([label, value]) => ({ label: words(label), value: value as number, to: PAGES[label] }))" />
    </DataState>
    <StatCards v-if="report.data.value" class="mt-5" :stats="[
      { label: 'Managers awaiting review', value: report.data.value.managers.pending, to: '/admin/managers' },
      { label: 'Printers awaiting review', value: report.data.value.printers.pending, to: '/admin/printers' },
      { label: 'Disputed jobs', value: report.data.value.jobs.disputed, to: '/admin/exceptions' },
      { label: 'Client money held', value: money(report.data.value.custody.held_amounts.client_total), to: '/admin/payments' },
    ]" />
  </AppShell>
</template>
