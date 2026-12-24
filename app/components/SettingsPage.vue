<script setup lang="ts">
const auth = useAuth()
const form = reactive({ current_password: '', new_password: '', confirm: '' })
const { busy, run } = useAction()
const toast = useToast()
async function uploadPhoto(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  const form = new FormData()
  form.append('avatar', file)
  if (await run(() => api('profiles/me/avatar/', { method: 'POST', body: form }), 'Photo saved.')) auth.fetchMe()
}
async function changePassword() {
  if (form.new_password !== form.confirm) return toast.show('The new passwords do not match.', 'error')
  const ok = await run(() => api('auth/password-change/', { method: 'POST', body: { current_password: form.current_password, new_password: form.new_password } }), 'Password changed. Sign in again if asked.')
  if (ok) Object.assign(form, { current_password: '', new_password: '', confirm: '' })
}
</script>
<template>
  <div>
    <PageHeader title="Settings" subtitle="Your account details and password." />
    <div class="grid items-start gap-5 lg:grid-cols-2">
      <section class="app-surface p-5">
        <h2 class="font-bold text-ink">Account</h2>
        <div class="mt-4 flex items-center gap-4">
          <ChatAvatar :name="auth.user.value?.name || auth.user.value?.email" :src="auth.user.value?.avatar" :size="64" />
          <div>
            <label class="btn btn-secondary cursor-pointer" :class="{ 'opacity-60': busy }">{{ auth.user.value?.avatar ? 'Change photo' : 'Add a photo' }}<input type="file" class="sr-only" accept="image/png,image/jpeg,image/webp" :disabled="busy" @change="uploadPhoto"></label>
            <p class="mt-1 text-xs text-muted">Shown next to your name in Messages. PNG, JPG or WebP, up to 5 MB.</p>
          </div>
        </div>
        <dl class="mt-4 space-y-3 text-sm">
          <div><dt class="mini-label">Name</dt><dd class="text-ink">{{ auth.user.value?.name || '—' }}</dd></div>
          <div><dt class="mini-label">Email</dt><dd class="break-all text-ink">{{ auth.user.value?.email }} · {{ auth.user.value?.is_email_verified ? 'verified' : 'not verified' }}</dd></div>
          <div><dt class="mini-label">Phone</dt><dd class="text-ink">{{ auth.user.value?.phone || '—' }}</dd></div>
        </dl>
      </section>
      <form class="app-surface space-y-3 p-5" @submit.prevent="changePassword">
        <h2 class="font-bold text-ink">Change password</h2>
        <div><label class="label" for="pw-old">Current password</label><input id="pw-old" v-model="form.current_password" type="password" autocomplete="current-password" class="field" required></div>
        <div><label class="label" for="pw-new">New password</label><input id="pw-new" v-model="form.new_password" type="password" autocomplete="new-password" class="field" minlength="8" required></div>
        <div><label class="label" for="pw-confirm">Confirm new password</label><input id="pw-confirm" v-model="form.confirm" type="password" autocomplete="new-password" class="field" minlength="8" required></div>
        <button class="btn btn-primary" :disabled="busy">Change password</button>
      </form>
      <slot />
    </div>
  </div>
</template>
