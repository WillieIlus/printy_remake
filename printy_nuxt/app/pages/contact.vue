<script setup lang="ts">
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseInput from '~/components/ui/BaseInput.vue'
import BaseTextarea from '~/components/ui/BaseTextarea.vue'

definePageMeta({ layout: 'default', public: true })

const form = reactive({ name: '', email: '', message: '' })
const sending = ref(false)
const sent = ref(false)
const error = ref<string | null>(null)

async function submit() {
  error.value = null
  if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
    error.value = 'Complete all fields.'
    return
  }
  sending.value = true
  try {
    const api = useApi()
    await api.post('/contact/submit/', form)
    sent.value = true
  } catch (err) {
    error.value = (err as { message?: string }).message ?? 'Could not send your message.'
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <div class="container-page py-12">
    <div class="mx-auto max-w-xl">
      <p class="eyebrow">Contact</p>
      <h1 class="mt-1 text-2xl font-bold tracking-tight">Talk to Printy</h1>
      <p class="mt-2 text-sm text-muted">
        Questions about an order, a payout or a partnership — we read everything.
      </p>

      <RaisedSurface v-if="sent" class="mt-6 p-6 text-center">
        <h2 class="text-base font-bold text-success">Message sent</h2>
        <p class="mt-2 text-sm text-ink-2">We reply within one working day.</p>
      </RaisedSurface>

      <RaisedSurface v-else class="mt-6 p-5">
        <p v-if="error" class="mb-4 text-sm font-semibold text-danger">{{ error }}</p>
        <form class="space-y-4" @submit.prevent="submit">
          <BaseInput v-model="form.name" label="Your name" />
          <BaseInput v-model="form.email" label="Email address" type="email" />
          <BaseTextarea v-model="form.message" label="Message" :rows="5" />
          <BaseButton type="submit" variant="brand" :loading="sending">Send message</BaseButton>
        </form>
      </RaisedSurface>
    </div>
  </div>
</template>
