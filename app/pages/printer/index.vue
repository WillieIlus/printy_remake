<script setup lang="ts">
const home = useResource(() => api('dashboard/production-home/'))
</script>
<template>
  <AppShell>
    <PageHeader kicker="Production" title="Production desk" subtitle="Accept assigned work and record progress." />
    <StatCards v-if="home.data.value" :stats="[
      { label: 'Incoming', value: home.data.value.stats.incoming_assignments, to: '/printer/jobs' },
      { label: 'In production', value: home.data.value.stats.in_production, to: '/printer/jobs' },
      { label: 'Payment holds', value: home.data.value.stats.payment_holds, to: '/printer/jobs' },
    ]" />
    <p v-else-if="home.error.value" class="text-sm text-danger">{{ home.error.value }}</p>
    <section class="app-surface mt-5 overflow-hidden"><h2 class="px-5 pt-5 font-bold text-ink">Assigned jobs</h2><JobList role="printer" /></section>
  </AppShell>
</template>
