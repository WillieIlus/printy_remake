<script setup lang="ts">
defineProps<{ stages: string[] }>()
const query = defineModel<string>('query', { required: true })
const stage = defineModel<string>('stage', { required: true })
</script>
<template>
  <div class="flex flex-wrap gap-3 border-b border-line p-4" role="search">
    <input v-model="query" type="search" class="field min-w-0 flex-[2_1_200px]" aria-label="Search this list" placeholder="Search by reference, product or name">
    <select v-model="stage" class="field flex-[1_1_140px]" aria-label="Filter by stage"><option value="">All stages</option><option v-for="s in stages" :key="s" :value="s">{{ s }}</option></select>
  </div>
</template>
