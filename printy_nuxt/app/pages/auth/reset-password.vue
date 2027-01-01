<script setup lang="ts">
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseInput from '~/components/ui/BaseInput.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'

definePageMeta({ layout: 'auth', public: true })

const route = useRoute()
// Reset emails link to /auth/reset-password?key=<opaque allauth key>.
const key = typeof route.query.key === 'string' ? route.query.key : ''

const password = ref('')
const confirm = ref('')
const error = ref<string | null>(null)
const loading = ref(false)
const done = ref(false)

async function submit() {
  error.value = null
  if (!key) {
    error.value = 'This reset link is incomplete. Request a new one.'
    return
  }
  if (password.value.length < 10) {
    error.value = 'Use at least 10 characters.'
    return
  }
  if (password.value !== confirm.value) {
    error.value = 'The passwords do not match.'
    return
  }
  loading.value = true
  try {
    const auth = useAuthStore()
    await auth.confirmPasswordReset(key, password.value)
    done.value = true
  } catch (err) {
    const e = err as { data?: { detail?: string }; message?: string }
    error.value = e?.data?.detail || e?.message || 'This reset link is invalid or expired.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold tracking-tight">Choose a new password</h1>

    <RaisedSurface v-if="done" class="mt-6 p-5">
      <h2 class="text-sm font-bold text-success">Password updated</h2>
      <p class="mt-1.5 text-sm text-ink-2">Sign in with your new password.</p>
      <BaseButton class="mt-4" variant="brand" to="/auth/sign-in">Sign in</BaseButton>
    </RaisedSurface>

    <template v-else>
      <p v-if="!key" class="mt-2 text-sm text-danger">
        This reset link is incomplete. Request a new one.
      </p>
      <BaseErrorState v-if="error" class="mt-4" :title="'Could not reset'" :message="error" :retryable="false" />
      <form class="mt-6 space-y-4" novalidate @submit.prevent="submit">
        <BaseInput v-model="password" label="New password" type="password" autocomplete="new-password" required />
        <BaseInput
          v-model="confirm"
          label="Confirm new password"
          type="password"
          autocomplete="new-password"
          required
        />
        <BaseButton type="submit" variant="brand" size="lg" block :loading="loading" :disabled="!key">
          Update password
        </BaseButton>
      </form>
    </template>
  </div>
</template>
