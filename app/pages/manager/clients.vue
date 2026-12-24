<script setup lang="ts">
const { data, error, loading, reload } = useResource(() => api('dashboard/partner/clients/'))
</script>
<template>
  <AppShell>
    <PageHeader title="Clients" subtitle="People whose print work you manage." />
    <section class="app-surface overflow-hidden">
      <DataState :loading="loading" :error="error" :empty="!asList(data).length" empty-text="No clients yet." @retry="reload">
        <RecordList :rows="asList(data).map(c => ({ id: c.id ?? c.invite_id ?? c.phone, to: `/manager/quotes?client=${encodeURIComponent(c.name || '')}`, title: c.name || c.email || c.phone, meta: [c.company, c.email, c.phone].filter(Boolean).join(' · '), label: c.is_offline ? 'No account' : undefined }))" />
      </DataState>
    </section>
  </AppShell>
</template>
