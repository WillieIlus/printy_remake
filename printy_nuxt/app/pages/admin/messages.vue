<script setup lang="ts">
import { onMounted } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseEmptyState from '~/components/ui/BaseEmptyState.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import { useMessagesStore } from '~/stores/messages'
import { formatDateTime } from '~/utils/format'
import type { InboxRow } from '~/stores/messages'

definePageMeta({ layout: 'app', role: 'admin' })

const messages = useMessagesStore()

onMounted(() => messages.fetchTicketThreads())
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold tracking-tight">Messages</h1>
    <p class="mt-1.5 text-sm text-muted">
      Read-only oversight. Ticket conversations are federated per role — open a
      ticket to read its thread.
    </p>

    <div class="mt-6">
      <BaseSkeleton v-if="messages.loading" :lines="6" />
      <BaseErrorState v-else-if="messages.error" :message="messages.error" @retry="messages.fetchTicketThreads()" />
      <BaseEmptyState v-else-if="!messages.inbox.length" title="No ticket threads" message="Threads appear as Job Tickets are created." />
      <ul v-else class="space-y-3">
        <li v-for="row in messages.inbox" :key="`${row.id}-${row.key}`" class="list-none">
          <RaisedSurface class="flex flex-wrap items-center justify-between gap-3 p-4">
            <div class="min-w-0">
              <p class="text-xs font-bold text-brand">{{ row.key }}</p>
              <p class="text-sm font-bold">{{ row.title }}</p>
              <p class="mt-1 text-xs capitalize text-muted">{{ row.snippet }} · {{ formatDateTime(row.received_at) }}</p>
            </div>
            <BaseButton size="sm" variant="ghost" :to="`/admin/tickets/${row.key}`">Open ticket ↗</BaseButton>
          </RaisedSurface>
        </li>
      </ul>
    </div>
  </div>
</template>
