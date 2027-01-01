<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    open: boolean
    title?: string
    subtitle?: string
    size?: 'sm' | 'md' | 'lg'
    closable?: boolean
  }>(),
  { title: undefined, subtitle: undefined, size: 'md', closable: true },
)

const emit = defineEmits<{ close: [] }>()

const widths = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl' }

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.closable) emit('close')
}

if (import.meta.client) {
  onMounted(() => window.addEventListener('keydown', onKeydown))
  onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
}
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div
        v-if="open"
        class="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 p-4 sm:items-center"
        role="dialog"
        aria-modal="true"
        :aria-label="title"
        @click.self="closable && emit('close')"
      >
        <div :class="['neu-raised-lg flex max-h-[90vh] w-full flex-col p-5 sm:p-6', widths[size]]">
          <header class="mb-4 flex items-start justify-between gap-4">
            <div>
              <h2 class="text-lg font-bold text-ink">{{ title }}</h2>
              <p v-if="subtitle" class="mt-1 text-sm text-muted">{{ subtitle }}</p>
            </div>
            <button
              v-if="closable"
              type="button"
              class="neu-btn flex h-9 w-9 items-center justify-center rounded-full text-muted"
              aria-label="Close dialog"
              @click="emit('close')"
            >
              ✕
            </button>
          </header>
          <div class="min-h-0 flex-1 overflow-y-auto">
            <slot />
          </div>
          <footer v-if="$slots.footer" class="mt-5 flex justify-end gap-2">
            <slot name="footer" />
          </footer>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.modal-enter-active,
.modal-leave-active {
  transition: opacity 160ms ease;
}
.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}
</style>
