<script setup lang="ts">
// Backend notifications link to an assignment; the job page is keyed by job id.
const wanted = Number(useRoute().query.assignment)
onMounted(async () => {
  if (!wanted) return
  const match = asList(await api('shop/assignments/').catch(() => [])).find(a => a.id === wanted)
  if (match) await navigateTo(`/printer/jobs/${match.managed_job}`, { replace: true })
})
</script>
<template><AppShell><PageHeader title="Assigned jobs" /><section class="app-surface overflow-hidden"><JobList role="printer" /></section></AppShell></template>
