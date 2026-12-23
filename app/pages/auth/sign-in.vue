<script setup lang="ts">
const route = useRoute()
const auth = useAuth()
const email = ref(String(route.query.email || ''))
const password = ref('')
const error = ref('')
const notice = ref('')
const busy = ref(false)
async function signIn() {
  busy.value = true
  error.value = ''
  try {
    await auth.login(email.value.trim(), password.value)
    // The password was accepted, so a missing session means the browser dropped the sign-in cookie
    // (usual when the site is embedded in another page).
    if (!auth.user.value) {
      error.value = 'Your password was accepted, but your browser did not keep you signed in. Open Printy in its own browser tab and try again, or allow cookies for this site.'
      return
    }
    const next = String(route.query.next || '')
    // Only same-origin paths are followed.
    await navigateTo(next.startsWith('/') && !next.startsWith('//') ? next : auth.home.value)
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}
async function resend() {
  try { await api('auth/email/resend/', { method: 'POST', body: { email: email.value } }); notice.value = 'If that account needs verification, a new link is on its way.' }
  catch (e) { error.value = errorMessage(e) }
}
</script>
<template>
  <AuthCard title="Welcome back" intro="Sign in to your Printy account.">
    <form class="space-y-4" @submit.prevent="signIn">
      <div><label class="label" for="email">Email address</label><input id="email" v-model="email" type="email" class="field" autocomplete="username" required></div>
      <div>
        <div class="flex justify-between"><label class="label" for="password">Password</label><NuxtLink to="/auth/forgot-password" class="text-xs text-action underline">Forgot password?</NuxtLink></div>
        <input id="password" v-model="password" type="password" class="field" autocomplete="current-password" required>
      </div>
      <p v-if="error" class="text-sm text-danger" role="alert">{{ error }}</p>
      <p v-if="notice" class="text-sm text-success" role="status">{{ notice }}</p>
      <button class="btn btn-primary w-full" :disabled="busy">{{ busy ? 'Signing in…' : 'Sign in' }}</button>
      <button v-if="/verif|activat/i.test(error)" type="button" class="btn btn-secondary w-full" @click="resend">Resend verification email</button>
    </form>
    <p class="mt-5 text-center text-xs text-muted">New to Printy? <NuxtLink :to="{ path: '/auth/sign-up', query: route.query }" class="font-semibold text-action underline">Create an account</NuxtLink></p>
  </AuthCard>
</template>
