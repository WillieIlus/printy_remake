<script setup lang="ts">
import { ArrowLeft, ShieldAlert } from 'lucide-vue-next'
// Deliberate administrator entry. It is not part of the ordinary role chooser (auth/demo.vue) and the role switcher
// cannot reach it. Administrator is an oversight account: payment-provider simulation and demonstration tools only.
// This is a local prototype control, not authentication: there is no password, and this checkbox is not a security control.
const store = usePrototypeStore()
const acknowledged = ref(false)
function enter() {
  if (!acknowledged.value) return
  if (store.signInAdministrator()) navigateTo('/admin')
}
</script>
<template>
 <div class="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
  <div class="w-full max-w-[520px] rounded-2xl border border-line bg-surface p-7 shadow-[0_18px_50px_rgba(23,43,54,.06)] sm:p-9">
   <NuxtLink to="/auth/sign-in" class="inline-flex items-center gap-2 text-xs font-semibold text-muted hover:text-ink"><ArrowLeft :size="14" /> Back to sign in</NuxtLink>
   <p class="kicker mt-6">Restricted</p>
   <h1 class="mt-2 text-2xl font-semibold tracking-[-.04em] text-ink">Administrator demo access</h1>
   <p class="mt-2 text-sm leading-6 text-muted">The administrator account sees every fictional record and can simulate payment-provider callbacks. It is not a manager account and has no quote, quality, dispatch or assignment authority.</p>
   <label class="mt-6 flex items-start gap-3 text-sm text-ink"><input v-model="acknowledged" type="checkbox" class="mt-1" data-testid="admin-ack"><span>I understand this is a restricted fictional oversight account, and that it is not production authentication.</span></label>
   <p v-if="store.error" class="mt-4 rounded-lg border border-[#f0c9bd] bg-[#fdf3ef] p-3 text-xs text-[#9b3d24]">{{ store.error }}</p>
   <button type="button" class="btn btn-primary mt-6 w-full" :disabled="!acknowledged" @click="enter">Open administrator console</button>
   <div class="mt-4 flex gap-2 rounded-lg border border-[#e8dfd0] bg-[#fbf7ee] p-3 text-xs leading-5 text-[#806b49]"><ShieldAlert :size="16" class="mt-0.5 shrink-0" /><p>All actions are simulated and use fictional data.</p></div>
  </div>
 </div>
</template>
