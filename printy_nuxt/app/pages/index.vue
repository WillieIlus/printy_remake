<script setup lang="ts">
import { ArrowRight, Check, Circle, CircleDot, Minus, Paperclip, Plus } from 'lucide-vue-next'

const { get } = useApi()

// "Five stages" explainer — exact content from the design file (screen 04,
// public landing). The sample ticket JT-0000-0012 demonstrates the product.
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

const demoMessages: Array<{
  from: 'manager' | 'buyer' | 'event'
  text: string
  time?: string
  seen?: boolean
}> = [
  { from: 'manager', text: 'Hello Mwangaza. I have reviewed your request and am preparing the quotation.', time: '9:12 AM' },
  { from: 'event', text: 'Quote updated · JT-0000-0012' },
  { from: 'buyer', text: 'Can you confirm whether the cards will have matt lamination?', time: '9:18 AM', seen: true },
  { from: 'manager', text: 'Yes — matt lamination is included. The proof is on its way.', time: '9:21 AM' },
  { from: 'event', text: 'Payment confirmed · KES 5,909' },
]

const stageCards = [
  { n: '1', title: 'Quote', body: 'Your print manager confirms the final price and timing on your Job Ticket.' },
  { n: '2', title: 'Payment', body: 'Pay the accepted amount with M-Pesa. Printy holds it in custody.' },
  { n: '3', title: 'Artwork', body: 'Upload your file, preview the proof and approve it — in the same ticket.' },
  { n: '4', title: 'Production', body: 'Printing, finishing and quality checks, coordinated by your manager.' },
  { n: '5', title: 'Delivery', body: 'Track dispatch and confirm receipt with your private code.' },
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
    <!-- Hero (design screen 04) -->
    <section class="py-12 sm:py-20">
      <h1 class="max-w-[760px] text-[clamp(2.6rem,6vw,4.6rem)] font-semibold leading-[1.02] tracking-[-.03em] text-ink">
        One ticket. From quote to&nbsp;doorstep.
      </h1>
      <p class="mt-6 max-w-[640px] text-base leading-7 text-muted sm:text-lg">
        Send one request and follow the same Job Ticket through payment, artwork,
        production and delivery. One conversation, one reference, five clear
        stages — and a manager who answers.
      </p>
      <div class="mt-8 flex flex-wrap gap-3">
        <NuxtLink to="/calculator" class="btn btn-primary btn-cta">Start a Job Ticket <ArrowRight :size="16" /></NuxtLink>
        <NuxtLink to="/track" class="btn btn-secondary btn-cta">Track a ticket</NuxtLink>
      </div>
      <dl v-if="counters.length" class="mt-8 flex flex-wrap gap-x-8 gap-y-3" aria-label="Printy in numbers">
        <div v-for="[label, count] in counters" :key="label">
          <dt class="text-xs text-muted">{{ label }}</dt>
          <dd class="mt-1 text-xl font-semibold tabular-nums text-ink">{{ Number(count).toLocaleString('en-KE') }}</dd>
        </div>
      </dl>
    </section>

    <!-- Five stages. One Job Ticket. (design screen 04, per supplied screenshot) -->
    <section class="pb-16" aria-labelledby="stages-title">
      <h2 id="stages-title" class="max-w-[720px] text-3xl font-semibold tracking-[-.04em] text-ink">
        Five stages. One Job Ticket.
      </h2>
      <p class="mt-3 max-w-[760px] text-sm leading-6 text-muted">
        Quote, Payment, Artwork, Production and Delivery are the five stages of every
        ticket. Finishing, quality checks and dispatch live inside them as activities —
        so progress never splinters into separate jobs.
      </p>

      <!-- Stage rail -->
      <ol class="mt-8 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        <li
          v-for="(stage, index) in demoStages"
          :key="stage.label"
          :class="[
            'flex items-center gap-2.5 rounded-card border p-3',
            stage.marker === 'active' ? 'border-brand bg-brand text-white shadow-none' : 'border-line bg-surface',
          ]"
        >
          <span
            :class="[
              'flex h-7 w-7 flex-none items-center justify-center rounded-full text-xs font-bold',
              stage.marker === 'done' ? 'bg-success text-white' : stage.marker === 'active' ? 'bg-white/25 text-white' : 'bg-surface-3 text-muted',
            ]"
          >{{ index + 1 }}</span>
          <span class="min-w-0 flex-1">
            <span class="block truncate text-sm font-bold" :class="stage.marker === 'active' ? 'text-white' : 'text-ink'">{{ stage.label }}</span>
            <span class="block truncate text-[11px]" :class="stage.marker === 'active' ? 'text-white/85' : stage.marker === 'pending' ? 'text-muted' : 'text-ink-2'">{{ stage.state }}</span>
          </span>
          <span class="flex flex-none items-center gap-1" :class="stage.marker === 'active' ? 'text-white' : 'text-muted'">
            <Check v-if="stage.marker === 'done'" :size="14" class="text-success" />
            <CircleDot v-else-if="stage.marker === 'active'" :size="13" />
            <Circle v-else :size="13" />
            <Plus v-if="stage.open === 'plus'" :size="13" />
            <Minus v-else :size="13" />
          </span>
        </li>
      </ol>

      <div class="mt-4 grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <!-- Stage detail panel -->
        <article class="paper-sheet p-6">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p class="mini-label">Stage 4 of 5</p>
              <p class="mt-1 text-2xl font-bold text-ink">Production</p>
            </div>
            <span class="status status-green">In progress</span>
          </div>

          <div class="mt-3 flex items-center gap-3">
            <div class="h-2 flex-1 overflow-hidden rounded-full bg-surface-2" role="presentation">
              <div class="h-full w-[40%] rounded-full bg-brand" />
            </div>
            <span class="text-sm font-bold tabular-nums text-brand">40% complete</span>
          </div>

          <dl class="mt-6 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
            <div>
              <dt class="mini-label">Time taken</dt>
              <dd class="mt-1 font-bold text-ink">2h 15m</dd>
              <dd class="text-[11px] text-muted">As at 12:45 PM</dd>
            </div>
            <div>
              <dt class="mini-label">Estimated remaining</dt>
              <dd class="mt-1 font-bold text-ink">3h 20m</dd>
              <dd class="text-[11px] text-muted">Estimate only</dd>
            </div>
            <div>
              <dt class="mini-label">Started</dt>
              <dd class="mt-1 font-bold text-ink">10:30 AM</dd>
              <dd class="text-[11px] text-muted">Today</dd>
            </div>
            <div>
              <dt class="mini-label">Expected completion</dt>
              <dd class="mt-1 font-bold text-ink">4:05 PM</dd>
              <dd class="text-[11px] text-muted">Estimated, not guaranteed</dd>
            </div>
          </dl>

          <dl class="mt-5 grid grid-cols-1 gap-4 border-t border-line pt-5 sm:grid-cols-3">
            <div>
              <dt class="mini-label">Responsible</dt>
              <dd class="mt-1 text-sm font-bold text-ink">Rift Digital</dd>
            </div>
            <div>
              <dt class="mini-label">Next activity</dt>
              <dd class="mt-1 text-sm font-bold text-ink">Finishing, then quality check</dd>
            </div>
            <div>
              <dt class="mini-label">Current activity</dt>
              <dd class="mt-1 text-sm font-bold text-brand">Printing</dd>
            </div>
          </dl>

          <hr class="perforation my-5" />

          <p class="mini-label">Activities inside this stage</p>
          <ul class="mt-3 flex flex-col gap-2">
            <li v-for="[activity, time] in demoActivities" :key="activity" class="flex items-center justify-between gap-3 text-sm">
              <span class="flex items-center gap-2 text-ink-2">
                <span class="h-1.5 w-1.5 flex-none rounded-full bg-brand/70" aria-hidden="true" />
                {{ activity }}
              </span>
              <span class="tabular-nums text-xs text-muted">{{ time }}</span>
            </li>
          </ul>
        </article>

        <!-- Conversation card -->
        <aside class="paper-sheet flex flex-col p-6" aria-label="A real Job Ticket conversation">
          <p class="text-base font-bold text-ink">A real Job Ticket conversation</p>
          <div class="mt-4 flex items-center gap-3 border-b border-line pb-4">
            <span class="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-ink text-[11px] font-bold text-white">MW</span>
            <div class="min-w-0 flex-1">
              <p class="text-sm font-bold text-ink">Mwangaza</p>
              <p class="text-[11px] text-muted">JT-0000-0012 · Business Cards</p>
            </div>
            <span class="flex flex-none items-center gap-1.5 text-[11px] font-semibold text-success">
              <span class="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" /> Online
            </span>
          </div>
          <p class="mt-3 text-[11px] text-muted">Amina Otieno · Print Manager</p>

          <div class="mt-3 flex min-h-0 flex-1 flex-col gap-2.5">
            <template v-for="(message, index) in demoMessages" :key="index">
              <p
                v-if="message.from === 'event'"
                class="self-center rounded-full bg-surface-2 px-3 py-1 text-[11px] font-semibold text-ink-2"
              >{{ message.text }}</p>
              <div v-else :class="message.from === 'buyer' ? 'self-end items-end' : 'self-start items-start'" class="flex max-w-[92%] flex-col gap-0.5">
                <p
                  :class="message.from === 'buyer'
                    ? 'rounded-xl rounded-br-sm bg-brand px-3.5 py-2 text-sm leading-5 text-white'
                    : 'rounded-xl rounded-bl-sm bg-surface-2 px-3.5 py-2 text-sm leading-5 text-ink-2'"
                >{{ message.text }}</p>
                <span class="text-[10px] tabular-nums text-muted">
                  {{ message.time }}<template v-if="message.seen"> · ✓✓ Seen</template>
                </span>
              </div>
            </template>
          </div>

          <div class="mt-4 flex items-center gap-2 rounded-card border border-line bg-surface-2 px-3 py-2 text-muted">
            <Paperclip :size="15" class="flex-none" />
            <span class="min-w-0 flex-1 truncate text-xs">Write a message about this job…</span>
            <span class="flex flex-none items-center gap-1 rounded-full bg-brand px-3 py-1 text-xs font-bold text-white">Send</span>
          </div>
          <NuxtLink to="/track" class="mt-3 text-center text-[11px] font-semibold text-brand hover:text-brand-2">
            This is a sample — track your own Job Ticket →
          </NuxtLink>
        </aside>
      </div>

      <!-- One Job Ticket from request to handover. -->
      <div class="mt-14">
        <h2 class="max-w-[720px] text-2xl font-semibold tracking-[-.03em] text-ink">
          One Job Ticket from request to handover.
        </h2>
        <p class="mt-2 max-w-[680px] text-sm leading-6 text-muted">
          Your quote, payment, artwork, production and delivery — all connected in one
          Job Ticket.
        </p>
        <ol class="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <li v-for="card in stageCards" :key="card.n" class="rounded-card border border-line bg-surface p-4">
            <span class="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">{{ card.n }}</span>
            <p class="mt-3 font-bold text-ink">{{ card.title }}</p>
            <p class="mt-1 text-xs leading-5 text-ink-2">{{ card.body }}</p>
          </li>
        </ol>
      </div>

      <!-- Partner CTA banner -->
      <div class="mt-10 flex flex-col items-start justify-between gap-5 rounded-panel bg-ink p-7 text-white sm:flex-row sm:items-center sm:p-8">
        <div>
          <h2 class="text-xl font-bold tracking-[-.02em] sm:text-2xl">
            Do you print, or manage print jobs on Job Tickets?
          </h2>
          <p class="mt-2 max-w-[560px] text-sm text-white/70">
            Create a manager or printer account. Printy checks each one before buyers
            can see them.
          </p>
        </div>
        <NuxtLink to="/auth/role-selection" class="btn btn-primary btn-cta flex-none">
          Join Printy <ArrowRight :size="16" />
        </NuxtLink>
      </div>
    </section>
  </div>
</template>
