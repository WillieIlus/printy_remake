<script setup lang="ts">
import { useLive, onLiveChange } from '~/composables/useLive'
import { useJobsStore } from '~/stores/jobs'
import AppHeader from '~/components/shared/AppHeader.vue'
import AppSidebar from '~/components/shared/AppSidebar.vue'
import MobileNavigation from '~/components/shared/MobileNavigation.vue'
import BaseToastHost from '~/components/ui/BaseToastHost.vue'
const jobs = useJobsStore()
const { connection: liveConnection } = useLive()
onLiveChange(() => {
  void jobs.refreshSilent()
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
