<script setup lang="ts">
const route = useRoute()
const auth = useAuth()
const token = String(route.params.token)
const { data, error, loading, reload } = useResource<any>(() => api(`q/${token}/`))
const { busy, run } = useAction()
async function accept() {
  if (!auth.user.value) return navigateTo({ path: '/auth/sign-in', query: { next: route.fullPath } })
  if (await run(() => api(`q/${token}/accept/`, { method: 'POST', body: {} }), 'Quote accepted.')) reload()
}
</script>
<template>
  <PublicShell>
    <div class="mx-auto max-w-[620px]">
      <PageHeader title="Your quote" />
      <DataState :loading="loading" :error="error" @retry="reload">
        <section v-if="data" class="app-surface space-y-4 p-6">
          <p class="text-sm text-muted">{{ data.reference }} · from {{ data.manager_name }}</p>
          <ul class="text-sm text-ink"><li v-for="(item, i) in data.items || []" :key="i">{{ item.summary || item.title || item.product_name }} <span v-if="item.quantity">× {{ item.quantity }}</span></li></ul>
          <p v-if="data.price" class="text-3xl font-bold text-ink">{{ money(data.price.amount, data.price.currency) }}</p>
          <p v-if="data.ready_at" class="text-sm text-muted">Ready by {{ dateTime(data.ready_at) }}</p>
          <p v-if="data.artwork_block_reason && data.state === 'accepted'" class="rounded-lg bg-canvas p-3 text-sm text-ink">Send your artwork file to {{ data.manager_name }}. Payment opens here once they confirm it.</p>
          <button v-if="data.state === 'ok'" type="button" class="btn btn-primary w-full" :disabled="busy" @click="accept">{{ auth.user.value ? 'Accept quote' : 'Sign in to accept' }}</button>
          <p v-else class="rounded-lg bg-canvas p-3 text-sm text-ink">{{ data.detail || `This quote is ${data.state}.` }}</p>
          <p v-if="data.state === 'accepted' && !auth.user.value" class="rounded-lg bg-canvas p-3 text-sm text-ink">Sign in with the buyer account to view or pay for this quote.</p>
          <MpesaPayment v-if="data.payment_id && !data.artwork_block_reason" :payment-id="data.payment_id" :amount="data.price?.amount" @paid="reload" />
          <NuxtLink v-if="data.new_token" :to="`/q/${data.new_token}`" class="btn btn-primary w-full">See the new quote</NuxtLink>
          <NuxtLink v-if="data.job_code" :to="`/track/${data.job_code}`" class="btn btn-secondary">Track this order</NuxtLink>
        </section>
      </DataState>
    </div>
  </PublicShell>
</template>
