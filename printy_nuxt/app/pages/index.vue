<script setup lang="ts">
import { ArrowRight, Check, Circle, CircleDot, Minus, Plus } from 'lucide-vue-next'

const { get } = useApi()

// Sample ticket used by the "Five stages" explainer (content from the
// supplied design file — the landing demonstrates the product with it).
const demoStages = [
  { label: 'Quote', state: 'Done', marker: 'done', open: 'plus' },
  { label: 'Payment', state: 'Done', marker: 'done', open: 'plus' },
  { label: 'Artwork', state: 'Done', marker: 'done', open: 'plus' },
  { label: 'Production', state: 'In progress · 40%', marker: 'active', open: 'minus' },
  { label: 'Delivery', state: 'Not started', marker: 'pending', open: 'plus' },
] as const

const demoActivities = [
  ['Printer accepted assignment', '10:28 AM'],
  ['Production started', '10:30 AM'],
  ['Printing in progress', '11:05 AM'],
  ['Printing completed', '12:20 PM'],
  ['Finishing in progress', '12:40 PM'],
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
      ['Job Tickets completed', stats.value.jobs_completed],
      ['Approved print shops', stats.value.print_shops],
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

    <section class="pb-16" aria-labelledby="stages-title">
      <h2 id="stages-title" class="text-3xl font-semibold tracking-[-.04em] text-ink">Five stages. One Job Ticket.</h2>
      <p class="mt-3 max-w-[720px] text-sm leading-6 text-muted">
        Quote, Payment, Artwork, Production and Delivery are the five stages of every
        ticket. Finishing, quality checks and dispatch live inside them as activities —
        so progress never splinters into separate jobs.
      </p>

      <div class="mt-7 grid gap-4 lg:grid-cols-[1fr_1.3fr]">
        <!-- Demo stage rail -->
        <div class="app-surface p-5">
          <p class="mini-label">Sample Job Ticket · JT-0000-0012</p>
          <ol class="mt-4 flex flex-col gap-2.5">
            <li
              v-for="(stage, index) in demoStages"
              :key="stage.label"
              :class="[
                'flex items-center gap-3 rounded-panel border p-3.5',
                stage.marker === 'active' ? 'border-brand bg-brand-soft' : 'border-line bg-surface-2',
              ]"
            >
              <span
                :class="[
                  'flex h-8 w-8 flex-none items-center justify-center rounded-full text-xs font-bold',
                  stage.marker === 'done' ? 'bg-success text-white' : stage.marker === 'active' ? 'bg-brand text-white' : 'bg-surface-3 text-muted',
                ]"
              >{{ index + 1 }}</span>
              <span class="min-w-0 flex-1">
                <span class="block font-semibold text-ink">{{ stage.label }}</span>
                <span class="text-xs" :class="stage.marker === 'pending' ? 'text-muted' : 'text-ink-2'">{{ stage.state }}</span>
              </span>
              <span class="flex flex-none items-center gap-1.5 text-muted">
                <Check v-if="stage.marker === 'done'" :size="15" class="text-success" />
                <CircleDot v-else-if="stage.marker === 'active'" :size="15" class="text-brand" />
                <Circle v-else :size="15" />
                <Plus v-if="stage.open === 'plus'" :size="14" />
                <Minus v-else :size="14" />
              </span>
            </li>
          </ol>
        </div>

        <!-- Demo stage detail -->
        <div class="paper-sheet p-6">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p class="mini-label">Stage 4 of 5</p>
              <p class="mt-1 text-xl font-bold text-ink">Production</p>
            </div>
            <span class="status status-green">In progress</span>
          </div>
          <p class="mt-1 text-xs text-muted">40% complete</p>

          <dl class="mt-5 grid grid-cols-2 gap-4">
            <div>
              <dt class="mini-label">Time taken</dt>
              <dd class="mt-1 font-semibold text-ink">2h 15m <span class="text-[11px] font-normal text-muted">· as at 12:45 PM</span></dd>
            </div>
            <div>
              <dt class="mini-label">Estimated remaining</dt>
              <dd class="mt-1 font-semibold text-ink">3h 20m <span class="text-[11px] font-normal text-muted">· estimate only</span></dd>
            </div>
            <div>
              <dt class="mini-label">Started</dt>
              <dd class="mt-1 font-semibold text-ink">10:30 AM <span class="text-[11px] font-normal text-muted">· today</span></dd>
            </div>
            <div>
              <dt class="mini-label">Expected completion</dt>
              <dd class="mt-1 font-semibold text-ink">4:05 PM <span class="text-[11px] font-normal text-muted">· estimated, not guaranteed</span></dd>
            </div>
            <div>
              <dt class="mini-label">Responsible</dt>
              <dd class="mt-1 font-semibold text-ink">Rift Digital</dd>
            </div>
            <div>
              <dt class="mini-label">Next activity</dt>
              <dd class="mt-1 font-semibold text-ink">Finishing, then quality check</dd>
            </div>
          </dl>

          <hr class="perforation my-5" />

          <p class="mini-label">Activities inside this stage</p>
          <ul class="mt-3 flex flex-col gap-2">
            <li v-for="[activity, time] in demoActivities" :key="activity" class="flex items-center justify-between gap-3 text-sm">
              <span class="text-ink-2">{{ activity }}</span>
              <span class="tabular-nums text-xs text-muted">{{ time }}</span>
            </li>
          </ul>
        </div>
      </div>

      <!-- Conversation preview -->
      <NuxtLink to="/track" class="app-surface mt-4 flex items-center gap-4 p-5">
        <span class="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-ink text-xs font-bold text-white">MW</span>
        <span class="min-w-0 flex-1">
          <span class="block font-bold text-ink">A real Job Ticket conversation</span>
          <span class="text-xs text-muted">Mwangaza</span>
        </span>
        <ArrowRight :size="16" class="flex-none text-brand" />
      </NuxtLink>
    </section>
  </div>
</template>
