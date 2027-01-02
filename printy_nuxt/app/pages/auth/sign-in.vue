<script setup lang="ts">
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseInput from '~/components/ui/BaseInput.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import { roleHome } from '~/utils/navigation'
import { clearPendingPrinterApplicant, readPendingPrinterApplicant } from '~/utils/printerApplicant'

definePageMeta({ layout: 'auth', public: true })

const auth = useAuthStore()
const route = useRoute()

type Method = 'email' | 'phone'
const method = ref<Method>('email')
const email = ref('')
const phone = ref('')
const password = ref('')
const errors = ref<Record<string, string>>({})
const submitting = computed(() => auth.loading)

function switchMethod(next: Method) {
  if (method.value === next) return
  method.value = next
  errors.value = {}
  auth.error = null
}

async function submit() {
  errors.value = {}
  const identifier = (method.value === 'email' ? email.value : phone.value).trim()

  if (method.value === 'email') {
    if (!identifier) {
      errors.value.identifier = 'Enter your email address.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)) {
      errors.value.identifier = 'Enter a valid email address.'
    }
  } else {
    // The backend normalises Kenyan formats (07xx / 01xx / 2547…); only guard
    // against an obviously short value here.
    const digits = identifier.replace(/\D/g, '')
    if (!identifier) errors.value.identifier = 'Enter your phone number.'
    else if (digits.length < 9) errors.value.identifier = 'Enter a valid phone number.'
  }

  if (!password.value) errors.value.password = 'Enter your password.'
  if (Object.keys(errors.value).length) return

  const ok = await auth.signIn(identifier, password.value, method.value)
  if (ok) {
    // A printer applicant whose shop is not created yet resumes on onboarding
    // (shop creation with retry), never in the buyer workspace.
    const pending = readPendingPrinterApplicant()
    if (pending) {
      if (auth.activeRole === 'printer') {
        clearPendingPrinterApplicant()
      } else {
        await navigateTo('/onboarding')
        return
      }
    }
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
      <div
        class="grid grid-cols-2 gap-1 rounded-full border border-line bg-surface p-1"
        role="tablist"
        aria-label="Sign in with email or phone"
      >
        <button
          type="button"
          role="tab"
          :aria-selected="method === 'email'"
          class="rounded-full px-3 py-2 text-xs font-bold transition"
          :class="method === 'email' ? 'bg-ink text-white' : 'text-muted hover:text-ink'"
          @click="switchMethod('email')"
        >
          Email
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="method === 'phone'"
          class="rounded-full px-3 py-2 text-xs font-bold transition"
          :class="method === 'phone' ? 'bg-ink text-white' : 'text-muted hover:text-ink'"
          @click="switchMethod('phone')"
        >
          Phone
        </button>
      </div>

      <BaseInput
        v-if="method === 'email'"
        v-model="email"
        label="Email address"
        type="email"
        placeholder="you@company.co.ke"
        autocomplete="email"
        inputmode="email"
        :error="errors.identifier"
        required
      />
      <BaseInput
        v-else
        v-model="phone"
        label="Phone number"
        type="tel"
        placeholder="0712 345 678"
        autocomplete="tel"
        inputmode="tel"
        :error="errors.identifier"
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
