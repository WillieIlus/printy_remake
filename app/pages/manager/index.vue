<script setup lang="ts">
const home = useResource(() => api('dashboard/partner-home/'))
</script>
<template>
  <AppShell>
    <PageHeader kicker="Manager" title="Your work queue" subtitle="Client requests, production and the next decision." />
    <StatCards v-if="home.data.value" :stats="[
      { label: 'Active clients', value: home.data.value.stats.active_clients, to: '/manager/clients' },
      { label: 'Managed jobs', value: home.data.value.stats.managed_jobs, to: '/manager/jobs' },
      { label: 'Awaiting client payment', value: home.data.value.stats.awaiting_client_payment, to: '/manager/quotes' },
    ]" />
    <p v-else-if="home.error.value" class="text-sm text-danger">{{ home.error.value }}</p>
    <div class="mt-5 grid items-start gap-5 xl:grid-cols-2">
      <section class="app-surface overflow-hidden"><h2 class="px-5 pt-5 font-bold text-ink">Quote requests</h2><QuoteList role="manager" :limit="6" /></section>
      <section class="app-surface overflow-hidden"><h2 class="px-5 pt-5 font-bold text-ink">Managed jobs</h2><JobList role="manager" :limit="6" /></section>
    </div>
  </AppShell>
</template>
