<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { navForRole, roleLabel } from '~/utils/navigation'
import BaseAvatar from '~/components/ui/BaseAvatar.vue'
import AppIcon from '~/components/ui/AppIcon.vue'
import { useNotificationStore } from '~/stores/notifications'

const auth = useAuthStore()
const notifications = useNotificationStore()
const route = useRoute()

const items = computed(() => navForRole(auth.activeRole))

const unread = computed(() => notifications.unreadCount)

function isActive(item: { to: string; exact?: boolean }) {
  return item.exact ? route.path === item.to : route.path.startsWith(item.to)
}
</script>

<template>
  <aside class="flex h-full w-[248px] flex-col gap-1 overflow-y-auto p-3">
    <div class="neu-inset mb-3 flex items-center gap-3 p-3">
      <BaseAvatar :name="auth.fullName" :src="auth.currentUser?.avatar_url ?? null" size="md" />
      <div class="min-w-0">
        <p class="truncate text-sm font-bold text-ink">{{ auth.fullName }}</p>
        <p class="truncate text-[11px] font-semibold text-muted">
          {{ roleLabel(auth.activeRole) }}
        </p>
      </div>
    </div>

    <nav class="flex flex-col gap-1" aria-label="Workspace">
      <NuxtLink
        v-for="item in items"
        :key="item.to"
        :to="item.to"
        :class="[
          'group flex items-center gap-3 rounded-control px-3 py-2.5 text-sm font-semibold transition',
          isActive(item)
            ? 'neu-inset-sm text-ink'
            : 'text-ink-2 hover:bg-surface-2',
        ]"
      >
        <span class="w-5 text-center text-base" aria-hidden="true"><AppIcon :name="item.icon" :size="16" /></span>
        <span class="flex-1">{{ item.label }}</span>
        <span
          v-if="(item.badge ?? 0) + (item.label === 'Notifications' ? unread : 0) > 0"
          class="neu-badge--orange px-1.5 py-0.5 text-[10px] font-bold text-white"
        >
          {{ (item.badge ?? 0) + (item.label === 'Notifications' ? unread : 0) }}
        </span>
      </NuxtLink>
    </nav>

    <div class="mt-auto pt-4">
      <NuxtLink
        to="/"
        class="flex items-center gap-3 rounded-control px-3 py-2 text-xs font-semibold text-muted hover:text-ink"
      >
        <span aria-hidden="true">⌂</span> Printy home
      </NuxtLink>
      <button
        type="button"
        class="mt-1 flex w-full items-center gap-3 rounded-control px-3 py-2 text-xs font-semibold text-muted hover:text-danger"
        @click="auth.signOut()"
      >
        <span aria-hidden="true">⏻</span> Sign out
      </button>
    </div>
  </aside>
</template>
