<script setup lang="ts">
// The address printy_ui used. It called the return path "redirect"; this app calls it "next".
const { redirect, ...query } = useRoute().query
await navigateTo({ path: '/auth/sign-in', query: redirect ? { ...query, next: redirect } : query }, { replace: true })
</script>
<template><div /></template>
