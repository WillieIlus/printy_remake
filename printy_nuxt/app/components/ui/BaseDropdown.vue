<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    align?: 'left' | 'right'
    width?: string
  }>(),
  { align: 'left', width: 'w-56' },
)

const open = ref(false)
const root = ref<HTMLElement | null>(null)

function onDocumentPointerDown(event: PointerEvent) {
  const el = root.value
  if (!el) return
  if (!el.contains(event.target as Node)) open.value = false
}

onMounted(() => window.addEventListener('pointerdown', onDocumentPointerDown, true))
onBeforeUnmount(() => window.removeEventListener('pointerdown', onDocumentPointerDown, true))

function toggle() {
  open.value = !open.value
}

function close() {
  open.value = false
}

defineExpose({ open, close })
</script>

<template>
  <div ref="root" class="relative">
    <slot name="trigger" :toggle="toggle" :open="open" />
    <Transition name="menu">
      <div
        v-if="open"
        :class="[
          'neu-raised absolute z-40 mt-2 overflow-hidden rounded-control p-1.5',
          width,
          align === 'right' ? 'right-0' : 'left-0',
        ]"
        role="menu"
      >
        <slot :close="close" />
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.menu-enter-active,
.menu-leave-active {
  transition: opacity 120ms ease, transform 120ms ease;
}
.menu-enter-from,
.menu-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
