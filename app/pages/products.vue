<script setup lang="ts">
import { ArrowRight } from 'lucide-vue-next'
// Loaded in the browser so a static build does not freeze the list at build time.
const { data, error, loading, reload } = useResource<any>(() => api('public/products/'))
</script>
<template>
  <PublicShell>
    <PageHeader kicker="Printing services" title="Print for the work ahead" subtitle="Products currently offered by print shops on Printy. Your manager confirms material, finish, price and timing."><NuxtLink to="/quote" class="btn btn-primary">Get a price <ArrowRight :size="15" /></NuxtLink></PageHeader>
    <DataState :loading="loading" :error="error" :empty="!data?.products?.length" empty-text="No products are listed yet. You can still request a quote with the calculator." @retry="reload">
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <NuxtLink v-for="p in data?.products" :key="p.id" :to="{ path: '/quote', query: { product: [p.category, p.name].filter(Boolean).join(' ') } }" class="app-surface p-5">
          <p class="mini-label">{{ p.category }}</p>
          <h2 class="mt-2 text-lg font-bold text-ink">{{ p.name }}</h2>
          <p class="mt-2 text-xs leading-5 text-muted">{{ p.description }}</p>
          <p class="mt-3 text-xs text-muted">From {{ p.min_quantity }} units<span v-if="p.turnaround_text"> · {{ p.turnaround_text }}</span></p>
          <p class="mt-4 inline-flex items-center gap-2 text-xs font-bold text-action">Get a price <ArrowRight :size="14" /></p>
        </NuxtLink>
      </div>
    </DataState>
  </PublicShell>
</template>
