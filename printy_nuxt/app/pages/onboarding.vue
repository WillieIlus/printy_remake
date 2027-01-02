<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import InsetSurface from '~/components/ui/InsetSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import { useAuthStore } from '~/stores/auth'
import { roleLabel } from '~/utils/navigation'
import CreateShopForm from '~/components/shared/CreateShopForm.vue'
import { readPendingPrinterApplicant, clearPendingPrinterApplicant, type PendingPrinterApplicant } from '~/utils/printerApplicant'

definePageMeta({ layout: 'app', middleware: ['role'] })

const auth = useAuthStore()

const checklists = {
  buyer: [
    { label: 'Add your company and delivery address', done: false },
    { label: 'Save a phone number for M-Pesa', done: false },
    { label: 'Run the instant price calculator', done: false },
    { label: 'Send your first quote request', done: false },
  ],
  manager: [
    { label: 'Complete your profile and areas', done: false },
    { label: 'Wait for Printy verification', done: false },
    { label: 'Set your markup policy', done: false },
    { label: 'Receive your first buyer request', done: false },
  ],
  printer: [
    { label: 'Add your machines and paper stock', done: false },
    { label: 'Publish your rate card', done: false },
    { label: 'Complete rate-card onboarding', done: false },
    { label: 'Accept your first assigned job', done: false },
  ],
  admin: [{ label: 'Review pending verifications', done: false }],
  system: [],
}

// No default role: a printer applicant (client account, no shop yet) must never
// be shown buyer onboarding. The role is the account's active role, or none.
const role = computed(() => auth.activeRole)
const pending = ref<PendingPrinterApplicant | null>(null)
onMounted(() => {
  pending.value = readPendingPrinterApplicant()
})
// Applicant who signed up for a print shop but does not hold the printer role yet.
const isPrinterApplicant = computed(() => !!pending.value && auth.activeRole !== 'printer')

function onApplicantShopCreated() {
  clearPendingPrinterApplicant()
  pending.value = null
  void navigateTo('/printer/shop')
}
const steps = computed(() => (role.value ? checklists[role.value] ?? [] : []))
const done = computed(() => steps.value.filter((s) => s.done).length)
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <p class="eyebrow">Role-specific onboarding</p>
    <h1 class="mt-1 text-2xl font-bold tracking-tight">
      Welcome, {{ auth.fullName || 'there' }}
    </h1>
    <p v-if="role" class="mt-1.5 text-sm text-muted">
      You are set up as a <span class="font-bold text-ink">{{ roleLabel(role) }}</span>.
      These are the first things to do.
    </p>

    <RaisedSurface v-if="isPrinterApplicant" class="mt-6 p-5" data-testid="printer-applicant">
      <p class="label-caps">Printer application</p>
      <p class="mt-2 text-sm leading-6 text-ink-2">
        Your account is set up for a print shop, but the shop is not created yet.
        Create it to get the printer workspace. It stays private until Printy approves it.
      </p>
      <div class="mt-4">
        <CreateShopForm :initial-name="pending?.shopName ?? ''" @created="onApplicantShopCreated" />
      </div>
    </RaisedSurface>

    <RaisedSurface v-else-if="!role" class="mt-6 p-5">
      <p class="text-sm text-ink-2">Sign in to see your onboarding steps.</p>
      <div class="mt-4">
        <BaseButton variant="brand" to="/auth/sign-in">Sign in</BaseButton>
      </div>
    </RaisedSurface>

    <RaisedSurface v-else class="mt-6 p-5">
      <div class="flex items-center justify-between">
        <p class="label-caps">Getting started</p>
        <BaseBadge tone="brand">{{ done }} / {{ steps.length }}</BaseBadge>
      </div>
      <ul class="mt-4 space-y-3">
        <li v-for="step in steps" :key="step.label">
          <InsetSurface class="flex items-center gap-3 p-3">
            <span
              :class="[
                'flex h-6 w-6 items-center justify-center rounded-full border text-xs font-bold',
                step.done ? 'border-success bg-success text-white' : 'border-line-2 text-muted',
              ]"
            >
              {{ step.done ? '✓' : '○' }}
            </span>
            <span class="text-sm font-semibold text-ink">{{ step.label }}</span>
          </InsetSurface>
        </li>
      </ul>
    </RaisedSurface>

    <div class="mt-6 flex flex-wrap gap-3">
      <BaseButton v-if="role" variant="brand" :to="`/${role}`">Go to my workspace</BaseButton>
      <BaseButton to="/settings">Open account settings</BaseButton>
    </div>
  </div>
</template>
