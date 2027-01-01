<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import InsetSurface from '~/components/ui/InsetSurface.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import StatusBadge from '~/components/shared/StatusBadge.vue'
import { useAdminStore } from '~/stores/admin'
import { formatDate, formatDateTime } from '~/utils/format'
import type { AdminAuditEntry, AdminUserDetail } from '~/types'

definePageMeta({ layout: 'app', role: 'admin' })

const route = useRoute()
const id = Number(route.params.id)
const admin = useAdminStore()

const loading = ref(true)
const error = ref<string | null>(null)
const user = ref<AdminUserDetail | null>(null)

const audit = computed<AdminAuditEntry[]>(() => user.value?.audit_history ?? [])

async function load() {
  loading.value = true
  error.value = null
  try {
    user.value = await admin.fetchUser(id)
  } catch (err) {
    error.value = (err as Error).message ?? 'Could not load the user.'
  } finally {
    loading.value = false
  }
}

onMounted(load)
watch(() => route.params.id, load)

function auditLabel(entry: AdminAuditEntry): string {
  if (entry.message) return entry.message
  const parts = [entry.action, entry.reason].filter(Boolean)
  return parts.join(' — ') || 'Admin action'
}
</script>

<template>
  <div>
    <div class="mb-4">
      <NuxtLink to="/admin/users" class="text-xs font-semibold text-muted hover:text-brand">
        ← Back to users
      </NuxtLink>
    </div>

    <BaseSkeleton v-if="loading" :lines="5" />
    <BaseErrorState v-else-if="error" title="User unavailable" :message="error" @retry="load" />

    <div v-else-if="user" class="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
      <div class="space-y-4">
        <RaisedSurface class="p-5">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 class="text-xl font-bold">{{ user.name }}</h1>
              <p class="text-xs text-muted">#{{ user.id }} · {{ user.username || user.email }}</p>
              <div class="mt-2 flex flex-wrap gap-1.5">
                <BaseBadge tone="brand">{{ user.role_label || user.role }}</BaseBadge>
                <BaseBadge :tone="user.is_active ? 'success' : 'danger'">
                  {{ user.is_active ? 'Active account' : 'Inactive account' }}
                </BaseBadge>
                <BaseBadge :tone="user.is_email_verified ? 'success' : 'warning'">
                  {{ user.is_email_verified ? 'Email verified' : 'Email unverified' }}
                </BaseBadge>
                <BaseBadge v-if="user.is_phone_verified" tone="success">Phone verified</BaseBadge>
                <StatusBadge v-if="user.verification_status" :status="user.verification_status" />
              </div>
            </div>
            <div class="text-right text-xs text-muted">
              <p>Joined {{ formatDate(user.date_joined) }}</p>
              <p class="mt-1">Last sign-in {{ user.last_login ? formatDateTime(user.last_login) : 'never' }}</p>
            </div>
          </div>

          <dl class="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
            <div><dt class="text-xs text-muted">Email</dt><dd class="text-sm font-bold">{{ user.email }}</dd></div>
            <div><dt class="text-xs text-muted">Phone</dt><dd class="text-sm font-bold">{{ user.phone || '—' }}</dd></div>
            <div><dt class="text-xs text-muted">City</dt><dd class="text-sm font-bold">{{ user.city || '—' }}</dd></div>
            <div>
              <dt class="text-xs text-muted">Speciality</dt>
              <dd class="text-sm font-bold">{{ user.manager_speciality || '—' }}</dd>
            </div>
          </dl>
        </RaisedSurface>

        <RaisedSurface class="p-5">
          <p class="label-caps mb-3">Administrative audit trail</p>
          <p v-if="!audit.length" class="text-xs text-muted">No administrative actions recorded for this account.</p>
          <ul v-else class="space-y-2">
            <li v-for="(entry, index) in audit" :key="index" class="neu-inset-sm p-3 text-xs">
              <p class="font-bold">{{ auditLabel(entry) }}</p>
              <p class="mt-1 text-muted">
                {{ entry.actor_name || 'System' }}
                <template v-if="entry.at"> · {{ formatDateTime(entry.at) }}</template>
              </p>
            </li>
          </ul>
        </RaisedSurface>

        <RaisedSurface v-if="user.managed_jobs.length" class="p-5">
          <p class="label-caps mb-3">Recent Job Tickets</p>
          <ul class="space-y-2">
            <li
              v-for="(job, index) in user.managed_jobs.slice(0, 8)"
              :key="index"
              class="neu-inset-sm flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
            >
              <span class="font-bold text-brand">{{ job.managed_reference ?? job.reference }}</span>
              <span class="min-w-0 flex-1 truncate font-semibold">{{ job.title }}</span>
              <span class="text-muted">{{ job.status }}</span>
            </li>
          </ul>
        </RaisedSurface>
      </div>

      <div class="space-y-4">
        <InsetSurface class="p-4">
          <p class="text-sm font-bold">Capabilities</p>
          <ul class="mt-2 space-y-1.5 text-xs">
            <li v-for="(enabled, name) in user.capabilities" :key="name" class="flex items-center justify-between">
              <span class="text-ink-2">{{ name }}</span>
              <BaseBadge :tone="enabled ? 'success' : 'neutral'">{{ enabled ? 'on' : 'off' }}</BaseBadge>
            </li>
          </ul>
        </InsetSurface>

        <RaisedSurface v-if="user.shops.length" class="p-4">
          <p class="label-caps mb-3">Print shops</p>
          <ul class="space-y-2">
            <li v-for="shop in user.shops" :key="shop.id" class="neu-inset-sm p-3 text-xs">
              <p class="font-bold">{{ shop.name }}</p>
              <p class="mt-1 text-muted">{{ shop.city }} · {{ shop.status }}</p>
            </li>
          </ul>
        </RaisedSurface>

        <InsetSurface class="p-4">
          <p class="text-sm font-bold">Administrative rules</p>
          <ul class="mt-2 space-y-2 text-xs text-ink-2">
            <li>• Accounts are read-only here; suspensions happen through Django ops.</li>
            <li>• Date joined and last sign-in are distinct and never merged.</li>
            <li>• Verification decisions are recorded on the verification queues.</li>
            <li>• Records are never silently deleted.</li>
          </ul>
        </InsetSurface>
      </div>
    </div>
  </div>
</template>
