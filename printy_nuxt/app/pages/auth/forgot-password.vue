<script setup lang="ts">
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseInput from '~/components/ui/BaseInput.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'

definePageMeta({ layout: 'auth', public: true })

const email = ref('')
const sent = ref(false)
const error = ref<string | null>(null)
const loading = ref(false)

async function submit() {
  error.value = null
  if (!email.value.trim()) {
    error.value = 'Enter the email address on your account.'
    return
  }
  loading.value = true
  try {
    const auth = useAuthStore()
    await auth.requestPasswordReset(email.value.trim())
    sent.value = true
  } catch (err) {
    error.value = (err as { message?: string }).message ?? 'Could not send the reset email.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold tracking-tight">Reset your password</h1>
    <p class="mt-1.5 text-sm text-muted">
      We will email you a link to choose a new password.
    </p>

    <RaisedSurface v-if="sent" class="mt-6 p-5">
      <h2 class="text-sm font-bold text-success">Check your inbox</h2>
      <p class="mt-1.5 text-sm text-ink-2">
        If an account exists for <span class="font-semibold">{{ email }}</span>, a reset
        link is on its way. It expires after a short window.
      </p>
      <BaseButton class="mt-4" variant="ghost" to="/auth/sign-in">Back to sign in</BaseButton>
    </RaisedSurface>

    <template v-else>
      <BaseErrorState v-if="error" class="mt-4" :title="'Could not send'" :message="error" :retryable="false" />
      <form class="mt-6 space-y-4" novalidate @submit.prevent="submit">
        <BaseInput
          v-model="email"
          label="Email address"
          type="email"
          placeholder="you@company.co.ke"
          autocomplete="email"
          required
        />
        <BaseButton type="submit" variant="brand" size="lg" block :loading="loading">
          Send reset link
        </BaseButton>
      </form>
      <p class="mt-6 text-center text-sm text-muted">
        Remembered it?
        <NuxtLink to="/auth/sign-in" class="font-bold text-brand hover:underline">Sign in</NuxtLink>
      </p>
    </template>
  </div>
</template>
