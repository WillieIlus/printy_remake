<script setup lang="ts">
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseInput from '~/components/ui/BaseInput.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import { roleHome } from '~/utils/navigation'

definePageMeta({ layout: 'auth', public: true })

const auth = useAuthStore()
const route = useRoute()

const email = ref('')
const password = ref('')
const errors = ref<Record<string, string>>({})
const submitting = computed(() => auth.loading)

async function submit() {
  errors.value = {}
  if (!email.value.trim()) errors.value.email = 'Enter your email address.'
  if (!password.value) errors.value.password = 'Enter your password.'
  if (Object.keys(errors.value).length) return

  const ok = await auth.signIn(email.value.trim(), password.value)
  if (ok) {
    // Middleware sends ?redirect=, the guest calculator sends ?next= —
    // accept both so post-sign-in returns land where the user came from.
    const rawQuery = (route.query.redirect ?? route.query.next) as string | string[] | undefined
    const redirect = typeof rawQuery === 'string' ? rawQuery : null
    await navigateTo(redirect || roleHome(auth.activeRole))
  }
}
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold tracking-tight">Welcome back</h1>
    <p class="mt-1.5 text-sm text-muted">Sign in to your Printy account.</p>

    <BaseErrorState
      v-if="auth.error"
      class="mt-4"
      :title="'Sign in failed'"
      :message="auth.error"
      :retryable="false"
    />

    <form class="mt-6 space-y-4" novalidate @submit.prevent="submit">
      <BaseInput
        v-model="email"
        label="Email address"
        type="email"
        placeholder="you@company.co.ke"
        autocomplete="email"
        inputmode="email"
        :error="errors.email"
        required
      />
      <div>
        <BaseInput
          v-model="password"
          label="Password"
          type="password"
          placeholder="••••••••••••"
          autocomplete="current-password"
          :error="errors.password"
          required
        />
        <NuxtLink
          to="/auth/forgot-password"
          class="mt-2 inline-block text-xs font-semibold text-brand hover:underline"
        >
          Forgot password?
        </NuxtLink>
      </div>

      <BaseButton type="submit" variant="brand" size="lg" block :loading="submitting">
        Sign in
      </BaseButton>
    </form>

    <p class="mt-6 text-center text-sm text-muted">
      New to Printy?
      <NuxtLink to="/auth/role-selection" class="font-bold text-brand hover:underline">
        Create an account
      </NuxtLink>
    </p>
  </div>
</template>
