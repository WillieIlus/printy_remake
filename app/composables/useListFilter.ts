import type { Ref } from 'vue'
import type { Row } from '~/components/RecordList.vue'

/** Search and stage filter for a list that is already loaded. The stages offered are the ones in the list. */
export function useListFilter(rows: Ref<Row[]>) {
  const query = ref('')
  const stage = ref('')
  const nameOf = (r: Row) => r.label || words(r.status)
  const stages = computed(() => [...new Set(rows.value.map(nameOf).filter(Boolean))])
  const shown = computed(() => rows.value.filter(r =>
    (!stage.value || nameOf(r) === stage.value)
    && `${r.title} ${r.meta || ''} ${nameOf(r)}`.toLowerCase().includes(query.value.trim().toLowerCase())))
  return { query, stage, stages, shown }
}
