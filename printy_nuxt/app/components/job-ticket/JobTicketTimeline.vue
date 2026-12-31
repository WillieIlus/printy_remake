<script setup lang="ts">
import type { JobEvent } from '~/types'
import BaseAvatar from '~/components/ui/BaseAvatar.vue'
import { formatTime } from '~/utils/format'

defineProps<{ events: JobEvent[]; loading?: boolean }>()
</script>

<template>
  <div>
    <p v-if="loading" class="text-xs text-muted">Loading history…</p>
    <p v-else-if="!events.length" class="text-xs text-muted">No activity recorded yet.</p>
    <ol v-else class="relative space-y-4 border-l border-line pl-5">
      <li v-for="event in events" :key="event.id" class="relative">
        <span
          class="absolute -left-[26px] top-1 h-2.5 w-2.5 rounded-full border-2 border-cream bg-brand"
          aria-hidden="true"
        />
        <div class="flex items-start gap-2.5">
          <BaseAvatar
            :name="event.actor ? `${event.actor.first_name} ${event.actor.last_name}` : 'Printy'"
            size="sm"
          />
          <div class="min-w-0 flex-1">
            <p class="text-sm text-ink">
              <span class="font-bold">{{ event.actor ? `${event.actor.first_name} ${event.actor.last_name}` : 'Printy' }}</span>
              <span class="text-ink-2"> {{ event.label }}</span>
            </p>
            <p v-if="event.detail" class="mt-0.5 text-xs text-muted">{{ event.detail }}</p>
            <p class="mt-1 text-[11px] font-semibold capitalize text-muted">
              {{ event.stage }} · {{ formatTime(event.occurred_at) }}
            </p>
          </div>
        </div>
      </li>
    </ol>
  </div>
</template>
