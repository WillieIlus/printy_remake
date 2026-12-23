<script setup lang="ts">
const code = ref('')
const go = () => { if (code.value.trim()) navigateTo(`/track/${encodeURIComponent(code.value.trim().toUpperCase())}`) }
</script>
<template>
  <PublicShell>
    <div class="mx-auto max-w-[520px]">
      <PageHeader title="Track an order" subtitle="Enter the job code from your quote or receipt." />
      <form class="app-surface space-y-4 p-6" @submit.prevent="go">
        <div><label class="label" for="code">Job code</label><input id="code" v-model="code" class="field" placeholder="QR-…" required></div>
        <button class="btn btn-primary">Continue</button>
      </form>
    </div>
  </PublicShell>
</template>
