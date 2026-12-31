<script setup lang="ts" generic="T">
import { computed } from 'vue'
import BaseEmptyState from '~/components/ui/BaseEmptyState.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'

const props = withDefaults(
  defineProps<{
    columns: Array<{ key: string; label: string; class?: string; sortable?: boolean }>
    rows: T[]
    rowKey: (row: T, index: number) => string | number
    loading?: boolean
    emptyTitle?: string
    emptyMessage?: string
    dense?: boolean
  }>(),
  {
    loading: false,
    emptyTitle: 'Nothing here yet',
    emptyMessage: undefined,
    dense: false,
  },
)

const emit = defineEmits<{ sort: [key: string] }>()

const sortKey = ref<string | null>(null)
const sortDir = ref<'asc' | 'desc'>('asc')

const sorted = computed(() => {
  if (!sortKey.value) return props.rows
  const key = sortKey.value
  return [...props.rows].sort((a, b) => {
    const av = (a as Record<string, unknown>)[key]
    const bv = (b as Record<string, unknown>)[key]
    if (av == null) return 1
    if (bv == null) return -1
    const cmp = typeof av === 'number' && typeof bv === 'number'
      ? av - bv
      : String(av).localeCompare(String(bv))
    return sortDir.value === 'asc' ? cmp : -cmp
  })
})

function toggleSort(key: string) {
  if (sortKey.value === key) {
    sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
  } else {
    sortKey.value = key
    sortDir.value = 'asc'
  }
  emit('sort', key)
}
</script>

<template>
  <div class="neu-raised overflow-hidden">
    <div class="overflow-x-auto">
      <table class="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr class="border-b border-line text-[10.5px] uppercase tracking-[0.6px] text-muted">
            <th
              v-for="col in columns"
              :key="col.key"
              :class="['px-3 py-2.5 font-bold', col.class || '', dense ? 'py-2' : '']"
            >
              <button
                v-if="col.sortable"
                type="button"
                class="inline-flex items-center gap-1 hover:text-ink"
                @click="toggleSort(col.key)"
              >
                {{ col.label }}
                <span aria-hidden="true">{{ sortKey === col.key ? (sortDir === 'asc' ? '↑' : '↓') : '↕' }}</span>
              </button>
              <template v-else>{{ col.label }}</template>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading">
            <td :colspan="columns.length" class="p-4">
              <BaseSkeleton :lines="4" />
            </td>
          </tr>
          <tr v-else-if="!rows.length">
            <td :colspan="columns.length">
              <BaseEmptyState :title="emptyTitle" :message="emptyMessage" compact />
            </td>
          </tr>
          <tr
            v-for="(row, index) in sorted"
            v-else
            :key="rowKey(row, index)"
            class="border-b border-line/70 last:border-0 hover:bg-surface-2/60"
          >
            <td
              v-for="col in columns"
              :key="col.key"
              :class="['px-3 text-ink-2', col.class || '', dense ? 'py-2' : 'py-3']"
            >
              <slot :name="col.key" :row="row" :index="index">
                {{ (row as Record<string, unknown>)[col.key] }}
              </slot>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
