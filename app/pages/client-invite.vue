<script setup lang="ts">
const route = useRoute()
const auth = useAuth()
const name = ref('')
const password = ref('')
const { busy, run } = useAction()
async function claim() {
  const ok = await run(() => api('auth/client-invites/claim/', { method: 'POST', body: { token: route.query.token, password: password.value, name: name.value } }), 'Your account is ready.')
  if (!ok) return
  await auth.fetchMe()
  await navigateTo('/buyer')
}
</script>
<template>
  <AuthCard title="Claim your Printy account" intro="Your print manager created an order for you. Set a password to see and pay it online.">
    <form class="space-y-4" @submit.prevent="claim">
      <div><label class="label" for="i-name">Your name</label><input id="i-name" v-model="name" class="field" autocomplete="name"></div>
      <div><label class="label" for="i-pw">Password</label><input id="i-pw" v-model="password" type="password" class="field" minlength="8" autocomplete="new-password" required></div>
      <button class="btn btn-primary w-full" :disabled="busy">Create my account</button>
    </form>
  </AuthCard>
</template>
