<script setup lang="ts">
import BaseModal from '~/components/ui/BaseModal.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseTextarea from '~/components/ui/BaseTextarea.vue'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    message?: string
    confirmLabel?: string
    cancelLabel?: string
    tone?: 'danger' | 'brand'
    requireReason?: boolean
    reasonLabel?: string
    loading?: boolean
  }>(),
  {
    message: undefined,
    confirmLabel: 'Confirm',
    cancelLabel: 'Cancel',
    tone: 'brand',
    requireReason: false,
    reasonLabel: 'Reason',
    loading: false,
  },
)

const emit = defineEmits<{ confirm: [reason: string]; cancel: [] }>()

const reason = ref('')
const error = ref<string | null>(null)

watch(
  () => props.open,
  (open) => {
    if (open) {
      reason.value = ''
      error.value = null
    }
  },
)

function submit() {
  if (props.requireReason && !reason.value.trim()) {
    error.value = 'A reason is required. It is recorded in the audit log.'
    return
  }
  emit('confirm', reason.value.trim())
}
</script>

<template>
  <BaseModal :open="open" :title="title" size="sm" @close="emit('cancel')">
    <p v-if="message" class="text-sm text-ink-2">{{ message }}</p>

    <div v-if="requireReason" class="mt-4">
      <BaseTextarea
        v-model="reason"
        :label="reasonLabel"
        :rows="3"
        :error="error"
        placeholder="Explain why this action is being taken…"
      />
    </div>

    <footer class="mt-5 flex justify-end gap-2">
      <BaseButton variant="ghost" :disabled="loading" @click="emit('cancel')">
        {{ cancelLabel }}
      </BaseButton>
      <BaseButton
        :variant="tone === 'danger' ? 'danger' : 'brand'"
        :loading="loading"
        @click="submit"
      >
        {{ confirmLabel }}
      </BaseButton>
    </footer>
  </BaseModal>
</template>
