<script setup lang="ts">
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseInput from '~/components/ui/BaseInput.vue'
import BaseCheckbox from '~/components/ui/BaseCheckbox.vue'
import InsetSurface from '~/components/ui/InsetSurface.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import type { RegistrationResult } from '~/stores/auth'

definePageMeta({ layout: 'auth', public: true })

const auth = useAuthStore()
const form = reactive({
  full_name: '',
  email: '',
  phone: '',
  company: '',
  password: '',
  confirm: '',
  terms: false,
})
const errors = ref<Record<string, string>>({})
const submitting = computed(() => auth.loading)
// Set after the account is created. Sign-up never starts a session, so the next
// step is the emailed confirmation link, not /onboarding.
const registered = ref<RegistrationResult | null>(null)

function validate(): boolean {
  const next: Record<string, string> = {}
  if (!form.full_name.trim()) next.full_name = 'Enter your full name.'
  if (!form.email.trim()) next.email = 'Enter your email address.'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = 'Enter a valid email address.'
  if (form.password.length < 10) next.password = 'Use at least 10 characters.'
  if (form.password !== form.confirm) next.confirm = 'The passwords do not match.'
  if (!form.terms) next.terms = 'Please accept the terms to continue.'
  errors.value = next
  return Object.keys(next).length === 0
}

async function submit() {
  if (!validate()) return
  const ok = await auth.register(
    {
      first_name: form.full_name.trim().split(/\s+/)[0] ?? form.full_name.trim(),
      last_name: form.full_name.trim().split(/\s+/).slice(1).join(' '),
      name: form.full_name.trim(),
      email: form.email,
      phone: form.phone || null,
      company: form.company || null,
      password: form.password,
    },
    'buyer',
  )
  if (ok) registered.value = ok
}
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <NuxtLink to="/auth/role-selection" class="text-xs font-semibold text-muted hover:text-brand">
      ← Back to role selection
    </NuxtLink>
    <p class="kicker mt-3">Sign up · Buyer</p>
    <h1 class="page-title mt-2">Create your buyer account</h1>
    <p class="page-subtitle">
      Order printing with one Job Ticket per order — from quotation to delivery.
    </p>

    <BaseErrorState
      v-if="auth.error"
      class="mt-4"
      title="Registration failed"
      :message="auth.error"
      :retryable="false"
    />

    <InsetSurface v-if="registered" class="mt-6 p-5" data-testid="buyer-registered">
      <p class="mini-label">Check your email</p>
      <p class="mt-1 font-bold text-ink">Your buyer account is created</p>
      <p class="mt-2 text-sm leading-6 text-ink-2">
        <template v-if="registered.verification_required">
          We sent a confirmation link to <strong>{{ registered.email }}</strong>.
          Open it to activate your account, then sign in.
        </template>
        <template v-else>
          Your account is ready. Sign in to continue to your Job Tickets.
        </template>
      </p>
      <div class="mt-4 flex flex-wrap items-center gap-3">
        <BaseButton variant="brand" :to="'/auth/sign-in'">Go to sign in</BaseButton>
        <NuxtLink
          v-if="registered.verification_required"
          :to="{ path: '/auth/confirm-email', query: { email: registered.email } }"
          class="text-xs font-semibold text-brand hover:underline"
        >
          Didn't get the email? Resend it
        </NuxtLink>
      </div>
    </InsetSurface>

    <form v-else class="mt-6 space-y-4" novalidate @submit.prevent="submit">
      <div class="grid gap-4 sm:grid-cols-2">
        <BaseInput v-model="form.full_name" label="Full name" placeholder="e.g. Amina Otieno" :error="errors.full_name" autocomplete="name" required />
      </div>
      <BaseInput v-model="form.email" label="Email address" type="email" placeholder="you@company.co.ke" :error="errors.email" autocomplete="email" required />
      <BaseInput v-model="form.phone" label="Phone number" type="tel" placeholder="+254 7xx xxx xxx" :error="errors.phone" autocomplete="tel" inputmode="tel" hint="Used for M-Pesa and delivery" />
      <BaseInput v-model="form.company" label="Company (optional)" :error="errors.company" autocomplete="organization" />
      <BaseInput v-model="form.password" label="Password" type="password" :error="errors.password" autocomplete="new-password" hint="Use at least 10 characters. Do not use only numbers or your name/email." required />
      <BaseInput v-model="form.confirm" label="Confirm password" type="password" :error="errors.confirm" autocomplete="new-password" required />
      <BaseCheckbox v-model="form.terms" :error="errors.terms" label="I accept the Printy terms and privacy policy" description="We never share your artwork or contact details with a print shop without your manager." />
      <BaseButton type="submit" variant="brand" size="lg" block :loading="submitting">
        Create buyer account
      </BaseButton>
    </form>

    <p class="mt-6 text-center text-sm text-muted">
      Already have an account?
      <NuxtLink to="/auth/sign-in" class="font-bold text-brand hover:underline">Sign in</NuxtLink>
      to continue to your Job Tickets.
    </p>

    <InsetSurface class="mt-6 p-5">
      <p class="mini-label">After registration</p>
      <p class="mt-1 font-bold text-ink">Your account is ready</p>
      <p class="mt-2 text-sm leading-6 text-ink-2">
        Start a print request and receive a quotation from a print manager. Your
        Job Ticket is created the moment you submit — quote, payment, artwork,
        production and delivery stay on it.
      </p>
      <ul class="mt-3 flex flex-wrap gap-2">
        <li class="rounded-full border border-line bg-surface px-3 py-1 text-[11px] font-semibold text-ink-2">Start printing</li>
        <li class="rounded-full border border-line bg-surface px-3 py-1 text-[11px] font-semibold text-ink-2">Go to overview</li>
      </ul>
      <p class="mt-3 text-xs leading-5 text-muted">
        No manager or printer verification steps for buyers. Order right away —
        your manager is verified by Printy.
      </p>
    </InsetSurface>
  </div>
</template>
