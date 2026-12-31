<script setup lang="ts">
import { STAGE_LABELS } from '~/utils/stages'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import InsetSurface from '~/components/ui/InsetSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import BaseAvatar from '~/components/ui/BaseAvatar.vue'
import DashboardSummary from '~/components/shared/DashboardSummary.vue'

definePageMeta({ layout: 'default', public: true })

const stages = ['quote', 'payment', 'artwork', 'production', 'delivery'] as const
const stats = [
  { label: 'Job Tickets completed', value: 17 },
  { label: 'Approved print shops', value: 1 },
  { label: 'Five stages', value: 5, hint: 'One Job Ticket' },
  { label: 'Average turnaround', value: '2 days' },
]

const features = [
  {
    title: 'Quote',
    body: 'Your print manager confirms the final price and timing on your Job Ticket.',
  },
  {
    title: 'Payment',
    body: 'Pay the accepted amount with M-Pesa. Printy holds it in custody.',
  },
  {
    title: 'Artwork',
    body: 'Upload your file, preview the proof and approve it — in the same ticket.',
  },
  {
    title: 'Production',
    body: 'The shop prints, finishes and quality-checks, all recorded on the ticket.',
  },
  {
    title: 'Delivery',
    body: 'Dispatch is authorised by your manager; you confirm receipt at handover.',
  },
]
</script>

<template>
  <div>
    <!-- Hero -->
    <section class="container-page grid gap-10 py-12 lg:grid-cols-[1.1fr_1fr] lg:py-20">
      <div>
        <p class="eyebrow">Managed printing in Kenya</p>
        <h1 class="mt-3 text-2xl font-bold leading-tight tracking-tight sm:text-4xl">
          One ticket. From quote to doorstep.
        </h1>
        <p class="mt-4 max-w-xl text-base text-ink-2">
          Send one request and follow the same Job Ticket through payment,
          artwork, production and delivery. One conversation, one reference, five
          clear stages — and a manager who answers.
        </p>
        <div class="mt-6 flex flex-wrap gap-3">
          <BaseButton variant="brand" size="lg" to="/calculator">
            Start a Job Ticket
          </BaseButton>
          <BaseButton size="lg" to="/track">Track a ticket</BaseButton>
        </div>
        <div class="mt-8">
          <DashboardSummary :items="stats" />
        </div>
      </div>

      <RaisedSurface class="p-5">
        <p class="label-caps mb-3">Five stages. One Job Ticket.</p>
        <ol class="space-y-3">
          <li
            v-for="(stage, index) in stages"
            :key="stage"
            class="neu-inset-sm flex items-center gap-3 p-3"
          >
            <span class="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">
              {{ index + 1 }}
            </span>
            <div class="flex-1">
              <p class="text-sm font-bold text-ink">{{ STAGE_LABELS[stage] }}</p>
              <p class="text-xs text-muted">{{ features[index]?.body }}</p>
            </div>
            <span class="text-success">✓</span>
          </li>
        </ol>
        <p class="mt-4 text-xs text-muted">
          Finishing, quality checks and dispatch live inside these stages as
          activities — progress never splinters into separate jobs.
        </p>
      </RaisedSurface>
    </section>

    <!-- Conversation preview -->
    <section class="container-page pb-16">
      <RaisedSurface class="p-5 sm:p-8">
        <div class="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <p class="eyebrow">One conversation</p>
            <h2 class="mt-2 text-xl font-bold">A real Job Ticket conversation</h2>
            <p class="mt-3 text-sm text-ink-2">
              Every change of price, payment, artwork, production and delivery is
              written to the same thread. You always know who did what, and when.
            </p>
            <div class="mt-4 flex flex-wrap gap-2">
              <BaseBadge tone="brand">JT-0000-0012</BaseBadge>
              <BaseBadge>Business Cards</BaseBadge>
              <BaseBadge tone="success">Online</BaseBadge>
            </div>
          </div>
          <InsetSurface class="space-y-4 p-4">
            <div class="flex items-start gap-3">
              <BaseAvatar name="Amina Otieno" size="sm" />
              <div class="neu-raised-sm max-w-[80%] rounded-control p-3">
                <p class="text-[11px] font-bold text-ink">Amina · Print Manager</p>
                <p class="mt-1 text-sm">Hello Mwangaza. I have reviewed your request and am preparing the quotation.</p>
                <p class="mt-1 text-[10.5px] text-muted">9:12 AM</p>
              </div>
            </div>
            <div class="flex items-start justify-end gap-3">
              <div class="neu-inset max-w-[80%] rounded-control p-3">
                <p class="text-[11px] font-bold text-ink">Mwangaza</p>
                <p class="mt-1 text-sm">Can you confirm whether the cards will have matt lamination?</p>
                <p class="mt-1 text-[10.5px] text-muted">9:18 AM · ✓✓ Seen</p>
              </div>
            </div>
            <div class="flex items-start gap-3">
              <BaseAvatar name="Amina Otieno" size="sm" />
              <div class="neu-raised-sm max-w-[80%] rounded-control p-3">
                <p class="text-[11px] font-bold text-ink">Amina · Print Manager</p>
                <p class="mt-1 text-sm">Yes — matt lamination is included. The proof is on its way.</p>
                <p class="mt-1 text-[10.5px] text-muted">9:21 AM</p>
              </div>
            </div>
          </InsetSurface>
        </div>
      </RaisedSurface>
    </section>

    <!-- Feature grid -->
    <section class="container-page pb-20">
      <h2 class="text-center text-2xl font-bold">One Job Ticket from request to handover</h2>
      <p class="mx-auto mt-2 max-w-2xl text-center text-sm text-ink-2">
        Your quote, payment, artwork, production and delivery — all connected in
        one Job Ticket.
      </p>
      <div class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <RaisedSurface v-for="(feature, index) in features" :key="feature.title" class="p-4">
          <span class="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
            {{ index + 1 }}
          </span>
          <h3 class="mt-3 text-sm font-bold">{{ feature.title }}</h3>
          <p class="mt-1.5 text-xs text-muted">{{ feature.body }}</p>
        </RaisedSurface>
      </div>
    </section>
  </div>
</template>
