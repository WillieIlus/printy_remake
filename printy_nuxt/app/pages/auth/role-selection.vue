<script setup lang="ts">
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import type { Role } from '~/types'

definePageMeta({ layout: 'auth', public: true })

const roles: Array<{
  key: Role
  title: string
  body: string
  bullets: string[]
  cta: string
}> = [
  {
    key: 'buyer',
    title: 'I need something printed',
    body: 'Send one request, pick a manager and follow a single Job Ticket.',
    bullets: ['Instant estimate', 'M-Pesa, held in custody', 'Track to your door'],
    cta: 'Continue as client',
  },
  {
    key: 'manager',
    title: 'I am a print manager',
    body: 'Source production from shops, set your markup and run the ticket.',
    bullets: ['Buyer requests', 'Shop rate cards', 'Your markup'],
    cta: 'Continue as manager',
  },
  {
    key: 'printer',
    title: 'I run a print shop',
    body: 'Receive assigned jobs, print, finish and dispatch on authorisation.',
    bullets: ['Assigned jobs', 'Production queue', 'Payouts'],
    cta: 'Continue as print partner',
  },
]
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold tracking-tight">Choose how you will use Printy</h1>
    <p class="mt-1.5 text-sm text-muted">
      Your role decides the workspace you see. You can add more later.
    </p>

    <div class="mt-6 space-y-3">
      <NuxtLink
        v-for="role in roles"
        :key="role.key"
        :to="`/auth/register/${role.key}`"
        class="block"
      >
        <RaisedSurface interactive class="flex items-start gap-4 p-4 sm:p-5">
          <span class="neu-inset-sm flex h-11 w-11 shrink-0 items-center justify-center text-lg text-brand">
            {{ role.key === 'buyer' ? '◈' : role.key === 'manager' ? '▣' : '⌂' }}
          </span>
          <span class="min-w-0 flex-1">
            <span class="block text-base font-bold text-ink">{{ role.title }}</span>
            <span class="mt-1 block text-sm text-ink-2">{{ role.body }}</span>
            <span class="mt-2 flex flex-wrap gap-1.5">
              <span
                v-for="bullet in role.bullets"
                :key="bullet"
                class="rounded-chip bg-surface-3 px-2 py-0.5 text-[10.5px] font-semibold text-ink-2"
              >
                {{ bullet }}
              </span>
            </span>
          </span>
          <span class="hidden shrink-0 text-sm font-bold text-brand sm:block">
            {{ role.cta }} →
          </span>
        </RaisedSurface>
      </NuxtLink>
    </div>

    <p class="mt-6 text-center text-sm text-muted">
      Already have an account?
      <NuxtLink to="/auth/sign-in" class="font-bold text-brand hover:underline">Sign in</NuxtLink>
    </p>
  </div>
</template>
