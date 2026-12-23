<script setup lang="ts">
const row = (q: any) => ({ id: q.id, to: `/admin/quotes/${q.id}`, title: `${q.reference} · ${q.customer_name || ''}`, meta: q.shop_name, amount: money(q.total ?? q.client_total), status: q.status, label: q.status_label })
</script>
<template><AppShell><AdminList title="Quotes" path="admin/quotes/" :row="row" /></AppShell></template>
