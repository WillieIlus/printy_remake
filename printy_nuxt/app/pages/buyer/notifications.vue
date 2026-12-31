<script setup lang="ts">
import { onMounted } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import NotificationList from '~/components/shared/NotificationList.vue'
import { useNotificationStore } from '~/stores/notifications'

definePageMeta({ layout: 'app', role: 'buyer' })

const notifications = useNotificationStore()

onMounted(() => notifications.fetchAll())
</script>

<template>
  <div>
    <div class="flex items-end justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">Notifications</h1>
        <p class="mt-1.5 text-sm text-muted">Everything that happened on your Job Tickets.</p>
      </div>
      <BaseButton
        v-if="notifications.unreadCount"
        size="sm"
        variant="ghost"
        @click="notifications.markAllRead()"
      >
        Mark all read
      </BaseButton>
    </div>

    <RaisedSurface class="mt-6 p-4 sm:p-5">
      <BaseSkeleton v-if="notifications.loading" :lines="5" />
      <BaseErrorState
        v-else-if="notifications.error"
        :message="notifications.error"
        @retry="notifications.fetchAll()"
      />
      <NotificationList
        v-else
        :items="notifications.items"
        @open="(item) => (item.href ? navigateTo(item.href) : notifications.markRead(item.id))"
      />
    </RaisedSurface>
  </div>
</template>
