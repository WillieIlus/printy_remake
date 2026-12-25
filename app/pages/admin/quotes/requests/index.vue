<script setup lang="ts">
const row = (q: any) => ({ id: q.id, to: `/admin/quotes/requests/${q.id}`, title: `${q.reference} · ${q.customer_name || ''}`, meta: [q.assigned_manager_name, dateTime(q.created_at)].filter(Boolean).join(' · '), status: q.status, label: q.status_label })
</script>
<template><AppShell><AdminList title="Quote requests" path="admin/quote-requests/" :row="row" /></AppShell></template>
