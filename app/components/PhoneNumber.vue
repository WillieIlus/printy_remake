<script setup lang="ts">
// Your own number, confirmed with a code by SMS. printy_api stores it only after the right code.
const auth = useAuth()
const { busy, run } = useAction()
const toast = useToast()
const verified = computed(() => !!auth.user.value?.is_phone_verified)
const editing = ref(false)
const phone = ref('')
const code = ref('')
const sent = ref(false)
function edit() {
  phone.value = auth.user.value?.phone || ''
  code.value = ''
  sent.value = false
  editing.value = true
}
async function sendCode() {
  const answer = await run(() => api('profiles/me/phone/', { method: 'POST', body: { phone: phone.value } })
    // Older versions of printy_api cannot do this yet.
    .catch((e) => { throw e?.response?.status === 404 ? { data: { detail: 'Confirming a phone number is not available yet.' } } : e }))
  if (!answer) return
  sent.value = true
  code.value = ''
  toast.show(answer.detail)
}
async function confirm() {
  if (!await run(() => api('profiles/me/phone/verify/', { method: 'POST', body: { phone: phone.value, code: code.value.trim() } }), 'Phone number confirmed.')) return
  editing.value = false
  auth.fetchMe()
}
</script>
<template>
  <div>
    <dt class="mini-label">Phone</dt>
    <dd class="text-ink">
      <template v-if="!editing">
        {{ auth.user.value?.phone || '—' }}<template v-if="auth.user.value?.phone"> · {{ verified ? 'verified' : 'not verified' }}</template>
        <button type="button" class="btn btn-secondary mt-2 flex" @click="edit">{{ !auth.user.value?.phone ? 'Add a phone number' : verified ? 'Change number' : 'Confirm this number' }}</button>
      </template>
      <form v-else-if="!sent" class="mt-1 space-y-2" @submit.prevent="sendCode">
        <label class="sr-only" for="phone-number">Phone number</label>
        <input id="phone-number" v-model="phone" class="field max-w-xs" type="tel" inputmode="tel" autocomplete="tel" placeholder="0712 345 678" required>
        <p class="text-xs text-muted">We send a code by SMS. The number is saved once you type it in.</p>
        <div class="flex flex-wrap gap-2"><button class="btn btn-primary" :disabled="busy">Send code</button><button type="button" class="btn btn-quiet" @click="editing = false">Cancel</button></div>
      </form>
      <form v-else class="mt-1 space-y-2" @submit.prevent="confirm">
        <label class="label" for="phone-code">Code sent to {{ phone }}</label>
        <input id="phone-code" v-model="code" class="field max-w-40 font-bold tracking-[.18em]" inputmode="numeric" autocomplete="one-time-code" maxlength="8" required>
        <div class="flex flex-wrap gap-2">
          <button class="btn btn-primary" :disabled="busy">Confirm</button>
          <button type="button" class="btn btn-quiet" :disabled="busy" @click="sendCode">Send again</button>
          <button type="button" class="btn btn-quiet" @click="sent = false">Other number</button>
        </div>
      </form>
    </dd>
  </div>
</template>
