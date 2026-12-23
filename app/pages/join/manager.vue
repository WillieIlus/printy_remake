<script setup lang="ts">
import { ArrowRight } from 'lucide-vue-next'
useHead({ title: 'Become a Printy manager', meta: [{ name: 'description', content: 'Quote print jobs, coordinate production and get paid. Join Printy with your email.' }] })
const email = ref('')
const join = () => navigateTo({ path: '/auth/sign-up', query: { role: 'manager', email: email.value.trim() } })
const steps = [
  ['Join with email', 'Create a free account and confirm your email.'],
  ['Quote the job', 'Buyers and your own clients come to your desk. You send one clear price.'],
  ['Run production', 'Dispatch to a verified print shop and keep the job moving.'],
  ['Get paid', 'Printy holds the payment and releases your payout after the job is ready and checked.'],
]
</script>
<template>
  <PublicShell>
    <div class="mx-auto max-w-[760px]">
      <PageHeader kicker="For print managers" title="Send one clear quote. Run the job. Get paid." subtitle="Printy verifies every print manager before buyers can find them." />
      <form class="app-surface flex flex-col gap-3 p-5 sm:flex-row sm:items-end" @submit.prevent="join">
        <div class="flex-1"><label class="label" for="email">Your email</label><input id="email" v-model="email" type="email" class="field" autocomplete="email" placeholder="you@example.com" required></div>
        <button class="btn btn-primary">Continue with email <ArrowRight :size="15" /></button>
      </form>
      <ol class="mt-6 grid gap-3 sm:grid-cols-2">
        <li v-for="([title, body], i) in steps" :key="title" class="app-surface p-5"><p class="mini-label">Step {{ i + 1 }}</p><h2 class="mt-2 font-bold text-ink">{{ title }}</h2><p class="mt-1 text-sm text-muted">{{ body }}</p></li>
      </ol>
      <p class="mt-6 text-sm text-muted">Already have an account? <NuxtLink to="/auth/sign-in" class="font-semibold text-action underline">Sign in</NuxtLink></p>
    </div>
  </PublicShell>
</template>
