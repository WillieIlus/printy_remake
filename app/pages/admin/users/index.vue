<script setup lang="ts">
const row = (u: any) => ({ id: u.id, to: `/admin/users/${u.id}`, title: u.name || u.email, meta: [u.email, u.phone, u.shops?.map((s: any) => s.name).join(', ')].filter(Boolean).join(' · '), label: u.role_label, status: u.is_active ? u.role : 'disputed' })
</script>
<template><AppShell><AdminList title="Users" path="admin/users/" :row="row" /></AppShell></template>
