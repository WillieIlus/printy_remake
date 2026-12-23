<script setup lang="ts">
const email = ref('')
const done = ref('')
const { busy, run } = useAction()
async function send() {
  const result = await run(() => api('auth/password-reset/', { method: 'POST', body: { email: email.value } }))
  if (result !== undefined) done.value = result?.detail || 'If that email has an account, a reset link is on its way.'
}
</script>
<template>
  <AuthCard title="Reset your password">
    <p v-if="done" class="text-sm text-ink" role="status">{{ done }}</p>
    <form v-else class="space-y-4" @submit.prevent="send">
      <div><label class="label" for="email">Email</label><input id="email" v-model="email" type="email" class="field" required></div>
      <button class="btn btn-primary w-full" :disabled="busy">Send reset link</button>
    </form>
    <NuxtLink to="/auth/sign-in" class="mt-5 block text-center text-xs text-action underline">Back to sign in</NuxtLink>
  </AuthCard>
</template>
