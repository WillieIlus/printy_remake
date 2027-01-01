<script setup lang="ts">
import PublicHeader from '~/components/shared/PublicHeader.vue'
import PublicFooter from '~/components/shared/PublicFooter.vue'
</script>

<!-- Public shell: the live printy.ke chrome (logo, primary nav, auth CTAs, footer). -->
<template>
  <div class="min-h-screen bg-cream">
    <PublicHeader />
    <main class="mx-auto max-w-[1240px] px-5 pb-16 pt-7 sm:px-8">
      <slot />
    </main>
    <PublicFooter />
  </div>
</template>
