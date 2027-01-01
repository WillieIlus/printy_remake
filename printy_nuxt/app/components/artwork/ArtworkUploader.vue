<script setup lang="ts">
import { onBeforeUnmount, ref as vueRef, watch } from 'vue'
import { FileText, ImageIcon, X } from 'lucide-vue-next'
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
const file = vueRef<File | null>(null)
const previewUrl = vueRef<string | null>(null)
const isImage = vueRef(false)
const isPdf = vueRef(false)

const MAX_BYTES = 50 * 1024 * 1024

function humanSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

function setFile(next: File | null) {
  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value)
    previewUrl.value = null
  }
  file.value = next
  if (!next) {
    isImage.value = false
    isPdf.value = false
    return
  }
  const type = (next.type || '').toLowerCase()
  const name = next.name.toLowerCase()
  isImage.value = type.startsWith('image/') || /\.(png|jpe?g|webp)$/.test(name)
  isPdf.value = type === 'application/pdf' || name.endsWith('.pdf')
  // Blob preview for images and PDFs; AI/EPS get the file card only.
  if (isImage.value || isPdf.value) {
    previewUrl.value = URL.createObjectURL(next)
  }
}

function pick() {
  input.value?.click()
}

function onChange(event: Event) {
  const target = event.target as HTMLInputElement
  const next = target.files?.[0]
  target.value = ''
  if (!next) return
  if (next.size > MAX_BYTES) {
    setFile(null)
    emit('clear')
    return
  }
  setFile(next)
  emit('select', next)
}

function onDrop(event: DragEvent) {
  dragOver.value = false
  const next = event.dataTransfer?.files?.[0]
  if (!next) return
  if (next.size > MAX_BYTES) return
  setFile(next)
  emit('select', next)
}

function remove() {
  setFile(null)
  emit('clear')
}

// The parent clears its own state on @clear — keep the local preview in sync
// if the parent resets us from outside (e.g. form reset).
watch(
  () => props.error,
  () => {
    if (props.error && !file.value) setFile(null)
  },
)

onBeforeUnmount(() => {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
})
</script>

<template>
  <div>
    <p class="label-caps mb-1.5">{{ label }}</p>

    <!-- Attached file with preview -->
    <div v-if="file" class="rounded-panel border border-line bg-surface-2 p-3">
      <div class="flex items-start gap-3">
        <div class="min-w-0 flex-1">
          <!-- Image preview -->
          <img
            v-if="isImage && previewUrl"
            :src="previewUrl"
            :alt="`Preview of ${file.name}`"
            class="max-h-64 w-full rounded-card border border-line object-contain"
          />
          <!-- PDF preview -->
          <iframe
            v-else-if="isPdf && previewUrl"
            :src="previewUrl"
            :title="`Preview of ${file.name}`"
            class="h-64 w-full rounded-card border border-line"
          />
          <!-- Not previewable (AI/EPS) -->
          <div
            v-else
            class="flex h-32 w-full flex-col items-center justify-center gap-2 rounded-card border border-dashed border-line bg-surface"
          >
            <FileText :size="28" class="text-muted" />
            <span class="text-[11px] font-semibold text-muted">No inline preview for this format</span>
          </div>

          <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p class="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-ink">
              <ImageIcon v-if="isImage" :size="13" class="flex-none text-muted" />
              <FileText v-else :size="13" class="flex-none text-muted" />
              <span class="truncate">{{ file.name }}</span>
              <span class="flex-none font-normal text-muted">· {{ humanSize(file.size) }}</span>
            </p>
            <button
              type="button"
              class="flex flex-none items-center gap-1 text-[11px] font-bold text-muted hover:text-danger"
              :disabled="uploading"
              @click="remove"
            >
              <X :size="13" /> Remove
            </button>
          </div>
        </div>
      </div>
      <p v-if="uploading" class="mt-2 text-[11px] font-semibold text-brand">Uploading…</p>
    </div>

    <!-- Drop zone -->
    <div
      v-else
      :class="[
        'neu-inset flex flex-col items-center justify-center gap-2 border-2 border-dashed p-6 text-center transition',
        dragOver ? 'border-brand bg-surface-2' : 'border-line',
      ]"
      @dragover.prevent="dragOver = true"
      @dragleave="dragOver = false"
      @drop.prevent="onDrop"
    >
      <span class="neu-raised-sm flex h-11 w-11 items-center justify-center text-brand" aria-hidden="true">⇧</span>
      <p class="text-sm font-semibold text-ink">Drop your artwork here, or browse</p>
      <p class="text-[11px] text-muted">{{ hint }}</p>
      <BaseButton type="button" size="sm" :loading="uploading" @click="pick">
        Choose file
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
