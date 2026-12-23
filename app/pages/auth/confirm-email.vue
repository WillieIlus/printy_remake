<script setup lang="ts">
const route = useRoute()
const { data, error, loading, reload } = useResource<any>(() => api('auth/email/verify/', { method: 'POST', body: { key: route.query.key } }))
</script>
<template>
  <AuthCard title="Email verification">
    <DataState :loading="loading" :error="error" @retry="reload">
      <p class="text-sm text-ink" role="status">{{ data?.detail }}</p>
      <NuxtLink :to="{ path: '/auth/sign-in', query: { email: data?.email } }" class="btn btn-primary mt-5 w-full">Sign in</NuxtLink>
    </DataState>
  </AuthCard>
</template>
