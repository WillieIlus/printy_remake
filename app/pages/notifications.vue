<script setup lang="ts">
const auth = useAuth()
if (import.meta.client) await navigateTo(auth.user.value ? `${auth.home.value}/notifications` : { path: '/auth/sign-in' }, { replace: true })
</script>
<template><div /></template>
