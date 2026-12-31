<script setup lang="ts">
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseInput from '~/components/ui/BaseInput.vue'
import BaseCheckbox from '~/components/ui/BaseCheckbox.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'

definePageMeta({ layout: 'auth', public: true })

const auth = useAuthStore()
const form = reactive({
  first_name: '',
  last_name: '',
  email: '',
  phone: '',
  company: '',
  password: '',
  confirm: '',
  terms: false,
})
const errors = ref<Record<string, string>>({})
const submitting = computed(() => auth.loading)

function validate(): boolean {
  const next: Record<string, string> = {}
  if (!form.first_name.trim()) next.first_name = 'Enter your first name.'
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
      first_name: form.first_name,
      last_name: form.last_name,
      email: form.email,
      phone: form.phone || null,
      company: form.company || null,
      password: form.password,
    },
    'buyer',
  )
  if (ok) await navigateTo('/onboarding')
}
</script>

<template>
  <div>
    <p class="eyebrow">Client account</p>
    <h1 class="mt-1 text-2xl font-bold tracking-tight">Create your buyer account</h1>
    <p class="mt-1.5 text-sm text-muted">
      One account for every print request, quote and Job Ticket.
    </p>

    <BaseErrorState
      v-if="auth.error"
      class="mt-4"
      title="Registration failed"
      :message="auth.error"
      :retryable="false"
    />

    <form class="mt-6 space-y-4" novalidate @submit.prevent="submit">
      <div class="grid gap-4 sm:grid-cols-2">
        <BaseInput v-model="form.first_name" label="First name" :error="errors.first_name" autocomplete="given-name" required />
        <BaseInput v-model="form.last_name" label="Last name" :error="errors.last_name" autocomplete="family-name" />
      </div>
      <BaseInput v-model="form.email" label="Email address" type="email" placeholder="you@company.co.ke" :error="errors.email" autocomplete="email" required />
      <BaseInput v-model="form.phone" label="Phone number" type="tel" placeholder="+254 7xx xxx xxx" :error="errors.phone" autocomplete="tel" inputmode="tel" hint="Used for M-Pesa and delivery" />
      <BaseInput v-model="form.company" label="Company (optional)" :error="errors.company" autocomplete="organization" />
      <BaseInput v-model="form.password" label="Password" type="password" :error="errors.password" autocomplete="new-password" hint="10+ characters" required />
      <BaseInput v-model="form.confirm" label="Confirm password" type="password" :error="errors.confirm" autocomplete="new-password" required />
      <BaseCheckbox v-model="form.terms" :error="errors.terms" label="I accept the Printy terms and privacy policy" description="We never share your artwork or contact details with a print shop without your manager." />
      <BaseButton type="submit" variant="brand" size="lg" block :loading="submitting">
        Create buyer account
      </BaseButton>
    </form>

    <p class="mt-6 text-center text-sm text-muted">
      Already registered?
      <NuxtLink to="/auth/sign-in" class="font-bold text-brand hover:underline">Sign in</NuxtLink>
    </p>
  </div>
</template>
