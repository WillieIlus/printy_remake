<script setup lang="ts">
const route = useRoute()
const form = reactive({ name: '', email: '', phone: '', password: '' })
const kind = ref<'client' | 'partner' | 'production'>('client')
const done = ref<any>(null)
const { busy, run } = useAction()
async function create() {
  done.value = await run(() => api(`auth/register/${kind.value}/`, { method: 'POST', body: { ...form } }))
}
</script>
<template>
  <AuthCard title="Create your account">
    <div v-if="done" class="space-y-4" role="status">
      <p class="text-sm leading-6 text-ink">{{ done.verification_required ? `We sent a verification link to ${done.email}. Open it to activate your account.` : 'Your account is ready.' }}</p>
      <p v-if="kind === 'production'" class="text-sm text-muted">After signing in, open “Set up my print shop” in Settings.</p>
      <NuxtLink :to="{ path: '/auth/sign-in', query: { email: form.email, ...route.query } }" class="btn btn-primary w-full">Go to sign in</NuxtLink>
    </div>
    <form v-else class="space-y-4" @submit.prevent="create">
      <div>
        <label class="label" for="kind">I want to</label>
        <select id="kind" v-model="kind" class="field"><option value="client">Order printing</option><option value="partner">Manage print jobs for clients</option><option value="production">Print jobs in my shop</option></select>
      </div>
      <div><label class="label" for="name">Your name</label><input id="name" v-model="form.name" class="field" autocomplete="name" required></div>
      <div><label class="label" for="email">Email</label><input id="email" v-model="form.email" type="email" class="field" autocomplete="email" required></div>
      <div><label class="label" for="phone">M-Pesa phone number</label><input id="phone" v-model="form.phone" class="field" inputmode="tel" autocomplete="tel" placeholder="07XX XXX XXX"></div>
      <div><label class="label" for="password">Password</label><input id="password" v-model="form.password" type="password" class="field" minlength="8" autocomplete="new-password" required></div>
      <button class="btn btn-primary w-full" :disabled="busy">{{ busy ? 'Creating…' : 'Create account' }}</button>
      <p class="text-center text-xs text-muted">Already registered? <NuxtLink to="/auth/sign-in" class="font-semibold text-action underline">Sign in</NuxtLink></p>
    </form>
  </AuthCard>
</template>
