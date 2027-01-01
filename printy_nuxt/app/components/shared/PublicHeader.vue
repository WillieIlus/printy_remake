<script setup lang="ts">
import { ArrowRight } from 'lucide-vue-next'
import { useAuthStore } from '~/stores/auth'
import { roleHome } from '~/utils/navigation'

// Public chrome header, ported from the live printy.ke shell.
const auth = useAuthStore()
const route = useRoute()
const returnQuery = computed(() => ({ next: route.fullPath }))
</script>

<template>
  <header class="mx-auto flex max-w-[1240px] items-center justify-between gap-3 px-5 py-5 sm:px-8">
    <NuxtLink to="/" class="flex items-center gap-2.5">
      <img src="/logo.svg" alt="Printy" class="h-8 w-auto" />
    </NuxtLink>
    <nav class="hidden items-center gap-6 text-xs font-semibold text-muted md:flex" aria-label="Primary">
      <NuxtLink to="/calculator" class="hover:text-ink">Printing services</NuxtLink>
      <NuxtLink to="/calculator" class="hover:text-ink">Calculator</NuxtLink>
      <NuxtLink to="/track" class="hover:text-ink">Track an order</NuxtLink>
      <NuxtLink to="/about" class="hover:text-ink">About</NuxtLink>
      <NuxtLink to="/contact" class="hover:text-ink">Contact</NuxtLink>
    </nav>
    <div class="flex items-center gap-2">
      <ClientOnly>
        <NuxtLink v-if="auth.currentUser" :to="roleHome(auth.activeRole)" class="btn btn-primary">
          My workspace <ArrowRight :size="14" />
        </NuxtLink>
        <div v-else class="flex gap-2">
          <NuxtLink :to="{ path: '/auth/sign-in', query: returnQuery }" class="btn btn-secondary">Sign in</NuxtLink>
          <NuxtLink :to="{ path: '/auth/role-selection', query: returnQuery }" class="btn btn-primary hidden sm:inline-flex">Create account</NuxtLink>
        </div>
      </ClientOnly>
    </div>
  </header>
</template>
