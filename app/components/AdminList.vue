<script setup lang="ts">
const props = defineProps<{ title: string; path: string; row: (item: any) => any; emptyText?: string }>()
const page = ref(1)
const search = ref('')
const { data, error, loading, reload } = useResource(() => api(props.path, { query: { page: page.value, ...(search.value ? { search: search.value } : {}) } }))
function go(next: number) { page.value = next; reload() }
defineExpose({ reload })
</script>
<template>
  <div>
    <PageHeader :title="title"><form class="flex gap-2" @submit.prevent="go(1)"><input v-model="search" class="field" type="search" aria-label="Search" placeholder="Search"><button class="btn btn-secondary">Search</button></form></PageHeader>
    <section class="app-surface overflow-hidden">
      <DataState :loading="loading" :error="error" :empty="!asList(data).length" :empty-text="emptyText" @retry="reload">
        <RecordList :rows="asList(data).map(row)" />
      </DataState>
    </section>
    <div v-if="data?.total_pages > 1" class="mt-4 flex items-center justify-between text-sm">
      <button type="button" class="btn btn-quiet" :disabled="page <= 1" @click="go(page - 1)">Previous</button>
      <span class="text-muted">Page {{ page }} of {{ data.total_pages }}</span>
      <button type="button" class="btn btn-quiet" :disabled="page >= data.total_pages" @click="go(page + 1)">Next</button>
    </div>
  </div>
</template>
