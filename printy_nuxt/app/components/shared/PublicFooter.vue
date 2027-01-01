<script setup lang="ts">
// Public chrome footer — columns and copy from the design file (screen 04).
const year = new Date().getFullYear()
</script>

<template>
  <footer class="border-t border-line bg-surface">
    <div class="mx-auto max-w-[1240px] px-5 py-10 sm:px-8">
      <div class="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <NuxtLink to="/" class="flex items-center">
            <img src="/logo.svg" alt="Printy — your printing, managed" class="h-6 w-auto" />
          </NuxtLink>
          <p class="mt-3 text-xs text-muted">Managed printing in Kenya.</p>
        </div>
        <nav aria-label="Printing services">
          <p class="mini-label">Printing services</p>
          <ul class="mt-2 flex flex-col gap-1.5 text-xs text-ink-2">
            <li><NuxtLink to="/calculator" class="hover:text-brand">Calculator</NuxtLink></li>
            <li><NuxtLink to="/about" class="hover:text-brand">About</NuxtLink></li>
          </ul>
        </nav>
        <nav aria-label="Company">
          <p class="mini-label">Company</p>
          <ul class="mt-2 flex flex-col gap-1.5 text-xs text-ink-2">
            <li><NuxtLink to="/terms" class="hover:text-brand">Terms</NuxtLink></li>
            <li><NuxtLink to="/privacy" class="hover:text-brand">Privacy</NuxtLink></li>
            <li><NuxtLink to="/help" class="hover:text-brand">Help</NuxtLink></li>
          </ul>
        </nav>
        <nav aria-label="For partners">
          <p class="mini-label">For partners</p>
          <ul class="mt-2 flex flex-col gap-1.5 text-xs text-ink-2">
            <li><NuxtLink to="/auth/register/manager" class="hover:text-brand">Become a print manager</NuxtLink></li>
            <li><NuxtLink to="/auth/register/printer" class="hover:text-brand">Print shop setup</NuxtLink></li>
          </ul>
        </nav>
      </div>
      <p class="mt-8 text-[11px] text-muted">© {{ year }} Printy · Nairobi, Kenya</p>
    </div>
  </footer>
</template>
