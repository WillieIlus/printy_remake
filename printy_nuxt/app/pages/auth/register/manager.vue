<script setup lang="ts">
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseInput from '~/components/ui/BaseInput.vue'
import BaseSelect from '~/components/ui/BaseSelect.vue'
import BaseTextarea from '~/components/ui/BaseTextarea.vue'
import BaseCheckbox from '~/components/ui/BaseCheckbox.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import InsetSurface from '~/components/ui/InsetSurface.vue'
import { roleHome } from '~/utils/navigation'

definePageMeta({ layout: 'auth', public: true })

// Screen 19 of the design: a sectioned manager application. Sections A (personal)
// post to /auth/register/partner/; B (business) and C (experience) persist to
// PATCH /profiles/me/ once the account signs in (manager_* profile fields).
// Section D (verification documents) has no upload endpoint yet — the review
// happens in the Printy admin desk; see the note in section E.

const auth = useAuthStore()
const form = reactive({
  full_name: '',
  email: '',
  phone: '',
  password: '',
  confirm: '',
  business_name: '',
  business_location: '',
  town: '',
  county: '',
  years: '3–5 years',
  services: [] as string[],
  quotes_experience: 'Regularly',
  coordinating_experience: '',
  description: '',
  declaration: false,
})
const errors = ref<Record<string, string>>({})
const submitting = computed(() => auth.loading)
const submitted = ref(false)
const signedInUser = ref(false)
const postSubmitNote = ref<string | null>(null)

const serviceOptions = [
  { key: 'Business cards', label: 'Business cards' },
  { key: 'Flyers', label: 'Flyers' },
  { key: 'Brochures', label: 'Brochures' },
  { key: 'Banners', label: 'Banners' },
  { key: 'Stickers', label: 'Stickers' },
  { key: 'Packaging', label: 'Packaging' },
  { key: 'Large format', label: 'Large format' },
  { key: 'Corporate stationery', label: 'Corporate stationery' },
  { key: 'Finishing services', label: 'Finishing services' },
]
function toggleService(key: string) {
  const index = form.services.indexOf(key)
  if (index >= 0) form.services.splice(index, 1)
  else form.services.push(key)
}

const yearOptions = ['Less than 1 year', '1–3 years', '3–5 years', '5–10 years', '10+ years']
const yearMidpoint: Record<string, number> = {
  'Less than 1 year': 0,
  '1–3 years': 2,
  '3–5 years': 4,
  '5–10 years': 7,
  '10+ years': 12,
}

function validate(): boolean {
  const next: Record<string, string> = {}
  if (!form.full_name.trim()) next.full_name = 'Enter your full name.'
  if (!form.email.trim()) next.email = 'Enter your email address.'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = 'Enter a valid email address.'
  if (form.password.length < 10) next.password = 'Use at least 10 characters.'
  if (form.password !== form.confirm) next.confirm = 'The passwords do not match.'
  if (!form.declaration) next.declaration = 'Please confirm the declaration.'
  errors.value = next
  return Object.keys(next).length === 0
}

