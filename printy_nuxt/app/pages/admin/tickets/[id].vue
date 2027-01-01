<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import JobTicketHeader from '~/components/job-ticket/JobTicketHeader.vue'
import JobTicketStageRail from '~/components/job-ticket/JobTicketStageRail.vue'
import TicketStagePanel from '~/components/job-ticket/TicketStagePanel.vue'
import JobTicketTimeline from '~/components/job-ticket/JobTicketTimeline.vue'
import DeliveryTracker from '~/components/artwork/DeliveryTracker.vue'
import StatusBadge from '~/components/shared/StatusBadge.vue'
import { useJobsStore } from '~/stores/jobs'

definePageMeta({ layout: 'app', role: 'admin' })

const route = useRoute()
const reference = computed(() => String(route.params.id ?? ''))
const jobs = useJobsStore()
const ticket = computed(() => jobs.current)

async function load() {
  await jobs.fetchByReference(reference.value)
}

onMounted(load)
watch(reference, load)
</script>

<template>
  <div>
    <div class="mb-4">
      <NuxtLink to="/admin/tickets" class="text-xs font-semibold text-muted hover:text-brand">
        ← Back to tickets
      </NuxtLink>
    </div>

    <BaseSkeleton v-if="jobs.loadingCurrent" :lines="8" />
    <BaseErrorState
      v-else-if="jobs.error"
      :title="'Ticket unavailable'"
      :message="jobs.error"
      @retry="load"
    />

    <div v-else-if="ticket" class="space-y-4">
      <JobTicketHeader :ticket="ticket" context="admin" />
      <JobTicketStageRail :ticket="ticket" />

      <TicketStagePanel :ticket="ticket" />

      <div class="grid gap-4 lg:grid-cols-2">
        <RaisedSurface class="p-4 sm:p-5">
          <p class="label-caps mb-3">Actors and money</p>
          <dl class="space-y-2 text-sm">
            <div class="flex justify-between"><dt class="text-muted">Buyer</dt><dd class="font-bold">{{ ticket.buyer?.first_name }} {{ ticket.buyer?.last_name }}</dd></div>
            <div class="flex justify-between"><dt class="text-muted">Manager</dt><dd class="font-bold">{{ ticket.manager?.first_name ?? '—' }} {{ ticket.manager?.last_name ?? '' }}</dd></div>
            <div class="flex justify-between"><dt class="text-muted">Printer</dt><dd class="font-bold">{{ ticket.printer?.shop_name ?? ticket.printer?.first_name ?? 'Not assigned' }}</dd></div>
            <div v-if="ticket.quote" class="flex justify-between"><dt class="text-muted">Client total</dt><dd class="font-bold">{{ ticket.quote.financials.client_total }} KES</dd></div>
            <div v-if="ticket.payment" class="flex justify-between"><dt class="text-muted">Payment</dt><dd><StatusBadge :status="ticket.payment.status" /></dd></div>
          </dl>
        </RaisedSurface>

        <RaisedSurface class="p-4 sm:p-5">
          <p class="label-caps mb-3">Delivery</p>
          <DeliveryTracker :ticket="ticket" />
        </RaisedSurface>
      </div>

      <RaisedSurface class="p-4 sm:p-5">
        <p class="label-caps mb-3">Full history</p>
        <JobTicketTimeline :events="jobs.events" />
      </RaisedSurface>
    </div>
  </div>
</template>
