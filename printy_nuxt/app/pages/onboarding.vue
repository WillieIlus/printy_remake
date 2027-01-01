<script setup lang="ts">
import { computed } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import InsetSurface from '~/components/ui/InsetSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import { useAuthStore } from '~/stores/auth'
import { roleLabel } from '~/utils/navigation'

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

const role = computed(() => auth.activeRole ?? 'buyer')
const steps = computed(() => checklists[role.value as keyof typeof checklists] ?? [])
const done = computed(() => steps.value.filter((s) => s.done).length)
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <p class="eyebrow">Role-specific onboarding</p>
    <h1 class="mt-1 text-2xl font-bold tracking-tight">
      Welcome, {{ auth.fullName || 'there' }}
    </h1>
    <p class="mt-1.5 text-sm text-muted">
      You are set up as a <span class="font-bold text-ink">{{ roleLabel(role) }}</span>.
      These are the first things to do.
    </p>

    <RaisedSurface class="mt-6 p-5">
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
      <BaseButton variant="brand" :to="`/${role}`">Go to my workspace</BaseButton>
      <BaseButton to="/settings">Open account settings</BaseButton>
    </div>
  </div>
</template>
