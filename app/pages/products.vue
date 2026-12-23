<script setup lang="ts">
import { ArrowRight } from 'lucide-vue-next'
const productsState = useResource(() => api<any>('public/products/'))
const data = computed(() => productsState.data.value)
const error = computed(() => productsState.error.value)
</script>
<template>
  <PublicShell>
    <PageHeader kicker="Printing services" title="Print for the work ahead" subtitle="Products currently offered by print shops on Printy. Your manager confirms material, finish, price and timing."><NuxtLink to="/quote" class="btn btn-primary">Get a price <ArrowRight :size="15" /></NuxtLink></PageHeader>
    <p v-if="error" class="text-sm text-danger" role="alert">{{ errorMessage(error) }}</p>
    <p v-else-if="!data?.products?.length" class="app-surface p-7 text-center text-sm text-muted">No products are listed yet. You can still request a quote with the calculator.</p>
    <div v-else class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <article v-for="p in data.products" :key="p.id" class="app-surface p-5">
        <p class="mini-label">{{ p.category }}</p>
        <h2 class="mt-2 text-lg font-bold text-ink">{{ p.name }}</h2>
        <p class="mt-2 text-xs leading-5 text-muted">{{ p.description }}</p>
        <p class="mt-3 text-xs text-muted">From {{ p.min_quantity }} units<span v-if="p.turnaround_text"> · {{ p.turnaround_text }}</span></p>
      </article>
    </div>
  </PublicShell>
</template>
