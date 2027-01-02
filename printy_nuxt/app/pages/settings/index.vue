<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { Camera, Share2, ShieldCheck } from 'lucide-vue-next'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import InsetSurface from '~/components/ui/InsetSurface.vue'
import BaseButton from '~/components/ui/BaseButton.vue'
import BaseInput from '~/components/ui/BaseInput.vue'
import BaseSelect from '~/components/ui/BaseSelect.vue'
import BaseAvatar from '~/components/ui/BaseAvatar.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import StatusBadge from '~/components/shared/StatusBadge.vue'
import ConfirmationDialog from '~/components/shared/ConfirmationDialog.vue'
import { useAuthStore } from '~/stores/auth'
import { roleLabel } from '~/utils/navigation'
import { formatDate, formatDateTime } from '~/utils/format'

definePageMeta({ layout: 'app' })

const auth = useAuthStore()
const toast = useToastStore()

/* Referral loop (screen 08): code + counts come from GET /auth/me; no rewards are promised. */
const referralCode = computed(() => auth.currentUser?.referral_code ?? '')
const referralLink = computed(() => {
  if (!referralCode.value) return ''
  // /settings is client-rendered (ssr:false route rule), so window is safe;
  // the guard keeps SSR prerender of the shell harmless.
  const origin = import.meta.client ? window.location.origin : 'https://printy.ke'
  return `${origin}/share/${referralCode.value}`
})
const referralStats = computed(() => [
  { label: 'Job Tickets via your link', value: auth.currentUser?.referral_requests ?? 0 },
  { label: 'Friends joined', value: auth.currentUser?.referral_signups ?? 0 },
  { label: 'Joined and created a ticket', value: auth.currentUser?.referral_active ?? 0 },
])
function shareOnWhatsApp() {
  const text = encodeURIComponent(
    `Print your job on Printy — I manage it from quote to delivery: ${referralLink.value}`,
  )
  window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener')
}
async function copyLink() {
  if (!referralLink.value) return
  try {
    await navigator.clipboard.writeText(referralLink.value)
    toast.success('Link copied', 'Send it to a friend on WhatsApp.')
  } catch {
    toast.error('Could not copy', 'Select the link text and copy it manually.')
  }
}

const profile = reactive({
  first_name: auth.currentUser?.first_name ?? '',
  last_name: auth.currentUser?.last_name ?? '',
  email: auth.currentUser?.email ?? '',
  phone: auth.currentUser?.phone ?? '',
})

const phone = computed(() => profile.phone.trim())

/* Photo (design 08: "Add a photo (PNG, JPG or WebP, up to 5 MB)"). */
const photoInput = ref<HTMLInputElement | null>(null)
const uploadingPhoto = ref(false)
function pickPhoto() {
  photoInput.value?.click()
}
async function onPhotoChosen(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (!/\.(png|jpe?g|webp)$/i.test(file.name)) {
    toast.error('Unsupported file', 'Choose a PNG, JPG or WebP image.')
    return
  }
  if (file.size > 5 * 1024 * 1024) {
    toast.error('Photo too large', 'Choose an image of 5 MB or less.')
    return
  }
  uploadingPhoto.value = true
  try {
    const api = useApi()
    const body = new FormData()
    body.append('avatar', file)
    await api.post('/profiles/me/avatar/', body)
    await auth.refreshUser()
    toast.success('Photo updated')
  } catch (err) {
    toast.error('Upload failed', (err as { message?: string }).message ?? 'Try another image.')
  } finally {
    uploadingPhoto.value = false
  }
}

/* Phone verification (design 08: PHONE · not verified + "Verify this number").
   Number travels with the profile; codes go to /auth/phone/request-code/ then
   /auth/phone/verify/. OTP can be paused server-side (503 otp_paused). */
const phoneVerified = computed(() => auth.currentUser?.is_phone_verified === true)
const phoneDirty = computed(
  () => (auth.currentUser?.phone ?? '') !== profile.phone.trim(),
)
const phoneState = reactive({
  phase: 'idle' as 'idle' | 'awaiting-code',
  busy: false,
  error: null as string | null,
  code: '',
})
async function requestCode() {
  phoneState.busy = true
  phoneState.error = null
  try {
    const api = useApi()
    await api.post('/auth/phone/request-code/', {})
    phoneState.phase = 'awaiting-code'
    toast.success('Code sent', 'Check the API console for the local demo code.')
  } catch (err) {
    const e = err as { message?: string }
    phoneState.error = e.message ?? 'Could not send a code.'
  } finally {
    phoneState.busy = false
  }
}
async function confirmCode() {
  phoneState.busy = true
  phoneState.error = null
  try {
    const api = useApi()
    await api.post('/auth/phone/verify/', { code: phoneState.code.trim() })
    await auth.refreshUser()
    phoneState.phase = 'idle'
    phoneState.code = ''
    toast.success('Phone verified')
  } catch (err) {
    const e = err as { message?: string }
    phoneState.error = e.message ?? 'Could not verify the code.'
  } finally {
    phoneState.busy = false
  }
}

