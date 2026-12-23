<script setup lang="ts">
defineProps<{ title: string; intro?: string }>()
</script>
<template>
  <div class="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
    <div class="w-full max-w-[480px] rounded-2xl border border-line bg-surface p-7 sm:p-9">
      <NuxtLink to="/" class="flex items-center gap-2"><img src="/brand/printy-mark.svg" alt="" class="h-8 w-auto"><span class="font-extrabold tracking-[.1em] text-ink">PRINTY</span></NuxtLink>
      <h1 class="mt-7 text-2xl font-semibold tracking-tight text-ink">{{ title }}</h1>
      <p v-if="intro" class="mt-2 text-sm leading-6 text-muted">{{ intro }}</p>
      <div class="mt-6"><slot /></div>
    </div>
  </div>
</template>
