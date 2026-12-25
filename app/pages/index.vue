<script setup lang="ts">
import { ArrowRight, FileText, Layers3, PackageCheck } from 'lucide-vue-next'
const steps = [
  ['Request', 'Share your requirements and see an instant estimate.', '/quote'],
  ['Quote', 'Your print manager confirms the price and timing.', '/buyer/quotes'],
  ['Artwork', 'Upload your file and get clear review notes.', '/buyer/quotes'],
  ['Pay', 'Pay the accepted amount with M-Pesa.', '/buyer/quotes'],
  ['Production', 'Your manager coordinates printing and quality checks.', '/buyer/jobs'],
  ['Delivery', 'Track the order and confirm handover with your code.', '/track'],
]
const points = [
  [FileText, 'A quote you can understand', 'Review the job specification, final price and what to do next.', '/quote'],
  [Layers3, 'A manager in your corner', 'One person coordinates the work between your request and production.', '/about'],
  [PackageCheck, 'Progress with context', 'Know what stage your job is in and who is taking the next step.', '/track'],
] as const
</script>
<template>
  <PublicShell>
    <section class="py-10 sm:py-20">
      <p class="kicker">Managed printing in Kenya</p>
      <h1 class="mt-5 text-[clamp(3rem,7.5vw,6rem)] font-semibold leading-[.98] tracking-[-.03em] text-ink">Where's my job?<br>
        <span class="relative inline-block whitespace-nowrap text-logo">
          Never call.
          <svg class="absolute -bottom-3 left-0 h-3 w-full text-logo sm:-bottom-4 sm:h-4" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true"><path d="M2 8 C 60 3, 140 10, 198 5" stroke="currentColor" stroke-width="4" fill="none" stroke-linecap="round" /></svg>
        </span>
      </h1>
      <p class="mt-8 max-w-[560px] text-base leading-7 text-muted sm:text-lg">Get a clear quotation, work with a dedicated print manager and follow your order from requirements to handover.</p>
      <h1 class="mt-5 text-[clamp(3rem,7.5vw,6rem)] font-bold leading-[.97] tracking-[-.03em] text-ink">Where's my job?
  <span class="relative inline-block">Never call again
    <svg class="absolute -bottom-2 left-0 w-full" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true"><path d="M2 8 C 60 3, 140 10, 198 5" stroke="var(--color-action)" stroke-width="4" fill="none" stroke-linecap="round" /></svg>
  </span>.
</h1>
      <p class="mt-6 max-w-[560px] text-base leading-7 text-muted sm:text-lg">Get a clear quotation, work with a dedicated print manager and follow your order from requirements to handover.</p>
      <div class="mt-8 flex flex-wrap gap-3">
        <NuxtLink to="/quote" class="btn btn-primary btn-cta">Get an instant price <ArrowRight :size="16" /></NuxtLink>
        <NuxtLink to="/track" class="btn btn-secondary btn-cta">Track an order</NuxtLink>
      </div>
    </section>
    <section class="grid gap-3 sm:grid-cols-3">
      <NuxtLink v-for="[icon, title, text, to] in points" :key="title" :to="to" class="app-surface p-5"><component :is="icon" :size="18" class="text-action" /><p class="mt-3 font-semibold text-ink">{{ title }}</p><p class="mt-1 text-xs leading-5 text-muted">{{ text }}</p></NuxtLink>
    </section>
    <section class="py-14">
      <h2 class="text-3xl font-semibold tracking-[-.04em] text-ink">From first brief to final handover.</h2>
      <ol class="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <li v-for="([title, text, to], index) in steps" :key="title"><NuxtLink :to="to" class="app-surface flex h-full gap-4 p-4"><span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">{{ index + 1 }}</span><div><h3 class="font-semibold text-ink">{{ title }}</h3><p class="mt-1 text-xs leading-5 text-muted">{{ text }}</p></div></NuxtLink></li>
      </ol>
    </section>
    <section class="rounded-2xl bg-ink p-7 text-white sm:flex sm:items-center sm:justify-between sm:gap-5">
      <div><h2 class="text-xl font-semibold">Do you print, or manage print jobs?</h2><p class="mt-2 text-sm text-white/65">Create a manager or printer account.</p></div>
      <NuxtLink to="/auth/sign-up" class="btn btn-secondary mt-4 sm:mt-0">Join Printy <ArrowRight :size="15" /></NuxtLink>
    </section>
  </PublicShell>
</template>
