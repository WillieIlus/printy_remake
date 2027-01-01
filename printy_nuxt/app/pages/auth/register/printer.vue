<script setup lang="ts">
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseInput from '~/components/ui/BaseInput.vue'
import BaseTextarea from '~/components/ui/BaseTextarea.vue'
import BaseCheckbox from '~/components/ui/BaseCheckbox.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'

definePageMeta({ layout: 'auth', public: true })

const auth = useAuthStore()
const form = reactive({
  shop_name: '',
  first_name: '',
  last_name: '',
  email: '',
  phone: '',
  location: '',
  machines: '',
  password: '',
  confirm: '',
  terms: false,
})
const errors = ref<Record<string, string>>({})
const submitting = computed(() => auth.loading)

function validate(): boolean {
  const next: Record<string, string> = {}
  if (!form.shop_name.trim()) next.shop_name = 'Enter your shop name.'
  if (!form.first_name.trim()) next.first_name = 'Enter a contact first name.'
  if (!form.email.trim()) next.email = 'Enter your email address.'
  if (form.password.length < 10) next.password = 'Use at least 10 characters.'
  if (form.password !== form.confirm) next.confirm = 'The passwords do not match.'
  if (!form.terms) next.terms = 'Please accept the print partner terms.'
  errors.value = next
  return Object.keys(next).length === 0
}

async function submit() {
  if (!validate()) return
  const ok = await auth.register(
    {
      shop_name: form.shop_name,
      first_name: form.first_name,
      last_name: form.last_name,
      email: form.email,
      phone: form.phone || null,
      location: form.location || null,
      machines: form.machines || null,
      password: form.password,
    },
    'printer',
  )
  if (ok) await navigateTo('/onboarding')
}
</script>

<template>
  <div>
    <p class="eyebrow">Print partner account</p>
    <h1 class="mt-1 text-2xl font-bold tracking-tight">Register your print shop</h1>
    <p class="mt-1.5 text-sm text-muted">
      Shops receive assigned jobs from managers. Printy verifies your rate card
      before the first job.
    </p>

    <BaseErrorState
      v-if="auth.error"
      class="mt-4"
      title="Registration failed"
      :message="auth.error"
      :retryable="false"
    />

    <form class="mt-6 space-y-4" novalidate @submit.prevent="submit">
      <BaseInput v-model="form.shop_name" label="Shop name" :error="errors.shop_name" required />
      <div class="grid gap-4 sm:grid-cols-2">
        <BaseInput v-model="form.first_name" label="Contact first name" :error="errors.first_name" required />
        <BaseInput v-model="form.last_name" label="Contact last name" :error="errors.last_name" />
      </div>
      <BaseInput v-model="form.email" label="Email address" type="email" :error="errors.email" required />
      <BaseInput v-model="form.phone" label="Phone number" type="tel" :error="errors.phone" inputmode="tel" />
      <BaseInput v-model="form.location" label="Location" placeholder="Westlands, Nairobi" :error="errors.location" />
      <BaseTextarea
        v-model="form.machines"
        label="Machines and finishing"
        :rows="3"
        placeholder="e.g. Heidelberg SM 74, 4-colour; matt lamination; round cornering"
        hint="Used to match your shop to jobs"
      />
      <BaseInput v-model="form.password" label="Password" type="password" :error="errors.password" autocomplete="new-password" required />
      <BaseInput v-model="form.confirm" label="Confirm password" type="password" :error="errors.confirm" autocomplete="new-password" required />
      <BaseCheckbox v-model="form.terms" :error="errors.terms" label="I accept the Printy print partner terms" description="You agree to produce only from approved artwork, never contact buyers directly, and dispatch only on manager authorisation." />
      <BaseButton type="submit" variant="brand" size="lg" block :loading="submitting">
        Submit shop application
      </BaseButton>
    </form>
  </div>
</template>
