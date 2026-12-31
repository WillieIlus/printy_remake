<script setup lang="ts">
import BaseButton from '~/components/ui/BaseButton.vue'

const props = withDefaults(
  defineProps<{
    page: number
    pageSize?: number
    total: number
  }>(),
  { pageSize: 20 },
)

const emit = defineEmits<{ 'update:page': [page: number] }>()

const pages = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))
const from = computed(() => (props.total === 0 ? 0 : (props.page - 1) * props.pageSize + 1))
const to = computed(() => Math.min(props.total, props.page * props.pageSize))
</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
    <p class="font-semibold">
      Showing <span class="text-ink">{{ from }}–{{ to }}</span> of
      <span class="text-ink">{{ total }}</span>
    </p>
    <div class="flex items-center gap-1">
      <BaseButton
        size="sm"
        variant="ghost"
        :disabled="page <= 1"
        aria-label="Previous page"
        @click="emit('update:page', page - 1)"
      >
        ←
      </BaseButton>
      <span class="px-2 font-bold text-ink">{{ page }} / {{ pages }}</span>
      <BaseButton
        size="sm"
        variant="ghost"
        :disabled="page >= pages"
        aria-label="Next page"
        @click="emit('update:page', page + 1)"
      >
        →
      </BaseButton>
    </div>
  </div>
</template>
