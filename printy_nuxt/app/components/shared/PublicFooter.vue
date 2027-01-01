<script setup lang="ts">
// Public chrome footer, ported from the live printy.ke shell.
</script>

<template>
  <footer class="border-t border-line bg-[#fffdfa]">
    <div class="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-3 px-5 py-6 text-xs text-muted sm:px-8">
      <p>
        <NuxtLink to="/" class="font-extrabold tracking-[.1em] text-ink">PRINTY</NuxtLink>
        · Your printing, managed.
      </p>
      <nav class="flex flex-wrap gap-4" aria-label="Footer">
        <NuxtLink to="/calculator">Calculator</NuxtLink>
        <NuxtLink to="/track">Track</NuxtLink>
        <NuxtLink to="/about">About</NuxtLink>
        <NuxtLink to="/contact">Contact</NuxtLink>
        <NuxtLink to="/terms">Terms</NuxtLink>
        <NuxtLink to="/privacy">Privacy</NuxtLink>
        <NuxtLink to="/help">Help</NuxtLink>
        <NuxtLink to="/auth/register/manager">Become a print manager</NuxtLink>
      </nav>
    </div>
  </footer>
</template>
