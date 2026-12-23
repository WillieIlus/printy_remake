<script setup lang="ts">
// The signed single-job link a client can use without signing in.
const props = defineProps<{ requestId: number }>()
const path = `client-portal/manager/quote-requests/${props.requestId}/link/`
const link = useResource<any>(() => api(path))
const { busy, run } = useAction()
async function send() {
  if (await run(() => api(path, { method: 'POST', body: {} }), 'Client link created.')) link.reload()
}
async function revoke() {
  if (await run(() => api(`client-portal/manager/links/${link.data.value.link_id}/revoke/`, { method: 'POST', body: {} }), 'Link revoked.')) link.reload()
}
</script>
<template>
  <section class="app-surface p-5">
    <h2 class="font-bold text-ink">Client link</h2>
    <DataState :loading="link.loading.value" :error="link.error.value" @retry="link.reload">
      <template v-if="link.data.value?.is_active">
        <a :href="`/client/${link.data.value.token}`" target="_blank" rel="noopener" class="mt-2 block break-all text-xs text-action underline">{{ link.data.value.url }}</a>
        <p class="mt-2 text-xs text-muted">{{ words(link.data.value.status) }}<span v-if="link.data.value.expires_at"> · expires {{ dateTime(link.data.value.expires_at) }}</span></p>
      </template>
      <p v-else class="mt-2 text-sm text-muted">Send the client a link to follow and pay for this order without signing in.</p>
      <div class="mt-3 flex flex-wrap gap-2">
        <button type="button" class="btn btn-secondary" :disabled="busy" @click="send">{{ link.data.value?.is_active ? 'Replace and resend' : 'Send client link' }}</button>
        <button v-if="link.data.value?.is_active" type="button" class="btn btn-quiet" :disabled="busy" @click="revoke">Revoke</button>
      </div>
    </DataState>
  </section>
</template>
