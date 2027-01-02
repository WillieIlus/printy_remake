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

definePageMeta({ layout: 'app', role: 'buyer' })

const messages = useMessagesStore()

onMounted(() => messages.fetchInbox('buyer'))

function open(row: InboxRow) {
  void messages.markRead(row)
}
</script>

<template>
  <div>
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">Messages</h1>
        <p class="mt-1.5 text-sm text-muted">
          Updates from Printy about your quotes and Job Tickets. Every
          conversation lives inside its Job Ticket — there is no direct
          buyer-to-shop chat.
        </p>
      </div>
      <BaseButton
        v-if="messages.unread"
        size="sm"
        variant="ghost"
        :loading="messages.marking"
        @click="messages.markAllRead('buyer')"
      >
        Mark all read
      </BaseButton>
    </div>

    <div class="mt-6">
      <BaseSkeleton v-if="messages.loading" :lines="6" />
      <BaseErrorState v-else-if="messages.error" :message="messages.error" @retry="messages.fetchInbox('buyer')" />
      <BaseEmptyState
        v-else-if="!messages.inbox.length"
        title="No messages"
        message="Updates about your quotes and tickets appear here."
      />
      <ul v-else class="space-y-3">
        <li v-for="row in messages.inbox" :key="row.id" class="list-none">
          <RaisedSurface class="flex flex-wrap items-center justify-between gap-3 p-4">
            <div class="min-w-0">
              <p class="text-sm font-bold">
                {{ row.title }}
                <span v-if="row.unread" class="ml-2 rounded-chip bg-brand px-1.5 py-0.5 text-[10px] font-bold text-white">new</span>
              </p>
              <p class="mt-1 line-clamp-2 text-xs text-ink-2">{{ row.snippet }}</p>
              <p class="mt-1 text-[11px] text-muted">{{ formatDateTime(row.received_at) }}</p>
            </div>
            <BaseButton size="sm" variant="brand" :to="row.ticketHref || '/buyer/jobs'" @click="open(row)">
              Open ticket ↗
            </BaseButton>
          </RaisedSurface>
        </li>
      </ul>
    </div>
  </div>
</template>