async function submit() {
  if (!validate()) return
  const [first_name, ...rest] = form.full_name.trim().split(/\s+/)
  const ok = await auth.register(
    {
      first_name,
      last_name: rest.join(' ') || first_name,
      email: form.email,
      phone: form.phone || null,
      password: form.password,
      referral_code: '',
    },
    'manager',
  )
  if (!ok) return
  submitted.value = true

  // The application details (business + experience) live on the manager
  // profile, which needs a session. Sign in with the just-created account and
  // persist them; if the deployment mandates email verification first, the
  // panel below explains the next step instead of losing the data silently.
  const signedIn = await auth.signIn(form.email, form.password).catch(() => false)
  signedInUser.value = signedIn
  if (signedIn) {
    const bioParts: string[] = []
    if (form.quotes_experience) bioParts.push(`Quotations: ${form.quotes_experience.toLowerCase()}`)
    if (form.coordinating_experience.trim()) bioParts.push(`Coordinating shops: ${form.coordinating_experience.trim()}`)
    if (form.description.trim()) bioParts.push(form.description.trim())
    try {
      const api = useApi()
      await api.patch('/profiles/me/', {
        manager_business_name: form.business_name,
        address: form.business_location || '',
        city: form.town || '',
        state: form.county || '',
        manager_years_in_print: yearMidpoint[form.years] ?? null,
        manager_specialties: form.services,
        bio: bioParts.join('. '),
      })
      await auth.refreshUser()
    } catch {
      postSubmitNote.value =
        'Your account is created, but saving the business details failed. You can complete them in Settings after signing in.'
    }
  } else {
    postSubmitNote.value =
      'Verify your email address, then sign in to complete the business and experience sections of your application.'
  }
}
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <NuxtLink to="/auth/role-selection" class="text-xs font-semibold text-muted hover:text-brand">
      ← Back to role selection
    </NuxtLink>

    <!-- Post-submit state (design: UNDER REVIEW panel) -->
    <InsetSurface v-if="submitted" class="mt-5 p-6">
      <p class="mini-label">Under review</p>
      <p class="mt-1 text-lg font-bold text-ink">Application submitted</p>
      <p class="mt-2 text-sm leading-6 text-ink-2">
        Your application has been submitted. We will review your details and notify
        you when there is an update.
      </p>
      <p v-if="postSubmitNote" class="mt-3 text-xs leading-5 text-muted">{{ postSubmitNote }}</p>
      <BaseButton class="mt-4" variant="brand" :to="signedInUser ? roleHome('manager') : '/auth/sign-in'">
        {{ signedInUser ? 'Open manager workspace' : 'Sign in' }}
      </BaseButton>
    </InsetSurface>

    <template v-else>
      <p class="kicker mt-3">Sign up · Manager</p>
      <h1 class="page-title mt-2">Apply to become a Print Manager</h1>
      <p class="page-subtitle">
        Manage customer printing orders, coordinate verified print shops and oversee
        every Job Ticket from quotation to delivery.
      </p>

      <BaseErrorState
        v-if="auth.error"
        class="mt-4"
        title="Registration failed"
        :message="auth.error"
        :retryable="false"
      />

      <form class="mt-7 space-y-4" novalidate @submit.prevent="submit">
        <RaisedSurface class="p-5">
          <p class="mini-label">A · Personal information</p>
          <div class="mt-3 space-y-4">
            <BaseInput v-model="form.full_name" label="Full name" placeholder="e.g. Amina Otieno" :error="errors.full_name" required />
            <BaseInput v-model="form.email" label="Email" type="email" placeholder="amina@company.co.ke" :error="errors.email" required />
            <BaseInput v-model="form.phone" label="Phone number" type="tel" placeholder="+254 700 000 000" inputmode="tel" hint="Kenyan format — buyers and Printy reach you here" />
            <div class="grid gap-4 sm:grid-cols-2">
              <BaseInput v-model="form.password" label="Password" type="password" :error="errors.password" autocomplete="new-password" required />
              <BaseInput v-model="form.confirm" label="Confirm password" type="password" :error="errors.confirm" autocomplete="new-password" required />
            </div>
          </div>
        </RaisedSurface>

        <RaisedSurface class="p-5">
          <p class="mini-label">B · Business information</p>
          <div class="mt-3 space-y-4">
            <BaseInput v-model="form.business_name" label="Business or trading name" placeholder="e.g. Otieno Print Services" />
            <BaseInput v-model="form.business_location" label="Business location" placeholder="e.g. Nairobi CBD" />
            <div class="grid gap-4 sm:grid-cols-2">
              <BaseInput v-model="form.town" label="Town" placeholder="e.g. Nairobi" />
              <BaseInput v-model="form.county" label="County" placeholder="Nairobi" />
            </div>
          </div>
        </RaisedSurface>

        <RaisedSurface class="p-5">
          <p class="mini-label">C · Experience</p>
          <p class="mt-1 text-xs text-muted">
            Tell us what you understand so Printy can match suitable Job Tickets to you.
          </p>
          <div class="mt-3 space-y-4">
            <BaseSelect v-model="form.years" label="Years of printing experience" :options="yearOptions.map((y) => ({ value: y, label: y }))" />
            <div>
              <p class="mb-2 text-xs font-semibold text-ink-2">Printing services you understand</p>
              <div class="flex flex-wrap gap-2">
                <button
                  v-for="service in serviceOptions"
                  :key="service.key"
                  type="button"
                  :class="[
                    'rounded-full border px-3 py-1.5 text-xs font-semibold transition',
                    form.services.includes(service.key)
                      ? 'border-brand bg-brand-soft text-brand-2'
                      : 'border-line bg-surface-2 text-ink-2 hover:border-line-2',
                  ]"
                  @click="toggleService(service.key)"
                >
                  {{ service.label }}
                </button>
              </div>
            </div>
            <BaseSelect
              v-model="form.quotes_experience"
              label="Experience preparing print quotations"
              :options="[
                { value: 'Regularly', label: 'Regularly' },
                { value: 'Sometimes', label: 'Sometimes' },
                { value: 'Never', label: 'Never' },
              ]"
            />
            <BaseInput v-model="form.coordinating_experience" label="Experience coordinating print shops" placeholder="e.g. Weekly for 3 years" />
            <BaseTextarea v-model="form.description" label="Short description of your experience" :rows="3" placeholder="Briefly describe your print background, clients and volumes handled…" />
          </div>
        </RaisedSurface>

        <RaisedSurface class="p-5">
          <p class="mini-label">E · Declaration</p>
          <p class="mt-1 text-xs leading-5 text-muted">
            Printy reviews every manager application before buyers can see you.
            Verification documents are requested by the Printy team during review —
            have your ID and any business registration ready.
          </p>
          <BaseCheckbox
            v-model="form.declaration"
            class="mt-3"
            :error="errors.declaration"
            label="I confirm that the information provided is accurate and agree to the Printy manager terms."
          />
        </RaisedSurface>

        <BaseButton type="submit" variant="brand" size="lg" block :loading="submitting">
          Submit manager application
        </BaseButton>
        <p class="text-center text-xs text-muted">
          Already have an account?
          <NuxtLink to="/auth/sign-in" class="font-bold text-brand hover:underline">Sign in</NuxtLink>
        </p>
      </form>
    </template>
  </div>
</template>
