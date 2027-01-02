<script setup lang="ts">
import type { Message } from '~/types'
import BaseAvatar from '~/components/ui/BaseAvatar.vue'
import FileAttachment from '~/components/artwork/FileAttachment.vue'
import { formatTime } from '~/utils/format'
import { useAuthStore } from '~/stores/auth'

const props = defineProps<{
  messages: Message[]
  viewerRole: string | null
  loading?: boolean
}>()

const auth = useAuthStore()

/**
 * Own-message identity: the numeric sender id wins (works for admins and
 * cross-role viewers); the role comparison is only a fallback for thread
 * items that carry no actor id.
 */
function isMine(message: Message): boolean {
  if (auth.user && message.sender && message.sender.id === auth.user.id) return true
  if (message.sender && message.sender.id) return false
  return props.viewerRole !== null && message.sender_role === props.viewerRole
}
</script>

<template>
  <div class="flex flex-col gap-4" aria-live="polite">
    <p v-if="loading" class="text-xs text-muted">Loading conversation…</p>
    <p v-else-if="!messages.length" class="py-6 text-center text-xs text-muted">
      No messages yet. This conversation belongs to the Job Ticket and stays
      between you and your {{ viewerRole === 'buyer' ? 'print manager' : 'client' }}.
    </p>

    <article
      v-for="message in messages"
      :key="message.id"
      :class="['flex gap-3', isMine(message) ? 'flex-row-reverse' : '']"
    >
      <BaseAvatar
        :name="message.sender ? `${message.sender.first_name} ${message.sender.last_name}` : 'Printy'"
        size="sm"
      />
      <div :class="['max-w-[78%]', isMine(message) ? 'text-right' : '']">
        <p class="mb-1 text-[11px] font-semibold text-muted">
          {{ message.sender ? `${message.sender.first_name} ${message.sender.last_name}` : 'Printy' }}
          <span class="font-normal">· {{ message.sender_role ?? 'system' }}</span>
          · {{ formatTime(message.sent_at) }}
        </p>
        <div
          :class="[
            'inline-block rounded-control px-3.5 py-2.5 text-left text-sm',
            isMine(message) ? 'neu-raised-sm text-ink' : 'neu-inset text-ink',
          ]"
        >
          <p class="whitespace-pre-wrap">{{ message.body }}</p>
          <div v-if="message.attachments?.length" class="mt-2 space-y-2">
            <FileAttachment
              v-for="attachment in message.attachments"
              :key="attachment.id"
              :attachment="attachment"
            />
          </div>
        </div>
        <!-- Seen only ever marks OUR OWN message as read by them. -->
        <p v-if="isMine(message) && message.read_at" class="mt-1 text-[10px] text-muted">
          ✓✓ Seen
        </p>
      </div>
    </article>
  </div>
</template>
