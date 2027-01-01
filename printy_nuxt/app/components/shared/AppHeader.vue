<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useToastStore } from '~/stores/toast'
import BaseAvatar from '~/components/ui/BaseAvatar.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseDrawer from '~/components/ui/BaseDrawer.vue'

const auth = useAuthStore()
const toasts = useToastStore()
const route = useRoute()
const mobileOpen = ref(false)

const isAuthPage = computed(() => route.path.startsWith('/auth'))

async function signOut() {
  await auth.signOut()
  toasts.info('Signed out', 'You have been signed out of Printy.')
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
          <img src="/logo-mark.svg" alt="" class="h-8 w-8" />
          <span class="text-lg font-bold tracking-tight">Printy</span>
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
        <button
          type="button"
          class="neu-btn hidden h-9 items-center rounded-control px-3 text-xs font-bold md:inline-flex"
        >
          EN
        </button>
        <button
          type="button"
          class="neu-btn hidden h-9 items-center rounded-control px-3 text-xs font-bold md:inline-flex"
        >
          SW
        </button>

        <template v-if="auth.isAuthenticated">
          <BaseAvatar :name="auth.fullName" :src="auth.currentUser?.avatar_url ?? null" size="sm" />
          <span class="hidden text-sm font-semibold sm:block">{{ auth.fullName }}</span>
          <BaseButton size="sm" variant="ghost" @click="signOut">Sign out</BaseButton>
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
