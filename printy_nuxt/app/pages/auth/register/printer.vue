<script setup lang="ts">
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseInput from '~/components/ui/BaseInput.vue'
import BaseCheckbox from '~/components/ui/BaseCheckbox.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import InsetSurface from '~/components/ui/InsetSurface.vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import { roleHome } from '~/utils/navigation'
import {
  clearPendingPrinterApplicant,
  readPendingPrinterApplicant,
  savePendingPrinterApplicant,
} from '~/utils/printerApplicant'

definePageMeta({ layout: 'auth', public: true })

// Screen 20 of the design: printer (print shop) application. Section A posts to
// /auth/register/production/; the shop name creates the real (private, pending
// approval) shop via POST /shops/ once the account signs in. The backend keeps
// capability/rate setup in the shop dashboard, so those chips are preview-only
// here — the honest flow, per the design's "Printy checks each one" promise.

const auth = useAuthStore()
const form = reactive({
  full_name: '',
  email: '',
  phone: '',
  shop_name: '',
  password: '',
  confirm: '',
  declaration: false,
})
const errors = ref<Record<string, string>>({})
const submitting = computed(() => auth.loading)
const submitted = ref(false)
const signedInUser = ref(false)
const postSubmitNote = ref<string | null>(null)
// Printer workspace only once the shop exists; otherwise resume on onboarding
// (printer applicant state with a retry), never the buyer workspace.
const nextHref = computed(() => {
  if (!signedInUser.value) return '/auth/sign-in'
  return auth.activeRole === 'printer' ? roleHome('printer') : '/onboarding'
})

const capabilityPreview = [
  'Digital printing',
  'Offset printing',
  'Large format printing',
  'Business cards',
  'Flyers',
  'Brochures',
  'Banners',
  'Stickers',
  'Packaging',
  'Booklets',
]

function validate(): boolean {
  const next: Record<string, string> = {}
  if (!form.full_name.trim()) next.full_name = 'Enter your full name.'
  if (!form.email.trim()) next.email = 'Enter your email address.'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = 'Enter a valid email address.'
  if (!form.shop_name.trim()) next.shop_name = 'Enter your shop name.'
  if (form.password.length < 10) next.password = 'Use at least 10 characters.'
  if (form.password !== form.confirm) next.confirm = 'The passwords do not match.'
  if (!form.declaration) next.declaration = 'Please confirm the declaration.'
  errors.value = next
  return Object.keys(next).length === 0
}

async function submit() {
  if (!validate()) return
  const [first_name, ...rest] = form.full_name.trim().split(/\s+/)
  const result = await auth.register(
    {
      first_name,
      last_name: rest.join(' ') || first_name,
      email: form.email,
      phone: form.phone || null,
      password: form.password,
      referral_code: '',
    },
    'printer',
  )
  if (!result) return
  submitted.value = true

  // The account is a client account until a shop exists (POST /shops/ promotes it
  // to production). Keep the applicant intent and shop name in this browser, so
  // a failed sign-in or shop step resumes on onboarding instead of the buyer
  // workspace.
  if (result.signup_intent === 'printer_applicant' || result.signup_intent === undefined) {
    savePendingPrinterApplicant(form.shop_name, form.email)
  }

  const signedIn = await auth.signIn(form.email, form.password).catch(() => false)
  signedInUser.value = signedIn
  if (!signedIn) {
    postSubmitNote.value = result.verification_required
      ? 'Verify your email address, then sign in. Your print shop is created right after you sign in.'
      : 'Sign in to finish setting up your print shop.'
    return
  }
  await finishShopCreation()
}

async function finishShopCreation() {
  const pending = readPendingPrinterApplicant()
  if (!pending) return
  try {
    await auth.createShop(pending.shopName)
    clearPendingPrinterApplicant()
    postSubmitNote.value = 'Your print shop is created. It stays private until Printy approves it.'
  } catch {
    postSubmitNote.value =
      'Your account is created, but your print shop could not be created yet. Open your printer application to retry.'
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
        Your application has been submitted. Printy checks every print shop before
        buyers can see it — your shop stays private until it is approved.
      </p>
      <p v-if="postSubmitNote" class="mt-3 text-xs leading-5 text-muted">{{ postSubmitNote }}</p>
      <BaseButton class="mt-4" variant="brand" :to="nextHref">
        {{ !signedInUser ? 'Sign in' : auth.activeRole === 'printer' ? 'Open production workspace' : 'Continue setup' }}
      </BaseButton>
    </InsetSurface>

    <template v-else>
      <p class="kicker mt-3">Sign up · Printer</p>
      <h1 class="page-title mt-2">Register your print shop</h1>
      <p class="page-subtitle">
        Join Printy to receive printing assignments, manage production and
        coordinate delivery with print managers.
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
          <p class="mini-label">A · Account owner</p>
          <div class="mt-3 space-y-4">
            <BaseInput v-model="form.full_name" label="Full name" placeholder="e.g. Daniel Kiprop" :error="errors.full_name" required />
            <BaseInput v-model="form.email" label="Email" type="email" placeholder="daniel@riftdigital.co.ke" :error="errors.email" required />
            <BaseInput v-model="form.phone" label="Phone number" type="tel" placeholder="+254 700 000 000" inputmode="tel" hint="Kenyan format — managers and Printy reach you here" />
            <div class="grid gap-4 sm:grid-cols-2">
              <BaseInput v-model="form.password" label="Password" type="password" :error="errors.password" autocomplete="new-password" required />
              <BaseInput v-model="form.confirm" label="Confirm password" type="password" :error="errors.confirm" autocomplete="new-password" required />
            </div>
          </div>
        </RaisedSurface>

        <RaisedSurface class="p-5">
          <p class="mini-label">B · Shop information</p>
          <div class="mt-3 space-y-4">
            <BaseInput v-model="form.shop_name" label="Shop name" placeholder="e.g. Rift Digital" :error="errors.shop_name" required />
            <p class="text-xs leading-5 text-muted">
              More shop details — physical location, contact details, description and
              production capabilities — are completed in your shop dashboard after
              sign-up, where you also add your rate card.
            </p>
            <div class="flex flex-wrap gap-2">
              <span
                v-for="capability in capabilityPreview"
                :key="capability"
                class="rounded-full border border-line bg-surface-2 px-3 py-1.5 text-xs font-semibold text-muted"
              >{{ capability }}</span>
            </div>
            <p class="text-[11px] text-muted">
              Managers see your capabilities when assigning work — you will pick them
              in your shop dashboard.
            </p>
          </div>
        </RaisedSurface>

        <RaisedSurface class="p-5">
          <p class="mini-label">C · Declaration</p>
          <p class="mt-1 text-xs leading-5 text-muted">
            Printy reviews every print shop before its profile goes live and before
            it can receive assignments.
          </p>
          <BaseCheckbox
            v-model="form.declaration"
            class="mt-3"
            :error="errors.declaration"
            label="I confirm that the information provided is accurate and agree to the Printy printer terms."
          />
        </RaisedSurface>

        <BaseButton type="submit" variant="brand" size="lg" block :loading="submitting">
          Submit print shop application
        </BaseButton>
        <p class="text-center text-xs text-muted">
          Already have an account?
          <NuxtLink to="/auth/sign-in" class="font-bold text-brand hover:underline">Sign in</NuxtLink>
        </p>
      </form>
    </template>
  </div>
</template>
