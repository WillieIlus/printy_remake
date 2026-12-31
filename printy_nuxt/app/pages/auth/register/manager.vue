<script setup lang="ts">
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseInput from '~/components/ui/BaseInput.vue'
import BaseTextarea from '~/components/ui/BaseTextarea.vue'
import BaseCheckbox from '~/components/ui/BaseCheckbox.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'

definePageMeta({ layout: 'auth', public: true })

const auth = useAuthStore()
const form = reactive({
  first_name: '',
  last_name: '',
  email: '',
  phone: '',
  areas: '',
  referral: '',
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
  if (!form.terms) next.terms = 'Please accept the partner terms.'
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
      areas: form.areas
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean),
      referral: form.referral || null,
      password: form.password,
    },
    'manager',
  )
  if (ok) await navigateTo('/onboarding')
}
</script>

<template>
  <div>
    <p class="eyebrow">Print manager account</p>
    <h1 class="mt-1 text-2xl font-bold tracking-tight">Register as a manager</h1>
    <p class="mt-1.5 text-sm text-muted">
      Managers are verified by Printy before they can quote. This usually takes
      one working day.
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
        <BaseInput v-model="form.first_name" label="First name" :error="errors.first_name" required />
        <BaseInput v-model="form.last_name" label="Last name" :error="errors.last_name" />
      </div>
      <BaseInput v-model="form.email" label="Email address" type="email" :error="errors.email" required />
      <BaseInput v-model="form.phone" label="Phone number" type="tel" :error="errors.phone" inputmode="tel" hint="Buyers reach you here" />
      <BaseTextarea
        v-model="form.areas"
        label="Areas you cover"
        :rows="2"
        placeholder="Westlands, Kilimani, CBD…"
        hint="Comma separated"
      />
      <BaseInput v-model="form.referral" label="Referral code (optional)" :error="errors.referral" />
      <BaseInput v-model="form.password" label="Password" type="password" :error="errors.password" autocomplete="new-password" required />
      <BaseInput v-model="form.confirm" label="Confirm password" type="password" :error="errors.confirm" autocomplete="new-password" required />
      <BaseCheckbox v-model="form.terms" :error="errors.terms" label="I accept the Printy partner terms" description="You agree to quote honestly, never share buyer artwork, and let Printy hold payment in custody." />
      <BaseButton type="submit" variant="brand" size="lg" block :loading="submitting">
        Submit manager application
      </BaseButton>
    </form>
  </div>
</template>
