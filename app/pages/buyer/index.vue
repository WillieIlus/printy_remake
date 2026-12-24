<script setup lang="ts">
const auth = useAuth()
const home = useResource(() => api('dashboard/client-home/'))
</script>
<template>
  <AppShell>
    <PageHeader kicker="Overview" :title="`Hello ${String(auth.user.value?.name || '').split(' ')[0]}`" subtitle="Your printing orders and what needs your attention."><NuxtLink to="/buyer/quotes/new" class="btn btn-primary">Request a quote</NuxtLink></PageHeader>
    <StatCards v-if="home.data.value" :stats="[
      { label: 'Open jobs', value: home.data.value.stats.open_jobs, to: '/buyer/jobs' },
      { label: 'Awaiting payment', value: home.data.value.stats.awaiting_payment, to: '/buyer/quotes' },
      { label: 'In production', value: home.data.value.stats.in_production, to: '/buyer/jobs' },
    ]" />
    <p v-else-if="home.error.value" class="text-sm text-danger">{{ home.error.value }}</p>
    <div class="mt-5 grid items-start gap-5 xl:grid-cols-2">
      <section class="app-surface overflow-hidden"><h2 class="px-5 pt-5 font-bold text-ink">Recent quotes</h2><QuoteList role="buyer" :limit="5" /></section>
      <section class="app-surface overflow-hidden"><h2 class="px-5 pt-5 font-bold text-ink">Jobs</h2><JobList role="buyer" :limit="5" /></section>
    </div>
  </AppShell>
</template>
