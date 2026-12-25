<script setup lang="ts">
const route = useRoute()
const client = computed(() => String(route.query.client || ''))
</script>
<template>
  <AppShell>
    <PageHeader title="Quote requests" :subtitle="client ? `From clients named ${client}` : undefined">
      <NuxtLink v-if="client" to="/manager/quotes" class="btn btn-secondary">Show all requests</NuxtLink>
      <NuxtLink to="/manager/quotes/new" class="btn btn-primary">New request</NuxtLink>
    </PageHeader>
    <section class="app-surface overflow-hidden"><QuoteList role="manager" :client="client" /></section>
  </AppShell>
</template>
