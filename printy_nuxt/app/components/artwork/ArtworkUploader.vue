<script setup lang="ts">
import { ref as vueRef } from 'vue'
import BaseButton from '~/components/ui/BaseButton.vue'

const props = withDefaults(
  defineProps<{
    label?: string
    hint?: string
    accept?: string
    uploading?: boolean
    error?: string | null
  }>(),
  {
    label: 'Upload artwork',
    hint: 'PDF, AI, PNG or JPG — print-ready files preferred. 50 MB max.',
    accept: '.pdf,.ai,.eps,.png,.jpg,.jpeg',
    uploading: false,
    error: null,
  },
)

const emit = defineEmits<{ select: [file: File]; clear: [] }>()

const input = vueRef<HTMLInputElement | null>(null)
const dragOver = vueRef(false)
const fileName = vueRef<string | null>(null)

const MAX_BYTES = 50 * 1024 * 1024

function pick() {
  input.value?.click()
}

function onChange(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return
  if (file.size > MAX_BYTES) {
    emit('clear')
    return
  }
  fileName.value = file.name
  emit('select', file)
}

function onDrop(event: DragEvent) {
  dragOver.value = false
  const file = event.dataTransfer?.files?.[0]
  if (!file) return
  if (file.size > MAX_BYTES) return
  fileName.value = file.name
  emit('select', file)
}
</script>

<template>
  <div>
    <p class="label-caps mb-1.5">{{ label }}</p>
    <div
      :class="[
        'neu-inset flex flex-col items-center justify-center gap-2 border-2 border-dashed p-6 text-center transition',
        dragOver ? 'border-brand bg-surface-2' : 'border-line',
      ]"
      @dragover.prevent="dragOver = true"
      @dragleave="dragOver = false"
      @drop.prevent="onDrop"
    >
      <span class="neu-raised-sm flex h-11 w-11 items-center justify-center text-brand" aria-hidden="true">⇧</span>
      <p class="text-sm font-semibold text-ink">
        {{ fileName ?? 'Drop your artwork here, or browse' }}
      </p>
      <p class="text-[11px] text-muted">{{ hint }}</p>
      <BaseButton type="button" size="sm" :loading="uploading" @click="pick">
        {{ uploading ? 'Uploading…' : 'Choose file' }}
      </BaseButton>
      <input
        ref="input"
        type="file"
        class="sr-only"
        :accept="accept"
        aria-label="Choose artwork file"
        @change="onChange"
      />
    </div>
    <p v-if="error" class="mt-1.5 text-xs font-semibold text-danger">{{ error }}</p>
  </div>
</template>
