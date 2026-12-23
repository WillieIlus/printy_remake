<script setup lang="ts">
const row = (j: any) => ({ id: j.id, to: `/admin/jobs/${j.id}`, title: `${j.reference} · ${j.client_name || ''}`, meta: [j.manager_name, j.shop_name].filter(Boolean).join(' · '), amount: money(j.client_total), status: j.status, label: j.status_label, flag: j.dispute_open })
</script>
<template><AppShell><AdminList title="Jobs" path="admin/jobs/" :row="row" /></AppShell></template>
