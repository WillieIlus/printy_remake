<script setup lang="ts">
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseInput from '~/components/ui/BaseInput.vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'

definePageMeta({ layout: 'auth', public: true })

const route = useRoute()

// Static builds serve this shell before the router has the real query, so the
// key/email are read after mount (same reason the previous build did).
const key = ref('')
const email = ref('')
const state = ref<'verifying' | 'verified' | 'error'>('verifying')
const message = ref('')
const busy = ref(false)
const resending = ref(false)

function errorDetail(err: unknown, fallback: string): string {
  const e = err as { data?: { detail?: string }; message?: string }
  return e?.data?.detail || e?.message || fallback
}

async function verify() {
  if (!key.value) {
    state.value = 'error'
    message.value = 'This verification link is missing its confirmation key. Request a new email below.'
    return
  }
  state.value = 'verifying'
  message.value = ''
  busy.value = true
  try {
    const api = useApi()
    const result = await api.post<{ detail?: string }>('/auth/email/verify/', { key: key.value })
    state.value = 'verified'
    message.value = result?.detail || 'Your email is verified. You can sign in.'
  } catch (err) {
    state.value = 'error'
    message.value = errorDetail(err, 'This confirmation link is invalid or has expired.')
  } finally {
    busy.value = false
  }
}

async function resend() {
  if (!email.value.trim()) {
    message.value = 'Enter your account email, then request a new verification link.'
    return
  }
  resending.value = true
  message.value = ''
  try {
    const api = useApi()
    const result = await api.post<{ detail?: string }>('/auth/email/resend/', {
      email: email.value.trim(),
    })
    message.value = result?.detail || 'If that account needs verification, a new link is on its way.'
  } catch (err) {
    message.value = errorDetail(err, 'We could not resend the verification email.')
  } finally {
    resending.value = false
  }
}

onMounted(async () => {
  await useRouter().isReady().catch(() => undefined)
  key.value = typeof route.query.key === 'string' ? route.query.key : ''
  email.value = typeof route.query.email === 'string' ? route.query.email : ''
  await verify()
})
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold tracking-tight">Verify your email</h1>

    <RaisedSurface class="mt-6 p-5">
      <div v-if="state === 'verifying'" role="status" class="text-sm text-ink-2">
        <p>Verifying your email…</p>
        <p class="mt-2">You can keep this page open.</p>
      </div>

      <div v-else-if="state === 'verified'" class="space-y-4">
        <h2 class="text-sm font-bold text-success">Email verified</h2>
        <p class="text-sm text-ink-2" role="status">{{ message }}</p>
        <BaseButton variant="brand" size="lg" block to="/auth/sign-in">Sign in</BaseButton>
      </div>

      <div v-else class="space-y-4">
        <p class="text-sm text-danger" role="alert">{{ message }}</p>
        <BaseButton variant="brand" block :loading="busy" @click="verify">
          {{ busy ? 'Trying again…' : 'Try again' }}
        </BaseButton>

        <form class="space-y-3 border-t border-line pt-4" novalidate @submit.prevent="resend">
          <BaseInput
            v-model="email"
            label="Email address"
            type="email"
            autocomplete="email"
            placeholder="you@example.com"
          />
          <BaseButton type="submit" variant="raised" block :loading="resending">
            {{ resending ? 'Sending…' : 'Resend verification email' }}
          </BaseButton>
        </form>
      </div>
    </RaisedSurface>
  </div>
</template>
