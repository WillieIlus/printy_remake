<script setup lang="ts">
// Read-only quote summary shared by a print shop.
const token = String(useRoute().params.token)
const { data, error, loading, reload } = useResource<any>(() => api(`share/${token}/`))
</script>
<template>
  <PublicShell>
    <div class="mx-auto max-w-[620px]">
      <PageHeader title="Your quote" />
      <DataState :loading="loading" :error="error" @retry="reload">
        <section v-if="data" class="app-surface space-y-4 p-6">
          <p v-if="data.customer_name" class="text-sm text-muted">Prepared for {{ data.customer_name }}</p>
          <ul class="text-sm text-ink"><li v-for="(item, i) in data.items || []" :key="i">{{ item.product_name || item.title || item.summary }} <span v-if="item.quantity">× {{ item.quantity }}</span></li></ul>
          <p v-if="data.total" class="text-3xl font-bold text-ink">{{ money(data.total) }}</p>
          <p v-if="data.human_ready_text || data.turnaround_label" class="text-sm text-muted">{{ data.human_ready_text || data.turnaround_label }}</p>
          <p v-if="data.note" class="text-sm text-muted">{{ data.note }}</p>
        </section>
      </DataState>
    </div>
  </PublicShell>
</template>
