<script setup lang="ts">
const year = new Date().getFullYear()
</script>

<template>
  <footer class="mt-16 border-t border-line bg-surface">
    <div class="container-page grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
      <div>
        <div class="flex items-center gap-2">
          <img src="/logo-mark.svg" alt="" class="h-7 w-7" />
          <span class="font-bold">Printy</span>
        </div>
        <p class="mt-3 text-xs text-muted">
          Managed printing in Kenya. One Job Ticket from request to handover.
        </p>
      </div>
      <div>
        <p class="label-caps mb-3">Product</p>
        <ul class="space-y-2 text-sm text-ink-2">
          <li><NuxtLink to="/calculator" class="hover:text-brand">Instant price calculator</NuxtLink></li>
          <li><NuxtLink to="/track" class="hover:text-brand">Track a ticket</NuxtLink></li>
          <li><NuxtLink to="/auth/role-selection" class="hover:text-brand">Create an account</NuxtLink></li>
        </ul>
      </div>
      <div>
        <p class="label-caps mb-3">Company</p>
        <ul class="space-y-2 text-sm text-ink-2">
          <li><NuxtLink to="/about" class="hover:text-brand">About</NuxtLink></li>
          <li><NuxtLink to="/contact" class="hover:text-brand">Contact</NuxtLink></li>
        </ul>
      </div>
      <div>
        <p class="label-caps mb-3">Account</p>
        <ul class="space-y-2 text-sm text-ink-2">
          <li><NuxtLink to="/auth/sign-in" class="hover:text-brand">Sign in</NuxtLink></li>
          <li><NuxtLink to="/settings" class="hover:text-brand">Account settings</NuxtLink></li>
        </ul>
      </div>
    </div>
    <div class="border-t border-line py-4 text-center text-xs text-muted">
      © {{ year }} Printy · Nairobi, Kenya
    </div>
  </footer>
</template>