const password = reactive({ current: '', next: '', confirm: '' })
const savingProfile = ref(false)
const savingPassword = ref(false)
const profileError = ref<string | null>(null)
const passwordError = ref<string | null>(null)
const passwordDone = ref(false)
const confirmSignOut = ref(false)

async function saveProfile() {
  savingProfile.value = true
  profileError.value = null
  try {
    await auth.updateProfile({ ...profile })
    toast.success('Profile updated')
  } catch (err) {
    profileError.value = (err as { message?: string }).message ?? 'Could not save the profile.'
  } finally {
    savingProfile.value = false
  }
}

async function changePassword() {
  passwordError.value = null
  if (password.next.length < 10) {
    passwordError.value = 'Use at least 10 characters. Don\'t use only numbers, a common password, or your email address or name.'
    return
  }
  if (password.next !== password.confirm) {
    passwordError.value = 'The passwords do not match.'
    return
  }
  savingPassword.value = true
  try {
    await auth.changePassword(password.current, password.next)
    passwordDone.value = true
    password.current = password.next = password.confirm = ''
    toast.success('Password changed')
  } catch (err) {
    passwordError.value = (err as { message?: string }).message ?? 'Could not change the password.'
  } finally {
    savingPassword.value = false
  }
}

const user = computed(() => auth.currentUser)
const ROLE_LABELS: Record<string, string> = {
  buyer: 'Client (buyer)',
  manager: 'Print manager',
  printer: 'Print partner (shop)',
  admin: 'Administrator',
}
// Only the roles the account actually holds (GET /auth/me/ `roles`). Offering
// others sends an active-role header the backend rejects.
const roleOptions = computed(() =>
  auth.heldRoles.map((role) => ({ value: role, label: ROLE_LABELS[role] ?? role })),
)
const activeRole = computed({
  get: () => auth.activeRole ?? auth.heldRoles[0] ?? 'buyer',
  set: (value: string) => auth.setRole(value),
})
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <h1 class="text-2xl font-bold tracking-tight">Account settings</h1>
    <p class="mt-1.5 text-sm text-muted">Your profile, contact details and session.</p>

    <div class="mt-6 space-y-4">
      <RaisedSurface class="p-5">
        <div class="flex items-center gap-4">
          <BaseAvatar :name="auth.fullName" :src="user?.avatar_url ?? null" size="lg" />
          <input
            ref="photoInput"
            type="file"
            accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
            class="hidden"
            @change="onPhotoChosen"
          >
          <div>
            <button
              type="button"
              class="flex items-center gap-1.5 text-xs font-bold text-brand hover:text-brand-2"
              :disabled="uploadingPhoto"
              @click="pickPhoto"
            >
              <Camera :size="14" />
              {{ uploadingPhoto ? 'Uploading…' : 'Add a photo' }}
            </button>
            <p class="mt-0.5 text-[11px] text-muted">PNG, JPG or WebP, up to 5 MB</p>
          </div>
          <div>
            <p class="text-base font-bold">{{ auth.fullName }}</p>
            <p class="text-xs text-muted">{{ user?.email }}</p>
            <div class="mt-2 flex flex-wrap gap-1.5">
              <StatusBadge :status="user?.account_status ?? 'active'" />
              <StatusBadge :status="user?.verification_status ?? 'pending'" />
              <BaseBadge tone="brand">{{ roleLabel(auth.activeRole) }}</BaseBadge>
            </div>
          </div>
        </div>
        <dl class="mt-4 grid gap-3 border-t border-line pt-4 text-xs sm:grid-cols-2">
          <div>
            <dt class="text-muted">Date joined</dt>
            <dd class="mt-0.5 font-bold">{{ user ? formatDate(user.date_joined) : '—' }}</dd>
          </div>
          <div>
            <dt class="text-muted">Last active</dt>
            <dd class="mt-0.5 font-bold">
              {{ user?.last_active ? formatDateTime(user.last_active) : 'Never signed in' }}
            </dd>
          </div>
        </dl>
      </RaisedSurface>

      <RaisedSurface class="p-5">
        <p class="label-caps mb-3">Active role</p>
        <p class="mb-3 text-xs text-muted">
          Switching role changes the workspace and the data you can see. The
          backend still enforces every permission.
        </p>
        <BaseSelect v-model="activeRole" :options="roleOptions" />
      </RaisedSurface>

      <RaisedSurface class="p-5">
        <p class="label-caps mb-3">Profile</p>
        <p v-if="profileError" class="mb-3 text-sm font-semibold text-danger">{{ profileError }}</p>
        <div class="grid gap-4 sm:grid-cols-2">
          <BaseInput v-model="profile.first_name" label="First name" />
          <BaseInput v-model="profile.last_name" label="Last name" />
          <BaseInput v-model="profile.email" label="Email address" type="email" />
          <div>
            <BaseInput v-model="profile.phone" label="Phone" type="tel" />
            <p class="mt-1 flex items-center gap-1 text-[11px] font-semibold">
              <ShieldCheck
                :size="13"
                :class="phoneVerified ? 'text-success' : 'text-muted'"
              />
              <span :class="phoneVerified ? 'text-success' : 'text-muted'">
                {{ phoneVerified ? '· verified' : '· not verified' }}
              </span>
            </p>
          </div>
        </div>

        <div
          v-if="phone && !phoneVerified"
          class="neu-inset-sm mt-4 p-4"
        >
          <p v-if="phoneDirty" class="text-xs leading-5 text-muted">
            Save your profile to update the number, then verify it.
          </p>
          <template v-else>
            <p class="text-xs font-bold text-ink">Verify this number</p>
            <p class="mt-1 text-xs leading-5 text-muted">
              We text a 6-digit code to {{ phone }}. Verified numbers can receive
              payout confirmations.
            </p>
            <div v-if="phoneState.phase === 'awaiting-code'" class="mt-3 flex flex-wrap items-center gap-2">
              <BaseInput
                v-model="phoneState.code"
                label="6-digit code"
                class="w-40"
                inputmode="numeric"
              />
              <BaseButton size="sm" variant="brand" :loading="phoneState.busy" @click="confirmCode">
                Confirm code
              </BaseButton>
              <BaseButton size="sm" :disabled="phoneState.busy" @click="requestCode">
                Resend
              </BaseButton>
            </div>
            <BaseButton
              v-else
              size="sm"
              class="mt-3"
              :loading="phoneState.busy"
              @click="requestCode"
            >
              Verify this number
            </BaseButton>
            <p v-if="phoneState.error" class="mt-2 text-xs font-semibold text-danger">
              {{ phoneState.error }}
            </p>
          </template>
        </div>

        <div class="mt-4 flex justify-end">
          <BaseButton variant="brand" :loading="savingProfile" @click="saveProfile">
            Save profile
          </BaseButton>
        </div>
      </RaisedSurface>

      <RaisedSurface class="p-5">
        <p class="label-caps mb-3">Change password</p>
        <p v-if="passwordError" class="mb-3 text-sm font-semibold text-danger">{{ passwordError }}</p>
        <p v-if="passwordDone" class="mb-3 text-sm font-semibold text-success">
          Your password has been changed.
        </p>
        <div class="grid gap-4 sm:grid-cols-3">
          <BaseInput v-model="password.current" label="Current" type="password" autocomplete="current-password" />
          <BaseInput v-model="password.next" label="New" type="password" autocomplete="new-password" />
          <BaseInput v-model="password.confirm" label="Confirm" type="password" autocomplete="new-password" />
        </div>
        <div class="mt-4 flex justify-end">
          <BaseButton :loading="savingPassword" @click="changePassword">Update password</BaseButton>
        </div>
      </RaisedSurface>

      <RaisedSurface v-if="referralCode" class="p-5">
        <div class="flex items-center justify-between gap-3">
          <p class="label-caps mb-0">Share Printy with a friend</p>
          <Share2 :size="18" class="text-brand" />
        </div>
        <p class="mt-2 text-xs leading-5 text-muted">
          Send your link on WhatsApp. Friends who create a Job Ticket or sign up
          through it are linked to you. We do not promise rewards.
        </p>
        <div class="mt-3 flex flex-wrap items-center gap-2">
          <code class="neu-inset-sm min-w-0 flex-1 truncate px-3 py-2 text-xs text-ink-2">{{ referralLink }}</code>
          <BaseButton size="sm" @click="copyLink">Copy</BaseButton>
          <BaseButton size="sm" variant="brand" @click="shareOnWhatsApp">Share on WhatsApp</BaseButton>
        </div>
        <dl class="mt-4 grid grid-cols-3 gap-3">
          <div v-for="stat in referralStats" :key="stat.label">
            <dt class="mini-label">{{ stat.label }}</dt>
            <dd class="mt-1 tabular-nums text-xl font-bold text-ink">{{ stat.value }}</dd>
          </div>
        </dl>
      </RaisedSurface>

      <RaisedSurface class="p-5">
        <InsetSurface class="flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <p class="text-sm font-bold">Sign out of this device</p>
            <p class="text-xs text-muted">Your session cookie is cleared on the server.</p>
          </div>
          <BaseButton variant="danger" @click="confirmSignOut = true">Sign out</BaseButton>
        </InsetSurface>
      </RaisedSurface>
    </div>

    <ConfirmationDialog
      :open="confirmSignOut"
      title="Sign out?"
      message="You will need to sign in again to reach your workspace."
      confirm-label="Sign out"
      @cancel="confirmSignOut = false"
      @confirm="auth.signOut()"
    />
  </div>
</template>
