<script setup lang="ts">
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseIconButton from '~/components/ui/BaseIconButton.vue'

const props = withDefaults(
  defineProps<{ sending?: boolean; disabled?: boolean; attachments?: boolean }>(),
  {
    sending: false,
    disabled: false,
    // Message attachment upload has no backend endpoint yet — the control
    // stays hidden unless a caller explicitly enables it.
    attachments: false,
  },
)

const emit = defineEmits<{ send: [body: string, file: File | null] }>()

const body = ref('')
const file = ref<File | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)

function submit() {
  const text = body.value.trim()
  if (!text && !file.value) return
  emit('send', text, file.value)
  body.value = ''
  file.value = null
  if (fileInput.value) fileInput.value.value = ''
}

function onFile(event: Event) {
  const target = event.target as HTMLInputElement
  file.value = target.files?.[0] ?? null
}
</script>

<template>
  <div class="neu-inset p-3">
    <div v-if="file" class="mb-2 flex items-center justify-between rounded-chip bg-surface-2 px-3 py-1.5 text-xs">
      <span class="truncate font-semibold">{{ file.name }}</span>
      <button type="button" class="text-muted hover:text-danger" aria-label="Remove attachment" @click="file = null">
        ✕
      </button>
    </div>
    <div class="flex items-end gap-2">
      <BaseIconButton v-if="attachments" label="Attach file" @click="fileInput?.click()">
        <span aria-hidden="true">⌒</span>
      </BaseIconButton>
      <input v-if="attachments" ref="fileInput" type="file" class="sr-only" aria-label="Attach a file" @change="onFile" />
      <textarea
        v-model="body"
        rows="2"
        class="neu-inset-sm max-h-32 min-h-[42px] flex-1 resize-y px-3 py-2.5 text-sm text-ink placeholder:text-muted-2 focus:outline-none focus:ring-2 focus:ring-brand/40"
        placeholder="Write a message about this job…"
        :disabled="disabled || sending"
        @keydown.enter.exact.prevent="submit"
      />
      <BaseButton
        variant="brand"
        size="sm"
        :loading="sending"
        :disabled="disabled"
        @click="submit"
      >
        Send
      </BaseButton>
    </div>
  </div>
</template>
