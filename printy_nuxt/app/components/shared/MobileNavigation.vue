<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { navForRole } from '~/utils/navigation'
import BaseDrawer from '~/components/ui/BaseDrawer.vue'
import AppIcon from '~/components/ui/AppIcon.vue'

const auth = useAuthStore()
const route = useRoute()
const open = ref(false)
const items = computed(() => navForRole(auth.activeRole))

function isActive(to: string, exact?: boolean) {
  return exact ? route.path === to : route.path.startsWith(to)
}
</script>

<template>
  <div class="lg:hidden">
    <button
      type="button"
      class="neu-btn flex h-10 items-center gap-2 rounded-control px-4 text-sm font-semibold"
      aria-label="Open navigation"
      @click="open = true"
    >
      ☰ Menu
    </button>

    <BaseDrawer :open="open" title="Navigation" side="left" @close="open = false">
      <nav class="flex flex-col gap-1">
        <NuxtLink
          v-for="item in items"
          :key="item.to"
          :to="item.to"
          :class="[
            'flex items-center gap-3 rounded-control px-3 py-3 text-sm font-semibold',
            isActive(item.to, item.exact) ? 'neu-inset-sm text-ink' : 'text-ink-2',
          ]"
          @click="open = false"
        >
          <span class="w-5 text-center" aria-hidden="true"><AppIcon :name="item.icon" :size="16" /></span>
          {{ item.label }}
        </NuxtLink>
      </nav>
    </BaseDrawer>
  </div>
</template>
