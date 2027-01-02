<script setup lang="ts">
import { resolveComponent } from 'vue'
import type { NotificationItem } from '~/types'
import { formatRelative } from '~/utils/format'
import BaseEmptyState from '~/components/ui/BaseEmptyState.vue'

const notificationLink = resolveComponent('NuxtLink')

defineProps<{ items: NotificationItem[]; loading?: boolean }>()
const emit = defineEmits<{ open: [item: NotificationItem] }>()
</script>

<template>
  <div>
    <p v-if="loading" class="text-xs text-muted">Loading notifications…</p>
    <BaseEmptyState
      v-else-if="!items.length"
      title="No notifications"
      message="You are all caught up."
      compact
    />
    <ul v-else class="space-y-2">
      <li v-for="item in items" :key="item.id">
        <component
          :is="item.href ? notificationLink : 'div'"
          :to="item.href || undefined"
          :class="[
            'neu-raised-sm block p-3 transition hover:shadow-raised',
            item.read ? 'opacity-70' : '',
          ]"
          @click="emit('open', item)"
        >
          <div class="flex items-start gap-2.5">
            <span
              :class="[
                'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                item.read ? 'bg-line-2' : 'bg-brand',
              ]"
              aria-hidden="true"
            />
            <div class="min-w-0 flex-1">
              <p class="text-sm font-bold text-ink">{{ item.title }}</p>
              <p v-if="item.body" class="mt-0.5 text-xs text-muted">{{ item.body }}</p>
              <p class="mt-1 text-[10.5px] font-semibold text-muted">
                {{ formatRelative(item.created_at) }}
              </p>
            </div>
          </div>
        </component>
      </li>
    </ul>
  </div>
</template>
