<script setup lang="ts">
import { ArrowRight, FileText, History, Layers3, PackageCheck, Scale, ShieldCheck } from 'lucide-vue-next'

const { get } = useApi()

const steps = [
  ['Request', 'Share your requirements and see an instant estimate.', '/calculator'],
  ['Quote', 'Your print manager confirms the price and timing.', '/buyer/jobs'],
  ['Artwork', 'Upload your file and get clear review notes.', '/buyer/jobs'],
  ['Pay', 'Pay the accepted amount with M-Pesa — Printy holds it until the job is completed.', '/buyer/jobs'],
  ['Production', 'Your manager coordinates printing and quality checks.', '/buyer/jobs'],
  ['Delivery', 'Track the order and confirm handover with your code.', '/track'],
] as const

const points = [
  [FileText, 'A quote you can understand', 'Review the job specification, final price and what to do next.', '/calculator'],
  [Layers3, 'A manager in your corner', 'One person coordinates the work between your request and production.', '/about'],
  [PackageCheck, 'Progress with context', 'Know what stage your job is in and who is taking the next step.', '/track'],
] as const

const trust = [
  [ShieldCheck, 'Held in custody by Printy', 'Pay with M-Pesa and Printy holds the money — it is not released automatically. Payouts go out only after the job is completed and payment is confirmed, or after a dispute is decided.'],
  [Scale, 'Disputes, decided fairly', 'If anything goes wrong, open a dispute from your job. Production and payouts pause while Printy reviews the job and decides how it continues.'],
  [History, 'Your full job history', 'Every quote, payment, message and handover stays in your account, with job codes and dates, so you can check what was agreed.'],
] as const

// Counts come from the API and are shown only when they are above zero, so
// the page never shows an empty or invented number.
type PublicStats = { print_managers: number; print_shops: number; jobs_completed: number }
const stats = ref<PublicStats | null>(null)
onMounted(async () => {
  try {
    stats.value = await get<PublicStats>('public/stats/')
  } catch {
    stats.value = null
  }
})
const counters = computed(() => {
  if (!stats.value) return []
  return (
    [
      ['Managed jobs completed', stats.value.jobs_completed],
      ['Approved print shops', stats.value.print_shops],
      ['Featured print managers', stats.value.print_managers],
    ] as const
  ).filter(([, count]) => Number(count) > 0)
})
</script>

<template>
  <div>
    <section class="py-10 sm:py-20">
      <p class="kicker">Managed printing in Kenya</p>
      <h1 class="mt-5 text-[clamp(3rem,7.5vw,6rem)] font-semibold leading-[.98] tracking-[-.03em] text-ink">Where's my job?<br>
        <span class="relative inline-block whitespace-nowrap text-logo">
          Never call again.
          <svg class="absolute -bottom-3 left-0 h-3 w-full text-logo sm:-bottom-4 sm:h-4" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true"><path d="M2 8 C 60 3, 140 10, 198 5" stroke="currentColor" stroke-width="4" fill="none" stroke-linecap="round" /></svg>
        </span>
      </h1>
      <p class="mt-8 max-w-[560px] text-base leading-7 text-muted sm:text-lg">
        Get a clear quotation, work with a dedicated print manager and follow your
        order from requirements to handover. Printy holds your payment in custody
        and releases payouts only after the job is completed, or a dispute is decided.
      </p>
      <div class="mt-8 flex flex-wrap gap-3">
        <NuxtLink to="/calculator" class="btn btn-primary btn-cta">Get an instant price <ArrowRight :size="16" /></NuxtLink>
        <NuxtLink to="/track" class="btn btn-secondary btn-cta">Track an order</NuxtLink>
      </div>
      <dl v-if="counters.length" class="mt-8 flex flex-wrap gap-x-8 gap-y-3" aria-label="Printy in numbers">
        <div v-for="[label, count] in counters" :key="label">
          <dt class="text-xs text-muted">{{ label }}</dt>
          <dd class="mt-1 text-xl font-semibold tabular-nums text-ink">{{ Number(count).toLocaleString('en-KE') }}</dd>
        </div>
      </dl>
    </section>

    <section class="grid gap-3 sm:grid-cols-3">
      <NuxtLink v-for="[icon, title, text, to] in points" :key="title" :to="to" class="app-surface p-5">
        <component :is="icon" :size="18" class="text-brand" />
        <p class="mt-3 font-semibold text-ink">{{ title }}</p>
        <p class="mt-1 text-xs leading-5 text-muted">{{ text }}</p>
      </NuxtLink>
    </section>

    <section class="py-14" aria-labelledby="trust-title">
      <p class="kicker">Payments and disputes</p>
      <h2 id="trust-title" class="mt-2 text-3xl font-semibold tracking-[-.04em] text-ink">How your money is handled</h2>
      <ul class="mt-7 grid gap-3 sm:grid-cols-3">
        <li v-for="[icon, title, text] in trust" :key="title" class="app-surface p-5">
          <component :is="icon" :size="18" class="text-brand" />
          <p class="mt-3 font-semibold text-ink">{{ title }}</p>
          <p class="mt-1 text-xs leading-5 text-muted">{{ text }}</p>
        </li>
      </ul>
    </section>

    <section class="py-14">
      <h2 class="text-3xl font-semibold tracking-[-.04em] text-ink">From first brief to final handover.</h2>
      <ol class="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <li v-for="([title, text, to], index) in steps" :key="title">
          <NuxtLink :to="to" class="app-surface flex h-full gap-4 p-4">
            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">{{ index + 1 }}</span>
            <div>
              <h3 class="font-semibold text-ink">{{ title }}</h3>
              <p class="mt-1 text-xs leading-5 text-muted">{{ text }}</p>
            </div>
          </NuxtLink>
        </li>
      </ol>
    </section>

    <section class="rounded-2xl bg-ink p-7 text-white sm:flex sm:items-center sm:justify-between sm:gap-5">
      <div>
        <h2 class="text-xl font-semibold">Do you print, or manage print jobs?</h2>
        <p class="mt-2 text-sm text-white/65">Create a manager or printer account. Printy checks each one before buyers can see them.</p>
      </div>
      <NuxtLink to="/auth/role-selection" class="btn btn-secondary mt-4 sm:mt-0">Join Printy <ArrowRight :size="15" /></NuxtLink>
    </section>
  </div>
</template>
