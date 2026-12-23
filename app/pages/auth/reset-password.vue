<script setup lang="ts">
const route = useRoute()
const password = ref('')
const done = ref(false)
const { busy, run } = useAction()
async function reset() {
  if (await run(() => api('auth/password-reset/confirm/', { method: 'POST', body: { key: route.query.key, password: password.value } }))) done.value = true
}
</script>
<template>
  <AuthCard title="Choose a new password">
    <div v-if="done"><p class="text-sm text-ink" role="status">Your password has been changed.</p><NuxtLink to="/auth/sign-in" class="btn btn-primary mt-5 w-full">Sign in</NuxtLink></div>
    <p v-else-if="!route.query.key" class="text-sm text-muted">Open the link in your reset email. <NuxtLink to="/auth/forgot-password" class="text-action underline">Request a new one</NuxtLink>.</p>
    <form v-else class="space-y-4" @submit.prevent="reset">
      <div><label class="label" for="pw">New password</label><input id="pw" v-model="password" type="password" minlength="8" autocomplete="new-password" class="field" required></div>
      <button class="btn btn-primary w-full" :disabled="busy">Change password</button>
    </form>
  </AuthCard>
</template>
