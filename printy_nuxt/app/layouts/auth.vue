<script setup lang="ts">
</script>

<template>
  <div class="grid min-h-screen lg:grid-cols-2">
    <!-- Brand panel: hidden on small screens, as in the supplied sign-in design. -->
    <aside
      class="relative hidden flex-col justify-between bg-ink p-10 text-surface lg:flex"
    >
      <div>
        <div class="flex items-center gap-3">
          <img src="/logo-mark.svg" alt="" class="h-9 w-9" />
          <span class="text-xl font-bold tracking-tight">Printy</span>
        </div>
        <h1 class="mt-16 max-w-md text-2xl font-bold leading-snug">
          Managed printing in Kenya. One Job Ticket from request to handover.
        </h1>
        <p class="mt-4 max-w-md text-sm text-surface/70">
          Your quote, payment, artwork, production and delivery — connected, with
          one reference and one conversation.
        </p>
        <ol class="mt-8 flex flex-wrap gap-2">
          <li
            v-for="stage in ['Quote', 'Payment', 'Artwork', 'Production', 'Delivery']"
            :key="stage"
            class="rounded-full border border-surface/20 px-3 py-1 text-xs font-semibold"
          >
            {{ stage }}
          </li>
        </ol>
      </div>
      <p class="text-xs text-surface/50">
        Printy holds payment in custody until you confirm receipt.
      </p>
    </aside>

    <main class="flex items-center justify-center px-4 py-10 sm:px-8">
      <div class="w-full max-w-md">
        <NuxtLink to="/" class="mb-8 flex items-center gap-2 lg:hidden">
          <img src="/logo-mark.svg" alt="" class="h-8 w-8" />
          <span class="text-lg font-bold">Printy</span>
        </NuxtLink>
        <slot />
      </div>
    </main>
  </div>
</template>
