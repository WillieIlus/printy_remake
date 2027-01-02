<script setup lang="ts">
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseInput from '~/components/ui/BaseInput.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import JobTicketStageRail from '~/components/job-ticket/JobTicketStageRail.vue'
import TicketStagePanel from '~/components/job-ticket/TicketStagePanel.vue'
import JobTicketHeader from '~/components/job-ticket/JobTicketHeader.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import { normaliseTicket } from '~/stores/jobs'
import type { JobTicket } from '~/types'

definePageMeta({ layout: 'default', public: true })

const route = useRoute()
// Legacy /track/<CODE> links are redirected by the global middleware to
// /track?code=<CODE>; prefill and run the lookup automatically.
const initialCode = typeof route.query.code === 'string' ? route.query.code.trim() : ''
const code = ref(initialCode)
// Signed-out lookups must prove the job's phone number (backend Law 11):
// GET /track/<code>/?phone=<number on the job>.
const phone = ref(typeof route.query.phone === 'string' ? route.query.phone.trim() : '')
const loading = ref(false)
const error = ref<string | null>(null)
const ticket = ref<JobTicket | null>(null)
const searched = ref(false)

async function search() {
  if (!code.value.trim()) {
    error.value = 'Enter the reference or code from your ticket.'
    return
  }
  loading.value = true
  error.value = null
  ticket.value = null
  searched.value = true
  try {
    const api = useApi()
    const query = phone.value.trim() ? `?phone=${encodeURIComponent(phone.value.trim())}` : ''
    const raw = await api.get<Record<string, unknown>>(
      `/track/${encodeURIComponent(code.value.trim())}/${query}`,
    )
    // Signed-out payloads nest the ticket under `ticket` and carry the job
    // code at top level; signed-in payloads may be the ticket itself.
    const source = ((raw.ticket as Record<string, unknown> | null) ?? raw) as Record<string, unknown>
    const reference = String(source.reference ?? raw.code ?? code.value.trim())
    ticket.value = normaliseTicket({ ...source, reference })
  } catch (err) {
    error.value = (err as { message?: string }).message ?? 'We could not find that ticket.'
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  if (initialCode) void search()
})
</script>

<template>
  <div class="container-page py-10 lg:py-16">
    <div class="mx-auto max-w-3xl">
      <p class="eyebrow">Track a Job Ticket</p>
      <h1 class="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
        Where is my print job?
      </h1>
      <p class="mt-2 text-sm text-ink-2">
        Enter the reference from your receipt or the code your manager sent you.
        No account needed.
      </p>

      <form class="mt-6 flex gap-2" @submit.prevent="search">
        <BaseInput
          v-model="code"
          placeholder="JT-0000-0012 or tracking code"
          label="Ticket reference"
        />
        <BaseButton type="submit" variant="brand" :loading="loading" class="self-end">
          Track
        </BaseButton>
      </form>
      <div class="mt-3 max-w-xs">
        <BaseInput
          v-model="phone"
          type="tel"
          placeholder="07XX XXX XXX"
          label="Phone number on the job (if you are not signed in)"
        />
      </div>

      <BaseErrorState
        v-if="error"
        class="mt-6"
        title="Ticket not found"
        :message="error"
        @retry="search"
      />

      <div v-if="ticket" class="mt-8 space-y-4">
        <JobTicketHeader :ticket="ticket" context="buyer" />
        <RaisedSurface class="p-4 sm:p-5">
          <BaseBadge tone="brand">Live tracking</BaseBadge>
          <div class="mt-4">
            <JobTicketStageRail :ticket="ticket" />

      <TicketStagePanel :ticket="ticket" />
          </div>
        </RaisedSurface>
      </div>
    </div>
  </div>
</template>
