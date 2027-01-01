<script setup lang="ts">
withDefaults(
  defineProps<{ open: boolean; title?: string; side?: 'left' | 'right' }>(),
  { title: undefined, side: 'right' },
)
const emit = defineEmits<{ close: [] }>()
</script>

<template>
  <Teleport to="body">
    <Transition name="drawer">
      <div v-if="open" class="fixed inset-0 z-50" role="dialog" aria-modal="true">
        <div class="absolute inset-0 bg-ink/40" @click="emit('close')" />
        <aside
          :class="[
            'neu-raised-lg absolute top-0 flex h-full w-full max-w-md flex-col p-5',
            side === 'right' ? 'right-0' : 'left-0',
          ]"
        >
          <header class="mb-4 flex items-center justify-between">
            <h2 class="text-lg font-bold">{{ title }}</h2>
            <button
              type="button"
              class="neu-btn flex h-9 w-9 items-center justify-center rounded-full text-muted"
              aria-label="Close panel"
              @click="emit('close')"
            >
              ✕
            </button>
          </header>
          <div class="min-h-0 flex-1 overflow-y-auto">
            <slot />
          </div>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.drawer-enter-active,
.drawer-leave-active {
  transition: opacity 160ms ease;
}
.drawer-enter-from,
.drawer-leave-to {
  opacity: 0;
}
</style>
