<script setup lang="ts">
import { Upload } from 'lucide-vue-next'
defineProps<{ label?: string; busy?: boolean }>()
const emit = defineEmits<{ file: [File] }>()
function pick(event: Event) {
  const input = event.target as HTMLInputElement
  if (input.files?.[0]) emit('file', input.files[0])
  input.value = ''
}
</script>
<template>
  <label class="btn btn-secondary" :class="busy ? 'pointer-events-none opacity-60' : ''">
    <Upload :size="15" />{{ busy ? 'Uploading…' : label || 'Upload artwork' }}
    <input type="file" class="sr-only" accept=".pdf,.png,.jpg,.jpeg,.tif,.tiff,.ai,.eps,.psd" :disabled="busy" @change="pick">
  </label>
</template>
