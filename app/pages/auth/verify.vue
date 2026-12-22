<script setup lang="ts">
// Email verification landing page. In production the link arrives by email, is single use, and expires.
// In this prototype the link is opened from the calculator's simulated step; the claim is simulated locally.
const route = useRoute()
const store = usePrototypeStore()
const state = ref<'checking' | 'missing' | 'failed'>('checking')
const message = ref('')
const pendingId = ref<string | undefined>()
const resent = ref<{ token: string; email: string } | null>(null)

onMounted(() => {
  const token = typeof route.query.token === 'string' ? route.query.token : ''
  if (!token) {
    state.value = 'missing'
    message.value = 'This page needs the verification link from your email.'
    return
  }
  const outcome = store.claimVerifiedRequest(token)
  if (outcome.ok) { navigateTo(`/buyer/jobs/${outcome.jobId}`); return }
  state.value = 'failed'
  message.value = outcome.message
  pendingId.value = outcome.pendingId
})

function sendNewLink() {
  if (!pendingId.value) return
  const next = store.resendVerificationLink(pendingId.value)
  if (next) resent.value = next
}
function openNewLink() {
  if (resent.value) navigateTo(`/auth/verify?token=${encodeURIComponent(resent.value.token)}`)
}
</script>
<template>
  <PublicShell>
    <div class="mx-auto max-w-[560px] py-10">
      <section class="app-surface p-6 sm:p-8" data-testid="verify-state" aria-live="polite">
        <p class="kicker">Email verification</p>
        <h1 class="page-title mt-2 text-2xl">{{ state === 'checking' ? 'Confirming your request…' : state === 'missing' ? 'No link found' : 'We could not confirm this link' }}</h1>
        <p v-if="state !== 'checking'" class="mt-3 text-sm leading-6 text-muted" role="status">{{ message }}</p>
        <p class="mt-4 rounded-lg border border-[#e9ddca] bg-[#fbf7ee] p-3 text-xs leading-5 text-[#806b49]">
          Prototype simulation: no email is sent here. Real verification needs the email service and server-side link checks.
        </p>
        <div v-if="state === 'failed'" class="mt-6 flex flex-col gap-2 sm:flex-row">
          <button v-if="pendingId && !resent" type="button" class="btn btn-primary" data-testid="send-new-link" @click="sendNewLink">Send a new link</button>
          <button v-if="resent" type="button" class="btn btn-primary" data-testid="open-new-link" @click="openNewLink">Open the new link (simulated)</button>
          <NuxtLink to="/auth/sign-in" class="btn btn-secondary">Sign in</NuxtLink>
        </div>
        <div v-if="state === 'missing'" class="mt-6">
          <NuxtLink to="/quote" class="btn btn-primary">Open the calculator</NuxtLink>
        </div>
      </section>
    </div>
  </PublicShell>
</template>
