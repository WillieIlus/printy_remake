<script setup lang="ts">
import { ref } from 'vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseInput from '~/components/ui/BaseInput.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import { useAuthStore } from '~/stores/auth'

/**
 * Create the signed-in account's print shop (POST /shops/). The shop starts
 * private until Printy approves it. Shown to printer applicants who have no
 * shop yet, and as a retry when the shop could not be created at sign-up.
 */
const props = defineProps<{ initialName?: string; submitLabel?: string }>()
const emit = defineEmits<{ created: [shop: { id: number; name: string; slug: string }] }>()

const auth = useAuthStore()
const name = ref(props.initialName ?? '')
const error = ref<string | null>(null)
const saving = ref(false)

async function submit() {
  error.value = null
  if (!name.value.trim()) {
    error.value = 'Enter your print shop name.'
    return
  }
  saving.value = true
  try {
    const shop = await auth.createShop(name.value)
    emit('created', shop)
  } catch (err) {
    error.value = (err as { message?: string }).message ?? 'Could not create your shop. Try again.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <form class="space-y-3" novalidate @submit.prevent="submit">
    <BaseErrorState
      v-if="error"
      title="Shop not created"
      :message="error"
      :retryable="false"
    />
    <BaseInput
      v-model="name"
      label="Print shop name"
      placeholder="e.g. Rift Press Ltd"
      autocomplete="organization"
      required
    />
    <BaseButton type="submit" variant="brand" :loading="saving">
      {{ submitLabel ?? 'Create my print shop' }}
    </BaseButton>
  </form>
</template>
