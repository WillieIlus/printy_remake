<script setup lang="ts">
import BaseAvatar from '~/components/ui/BaseAvatar.vue'
import StatusBadge from './StatusBadge.vue'
import { formatDate, formatDateTime } from '~/utils/format'

export interface UserCardUser {
  id: number
  name: string
  email: string
  phone?: string | null
  role_label?: string | null
  verification_status?: string | null
  date_joined: string
  last_login?: string | null
}

defineProps<{ user: UserCardUser }>()
</script>

<template>
  <div class="neu-raised-sm flex items-start gap-3 p-4">
    <BaseAvatar :name="user.name" size="md" />
    <div class="min-w-0 flex-1">
      <div class="flex flex-wrap items-center gap-2">
        <p class="text-sm font-bold text-ink">{{ user.name }}</p>
        <span v-if="user.role_label" class="text-[11px] font-semibold text-muted">{{ user.role_label }}</span>
      </div>
      <p class="mt-0.5 text-xs text-muted">{{ user.email }}</p>
      <p v-if="user.phone" class="text-xs text-muted">{{ user.phone }}</p>
      <div v-if="user.verification_status" class="mt-2 flex flex-wrap gap-1.5">
        <StatusBadge :status="user.verification_status" />
      </div>
      <p class="mt-2 text-[11px] text-muted">
        Joined {{ formatDate(user.date_joined) }} · Last sign-in
        {{ user.last_login ? formatDateTime(user.last_login) : 'never' }}
      </p>
    </div>
    <slot />
  </div>
</template>
