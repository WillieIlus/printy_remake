<script setup lang="ts">
import { LogOut, RefreshCw } from 'lucide-vue-next'
import { useAuthStore } from '~/stores/auth'
import { useToastStore } from '~/stores/toast'
import { roleHome } from '~/utils/navigation'
import { shortRoleTitle, timeGreeting } from '~/utils/greeting'
import BaseAvatar from '~/components/ui/BaseAvatar.vue'
import BaseDrawer from '~/components/ui/BaseDrawer.vue'

const auth = useAuthStore()
const toasts = useToastStore()
const route = useRoute()
const mobileOpen = ref(false)

const isAuthPage = computed(() => route.path.startsWith('/auth'))

/** Friendly greeting — client clock; the app is SPA-rendered so this is safe. */
const greeting = computed(() =>
  timeGreeting(import.meta.client ? new Date().getHours() : 10),
)
const firstName = computed(() => {
  const name = auth.fullName.trim()
  return name ? name.split(/\s+/)[0] ?? name : ''
})
const roleTitle = computed(() => shortRoleTitle(auth.activeRole))

/** Design 10's top-bar Refresh: silent re-pull of whatever lists are mounted. */
const refreshing = ref(false)
async function refreshNow() {
  refreshing.value = true
  try {
    window.dispatchEvent(new CustomEvent('printy:refresh'))
    await new Promise((resolve) => setTimeout(resolve, 350))
  } finally {
    refreshing.value = false
  }
}

async function signOut() {
  await auth.signOut()
  toasts.info('Signed out', 'You have been signed out of Printy. Karibu tena!')
}
</script>

<template>
  <header class="sticky top-0 z-30 border-b border-line bg-cream/85 backdrop-blur">
    <div class="container-page flex h-[64px] items-center justify-between gap-4">
      <div class="flex items-center gap-3">
        <button
          type="button"
          class="neu-btn flex h-9 w-9 items-center justify-center lg:hidden"
          aria-label="Open navigation"
          @click="mobileOpen = true"
        >
          ☰
        </button>
        <NuxtLink to="/" class="flex items-center gap-2">
          <img src="/logo.svg" alt="Printy" class="h-8 w-auto" />
        </NuxtLink>
      </div>

      <nav class="hidden items-center gap-1 md:flex" aria-label="Primary">
        <NuxtLink to="/calculator" class="rounded-control px-3 py-2 text-sm font-semibold text-ink-2 hover:bg-surface-2">
          Printing services
        </NuxtLink>
        <NuxtLink to="/track" class="rounded-control px-3 py-2 text-sm font-semibold text-ink-2 hover:bg-surface-2">
          Track an order
        </NuxtLink>
        <NuxtLink to="/about" class="rounded-control px-3 py-2 text-sm font-semibold text-ink-2 hover:bg-surface-2">
          About
        </NuxtLink>
      </nav>

      <div class="flex items-center gap-2">
        <template v-if="auth.isAuthenticated">
          <NuxtLink
            :to="roleHome(auth.activeRole)"
            class="flex items-center gap-2.5 rounded-control px-1 py-1 hover:bg-surface-2"
            :title="`Open your ${roleTitle.toLowerCase()} workspace`"
          >
            <BaseAvatar :name="auth.fullName" :src="auth.currentUser?.avatar_url ?? null" size="sm" />
            <span class="hidden text-left leading-tight sm:block">
              <span class="block text-sm font-bold text-ink">
                {{ greeting }}{{ firstName ? `, ${firstName}` : '' }}
              </span>
              <span class="block text-[11px] text-muted">{{ roleTitle }}</span>
            </span>
          </NuxtLink>
          <button
            type="button"
            class="neu-btn flex h-9 items-center gap-1.5 rounded-control px-3 text-xs font-bold text-muted hover:text-ink"
            aria-label="Refresh"
            :disabled="refreshing"
            @click="refreshNow"
          >
            <RefreshCw :size="14" :class="refreshing ? 'animate-spin' : ''" />
            <span class="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            class="neu-btn flex h-9 w-9 items-center justify-center rounded-control text-muted hover:text-brand"
            aria-label="Sign out"
            title="Sign out"
            @click="signOut"
          >
            <LogOut :size="16" />
          </button>
        </template>
        <template v-else-if="!isAuthPage">
          <NuxtLink to="/auth/sign-in" class="neu-btn flex h-9 items-center rounded-control px-4 text-sm font-semibold">
            Sign in
          </NuxtLink>
          <NuxtLink
            to="/auth/role-selection"
            class="neu-btn-brand hidden h-9 items-center rounded-control px-4 text-sm font-semibold sm:flex"
          >
            Create account
          </NuxtLink>
        </template>
      </div>
    </div>
  </header>

  <BaseDrawer :open="mobileOpen" title="Printy" side="left" @close="mobileOpen = false">
    <nav class="flex flex-col gap-1" aria-label="Mobile">
      <NuxtLink
        to="/calculator"
        class="rounded-control px-3 py-2.5 text-sm font-semibold hover:bg-surface-2"
        @click="mobileOpen = false"
      >
        Printing services
      </NuxtLink>
      <NuxtLink
        to="/track"
        class="rounded-control px-3 py-2.5 text-sm font-semibold hover:bg-surface-2"
        @click="mobileOpen = false"
      >
        Track an order
      </NuxtLink>
      <NuxtLink
        v-if="auth.isAuthenticated"
        :to="auth.activeRole ? `/${auth.activeRole}` : '/'"
        class="rounded-control px-3 py-2.5 text-sm font-semibold text-brand hover:bg-surface-2"
        @click="mobileOpen = false"
      >
        Go to my workspace
      </NuxtLink>
    </nav>
  </BaseDrawer>
</template>
