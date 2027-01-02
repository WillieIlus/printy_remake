<script setup lang="ts">
import { useLive, onLiveChange } from '~/composables/useLive'
import { useJobsStore } from '~/stores/jobs'
import { useNotificationStore } from '~/stores/notifications'
import { useMessagesStore } from '~/stores/messages'
import { useAuthStore } from '~/stores/auth'
import AppHeader from '~/components/shared/AppHeader.vue'
import AppSidebar from '~/components/shared/AppSidebar.vue'
import MobileNavigation from '~/components/shared/MobileNavigation.vue'
import BaseToastHost from '~/components/ui/BaseToastHost.vue'
const jobs = useJobsStore()
const auth = useAuthStore()
const notifications = useNotificationStore()
const messages = useMessagesStore()
const { connection: liveConnection } = useLive()

onLiveChange((type) => {
  // Every event: silent list refresh. Message/read events also re-pull the
  // active ticket (its thread rides along); notifications refresh badge+list.
  void jobs.refreshSilent()
  if (type !== 'typing' && jobs.current) void jobs.refreshCurrent()
  if (['notification', 'changed', 'message', 'read'].includes(type)) {
    void notifications.fetchUnreadCount()
    const audience =
      auth.activeRole === 'printer' ? 'printer' : auth.activeRole === 'buyer' ? 'buyer' : null
    if (audience) void messages.refreshInboxSilent(audience)
  }
  if (type === 'notification') void notifications.fetchAll().catch(() => null)
})
</script>

<template>
  <div class="min-h-screen bg-cream">
    <AppHeader />

    <div class="mx-auto flex w-full max-w-[1440px]">
      <div class="sticky top-[64px] hidden h-[calc(100vh-64px)] shrink-0 border-r border-line lg:block">
        <AppSidebar />
      </div>

      <div class="min-w-0 flex-1">
        <div class="border-b border-line px-4 py-3 lg:hidden">
          <MobileNavigation />
        </div>
        <main class="p-4 sm:p-6 lg:p-8">
          <slot />
        </main>
      </div>
    </div>

    <BaseToastHost />
  </div>
</template>
