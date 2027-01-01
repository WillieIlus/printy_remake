<script setup lang="ts">
import { roleHome } from '~/utils/navigation'

const auth = useAuthStore()
const route = useRoute()
const returnQuery = computed(() =>
  route.path === '/' ? {} : { redirect: route.fullPath },
)
</script>

<template>
  <!-- Public chrome header, simplified to the design's five-item nav. -->
  <header class="sticky top-0 z-40 border-b border-line bg-cream/95 backdrop-blur">
    <div class="mx-auto flex max-w-[1240px] items-center justify-between gap-4 px-5 py-3 sm:px-8">
      <NuxtLink to="/" class="flex items-center gap-2.5">
        <img src="/logo.svg" alt="Printy — your printing, managed" class="h-7 w-auto" />
      </NuxtLink>

      <nav class="hidden items-center gap-6 text-xs font-semibold text-muted md:flex" aria-label="Primary">
        <NuxtLink to="/calculator" class="hover:text-ink">Printing services</NuxtLink>
        <NuxtLink to="/track" class="hover:text-ink">Track an order</NuxtLink>
        <NuxtLink to="/about" class="hover:text-ink">About</NuxtLink>
        <NuxtLink to="/contact" class="hover:text-ink">Contact</NuxtLink>
      </nav>

      <div class="flex items-center gap-2">
        <NuxtLink v-if="auth.currentUser" :to="roleHome(auth.activeRole)" class="btn btn-primary">
          Dashboard
        </NuxtLink>
        <template v-else>
          <NuxtLink :to="{ path: '/auth/sign-in', query: returnQuery }" class="btn btn-secondary">Sign in</NuxtLink>
          <NuxtLink :to="{ path: '/auth/role-selection', query: returnQuery }" class="btn btn-primary hidden sm:inline-flex">Create account</NuxtLink>
        </template>
      </div>
    </div>
  </header>
</template>
