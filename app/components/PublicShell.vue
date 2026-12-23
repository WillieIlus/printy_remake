<script setup lang="ts">
import { ArrowRight } from 'lucide-vue-next'
const auth = useAuth()
</script>
<template>
  <div class="min-h-screen bg-canvas">
    <header class="mx-auto flex max-w-[1240px] items-center justify-between gap-3 px-5 py-5 sm:px-8">
      <NuxtLink to="/" class="flex items-center gap-2.5"><img src="/brand/printy-logo.svg" alt="Printy" class="h-8 w-auto"></NuxtLink>
      <nav class="hidden items-center gap-6 text-xs font-semibold text-muted md:flex">
        <NuxtLink to="/products" class="hover:text-ink">Printing services</NuxtLink>
        <NuxtLink to="/quote" class="hover:text-ink">Calculator</NuxtLink>
        <NuxtLink to="/track" class="hover:text-ink">Track an order</NuxtLink>
        <NuxtLink to="/about" class="hover:text-ink">About</NuxtLink>
        <NuxtLink to="/contact" class="hover:text-ink">Contact</NuxtLink>
      </nav>
      <ClientOnly>
        <NuxtLink v-if="auth.user.value" :to="auth.home.value" class="btn btn-primary">My workspace <ArrowRight :size="14" /></NuxtLink>
        <div v-else class="flex gap-2"><NuxtLink to="/auth/sign-in" class="btn btn-secondary">Sign in</NuxtLink><NuxtLink to="/auth/sign-up" class="btn btn-primary hidden sm:inline-flex">Create account</NuxtLink></div>
      </ClientOnly>
    </header>
    <main class="mx-auto max-w-[1240px] px-5 pb-16 pt-7 sm:px-8"><slot /></main>
    <footer class="border-t border-line bg-[#fffdfa]">
      <div class="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-3 px-5 py-6 text-xs text-muted sm:px-8">
        <p><NuxtLink to="/" class="font-extrabold tracking-[.1em] text-ink">PRINTY</NuxtLink> · Your printing, managed.</p>
        <nav class="flex flex-wrap gap-4" aria-label="Legal and help"><NuxtLink to="/terms">Terms</NuxtLink><NuxtLink to="/privacy">Privacy</NuxtLink><NuxtLink to="/help">Help</NuxtLink><NuxtLink to="/join/manager">Become a print manager</NuxtLink></nav>
      </div>
    </footer>
  </div>
</template>
