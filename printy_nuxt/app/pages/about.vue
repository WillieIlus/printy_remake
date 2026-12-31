<script setup lang="ts">
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'

definePageMeta({ layout: 'default', public: true })

const principles = [
  {
    title: 'Quote-first, job-second',
    body: 'A Job Ticket exists from the first request, but production starts only after the client pays and artwork is approved. Price, due date and speed lock together at acceptance.',
  },
  {
    title: 'One ticket, five stages',
    body: 'Quote, Payment, Artwork, Production and Delivery. Finishing, quality checks and dispatch are activities inside those stages, not separate jobs.',
  },
  {
    title: 'A manager in the middle',
    body: 'Buyers get one accountable person. Shops get clear, authorised work. Money is held in custody by Printy until the buyer confirms receipt.',
  },
]
</script>

<template>
  <div class="container-page py-12 lg:py-20">
    <p class="eyebrow">About Printy</p>
    <h1 class="mt-1 max-w-3xl text-3xl font-bold tracking-tight">
      Managed printing in Kenya, built around one Job Ticket.
    </h1>
    <p class="mt-4 max-w-3xl text-base text-ink-2">
      Printy connects four parties that would otherwise never transact: a client
      who needs something printed, a print manager who runs the job, a shop that
      produces it, and Printy, which owns the fee policy, disputes and payouts.
    </p>

    <div class="mt-10 grid gap-4 lg:grid-cols-3">
      <RaisedSurface v-for="item in principles" :key="item.title" class="p-5">
        <BaseBadge tone="brand">Principle</BaseBadge>
        <h2 class="mt-3 text-base font-bold">{{ item.title }}</h2>
        <p class="mt-2 text-sm text-ink-2">{{ item.body }}</p>
      </RaisedSurface>
    </div>
  </div>
</template>
