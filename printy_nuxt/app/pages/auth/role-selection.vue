<script setup lang="ts">
import { ArrowRight, ShieldAlert } from 'lucide-vue-next'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import type { Role } from '~/types'

definePageMeta({ layout: 'auth', public: true })

// Screen 17 of the supplied design: three role cards with capability lists.
const roles: Array<{
  key: Role
  letter: string
  eyebrow: string
  title: string
  body: string
  bullets: string[]
  cta: string
  note: string | null
}> = [
  {
    key: 'buyer',
    letter: 'B',
    eyebrow: 'Buyer',
    title: 'I need printing',
    body: 'Order business cards, flyers, banners, stationery and other print products.',
    bullets: [
      'Request printing.',
      'Receive and compare quotations.',
      'Approve artwork.',
      'Pay securely.',
      'Track production and delivery.',
      'Chat with your print manager.',
    ],
    cta: 'Continue as Buyer',
    note: null,
  },
  {
    key: 'manager',
    letter: 'M',
    eyebrow: 'Manager',
    title: 'I manage print orders',
    body: 'Manage customers, prepare quotations and coordinate printing through verified print shops.',
    bullets: [
      'Receive customer requests.',
      'Prepare and send quotations.',
      'Select printing partners.',
      'Manage customer relationships.',
      'Coordinate production and quality checks.',
      'Authorise dispatch.',
      'Earn from managed print orders.',
    ],
    cta: 'Continue as Manager',
    note: 'Verification required before activation.',
  },
  {
    key: 'printer',
    letter: 'P',
    eyebrow: 'Printer',
    title: 'I provide printing services',
    body: 'Receive assigned print work and manage production through Printy.',
    bullets: [
      'Receive assigned work.',
      'Review specifications and artwork.',
      'Accept production assignments.',
      'Update production progress.',
      'Submit work for quality checks.',
      'Dispatch after authorisation.',
    ],
    cta: 'Continue as Printer',
    note: 'Shop verification required before assignments.',
  },
]
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <p class="kicker">Create account</p>
    <h1 class="page-title mt-2">Create your Printy account</h1>
    <p class="page-subtitle">Choose how you want to use Printy.</p>

    <div class="mt-7 space-y-4">
      <RaisedSurface v-for="role in roles" :key="role.key" class="p-5">
        <div class="flex items-start gap-4">
          <span
            class="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-ink text-sm font-bold text-white"
            aria-hidden="true"
          >{{ role.letter }}</span>
          <div class="min-w-0 flex-1">
            <p class="mini-label">{{ role.eyebrow }}</p>
            <p class="mt-0.5 text-lg font-bold text-ink">{{ role.title }}</p>
            <p class="mt-1 text-sm leading-6 text-ink-2">{{ role.body }}</p>

            <ul class="mt-3 flex flex-col gap-1.5">
              <li v-for="bullet in role.bullets" :key="bullet" class="flex items-start gap-2 text-sm text-ink-2">
                <ArrowRight :size="14" class="mt-1 flex-none text-brand" aria-hidden="true" />
                {{ bullet }}
              </li>
            </ul>

            <p
              v-if="role.note"
              class="mt-3 flex items-center gap-1.5 text-xs font-semibold text-warning"
            >
              <ShieldAlert :size="14" class="flex-none" />
              {{ role.note }}
            </p>

            <BaseButton
              class="mt-4"
              variant="brand"
              block
              :to="`/auth/register/${role.key}`"
            >
              {{ role.cta }} <ArrowRight :size="15" />
            </BaseButton>
          </div>
        </div>
      </RaisedSurface>
    </div>

    <p class="mt-6 text-xs text-muted">
      By creating an account you agree to Printy's
      <NuxtLink to="/terms" class="font-semibold text-brand hover:text-brand-2">Terms</NuxtLink>
      and
      <NuxtLink to="/privacy" class="font-semibold text-brand hover:text-brand-2">Privacy Policy</NuxtLink>.
      Already have an account?
      <NuxtLink to="/auth/sign-in" class="font-semibold text-brand hover:text-brand-2">Sign in</NuxtLink>
    </p>
  </div>
</template>
