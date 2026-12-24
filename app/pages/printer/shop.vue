<script setup lang="ts">
// Creates the shop and edits its rate card. Every price, preview and readiness rule comes from the backend.
const auth = useAuth()
const shops = useResource(async () => asList(await api('shops/')))
const card = useResource<any>(async () => ((await api('shops/')).count ? api('shops/rate-card/setup/') : null))
const shop = computed<any>(() => shops.data.value?.[0])
const create = reactive({ name: '', city: '', service_area: '', phone_number: '' })
const details = reactive<Record<string, any>>({ shop_name: '', whatsapp_number: '', location_area: '', standard_turnaround_hours: '' })
const papers = ref<any[]>([])
const finishings = ref<any[]>([])
watch(card.data, (value: any) => {
  if (!value) return
  Object.assign(details, value.shop_details)
  papers.value = value.paper_rows.map((r: any) => ({ ...r }))
  finishings.value = value.finishing_rows.map((r: any) => ({ ...r }))
})
const { busy, run } = useAction()
// Clients can only be offered a faster print when the shop says it can do one.
const speeds = ref<any[]>([])
const loadSpeeds = async () => { if (shop.value) speeds.value = (await api('pricing/shop-speed-settings/', { query: { shop: shop.value.id } }).catch(() => ({}))).tiers || [] }
watch(shop, loadSpeeds)
async function saveSpeeds() {
  const tiers = speeds.value.map(t => ({ key: t.key, enabled: t.enabled, hours: t.hours || null }))
  const result = await run(() => api('pricing/shop-speed-settings/', { method: 'POST', body: { shop: shop.value.id, tiers } }), 'Speeds saved.')
  if (result) speeds.value = result.tiers
}

async function createShop() {
  if (!(await run(() => api('shops/', { method: 'POST', body: { ...create } }), 'Shop created. Now add your prices.'))) return
  await auth.fetchMe()
  await Promise.all([shops.reload(), card.reload()])
}
const PAPER_KEYS = ['key', 'id', 'label', 'paper_name', 'gsm', 'paper_type', 'category', 'size', 'paper_base_price', 'single_print_base', 'double_print_base', 'heavy_paper_surcharge', 'surcharge_threshold_gsm', 'single_side_price', 'double_side_price', 'override_single_print', 'override_double_print', 'override_surcharge', 'supports_double_side', 'quantity_in_stock', 'active']
const pick = (row: any, keys: string[]) => Object.fromEntries(keys.filter(k => row[k] !== undefined && row[k] !== '').map(k => [k, row[k]]))
async function save() {
  const body = {
    shop_slug: shop.value.slug,
    expected_version: card.data.value.version,
    paper_rows: papers.value.map(r => pick(r, PAPER_KEYS)),
    finishing_rows: finishings.value.map(r => pick(r, ['key', 'id', 'label', 'name', 'pricing_mode', 'unit', 'price', 'minimum_charge', 'override_rate', 'override_minimum', 'active'])),
    shop_details: Object.fromEntries(Object.entries(details).filter(([, v]) => v !== '')),
  }
  const result = await run(() => api('shops/rate-card/setup/', { method: 'PATCH', body }), 'Price list saved.')
  if (result) card.data.value = result
}
async function goLive() {
  if (await run(() => api('shops/rate-card/onboarding-complete/', { method: 'POST', body: { shop_slug: shop.value.slug } }), 'Price list confirmed. An administrator will approve your shop.')) card.reload()
}
</script>
<template>
  <AppShell>
    <PageHeader title="My shop" subtitle="Your shop details and price list. Printy prices jobs from what you enter here." />
    <DataState :loading="shops.loading.value" :error="shops.error.value" @retry="shops.reload">
      <form v-if="!shop" class="app-surface max-w-xl space-y-3 p-5" @submit.prevent="createShop">
        <h2 class="font-bold text-ink">Create your shop</h2>
        <div><label class="label" for="s-name">Shop name</label><input id="s-name" v-model="create.name" class="field" required></div>
        <div><label class="label" for="s-city">City</label><input id="s-city" v-model="create.city" class="field" required></div>
        <div><label class="label" for="s-area">Areas served</label><input id="s-area" v-model="create.service_area" class="field"></div>
        <div><label class="label" for="s-phone">Phone</label><input id="s-phone" v-model="create.phone_number" class="field" required></div>
        <button class="btn btn-primary" :disabled="busy">Create shop</button>
      </form>
      <DataState v-else :loading="card.loading.value" :error="card.error.value" @retry="card.reload">
        <form v-if="card.data.value" class="space-y-5" @submit.prevent="save">
          <section class="app-surface p-5">
            <h2 class="font-bold text-ink">{{ shop.name }} <StatusBadge :status="card.data.value.is_confirmed ? 'confirmed' : 'pending'" :label="card.data.value.is_confirmed ? 'Price list confirmed' : 'Price list not confirmed'" /></h2>
            <div class="mt-3 grid gap-3 sm:grid-cols-2">
              <div><label class="label" for="d-name">Shop name</label><input id="d-name" v-model="details.shop_name" class="field"></div>
              <div><label class="label" for="d-wa">WhatsApp number</label><input id="d-wa" v-model="details.whatsapp_number" class="field"></div>
              <div><label class="label" for="d-loc">Location</label><input id="d-loc" v-model="details.location_area" class="field"></div>
              <div><label class="label" for="d-hours">Standard turnaround (business hours)</label><input id="d-hours" v-model.number="details.standard_turnaround_hours" type="number" min="1" class="field"></div>
            </div>
          </section>
          <section class="app-surface overflow-x-auto p-5">
            <h2 class="font-bold text-ink">Paper and printing (KES per sheet)</h2>
            <table class="mt-3 w-full min-w-[640px] text-left text-sm [&_td]:py-1 [&_td]:pr-3 [&_th]:pr-4">
              <thead><tr class="mini-label"><th class="py-2">Offer</th><th>Paper</th><th>Paper cost</th><th>Print 1 side</th><th>Print 2 sides</th></tr></thead>
              <tbody>
                <tr v-for="row in papers" :key="row.key" class="border-t border-line">
                  <td class="py-2"><input v-model="row.active" type="checkbox" :aria-label="`Offer ${row.label}`"></td>
                  <td>{{ row.label }} <span class="text-xs text-muted">{{ row.size }}</span></td>
                  <td><input v-model="row.paper_base_price" type="number" min="0" step="0.01" class="field w-28" :aria-label="`${row.label} paper cost`"></td>
                  <td><input v-model="row.single_print_base" type="number" min="0" step="0.01" class="field w-28" :aria-label="`${row.label} single sided`"></td>
                  <td><input v-model="row.double_print_base" type="number" min="0" step="0.01" class="field w-28" :aria-label="`${row.label} double sided`"></td>
                </tr>
              </tbody>
            </table>
          </section>
          <section class="app-surface overflow-x-auto p-5">
            <h2 class="font-bold text-ink">Finishing (KES)</h2>
            <table class="mt-3 w-full min-w-[520px] text-left text-sm [&_td]:py-1 [&_td]:pr-3 [&_th]:pr-4">
              <thead><tr class="mini-label"><th class="py-2">Offer</th><th>Finishing</th><th>Price</th><th>Minimum charge</th></tr></thead>
              <tbody>
                <tr v-for="row in finishings" :key="row.key" class="border-t border-line">
                  <td class="py-2"><input v-model="row.active" type="checkbox" :aria-label="`Offer ${row.label}`"></td>
                  <td>{{ row.label }} <span class="text-xs text-muted">per {{ row.unit }}</span></td>
                  <td><input v-model="row.price" type="number" min="0" step="0.01" class="field w-28" :aria-label="`${row.label} price`"></td>
                  <td><input v-model="row.minimum_charge" type="number" min="0" step="0.01" class="field w-28" :aria-label="`${row.label} minimum`"></td>
                </tr>
              </tbody>
            </table>
          </section>
          <div class="flex flex-wrap gap-3"><button class="btn btn-primary" :disabled="busy">Save price list</button><button type="button" class="btn btn-secondary" :disabled="busy" @click="goLive">Confirm and go live</button></div>
        </form>
        <form v-if="speeds.length" class="app-surface mt-5 p-5" @submit.prevent="saveSpeeds">
          <h2 class="font-bold text-ink">Faster printing</h2>
          <p class="mt-1 text-sm text-muted">Clients can ask for a faster print. Tick what your shop can do. Printy adds the extra charge to your price.</p>
          <ul class="mt-3 space-y-2">
            <li v-for="t in speeds" :key="t.key" class="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-line p-3 text-sm">
              <label class="flex min-w-[160px] flex-1 cursor-pointer items-center gap-3"><input v-model="t.enabled" type="checkbox"><span><b class="block text-ink">{{ t.label }}</b><span class="text-xs text-muted">{{ t.surcharge_percent }}% extra on production</span></span></label>
              <label class="flex items-center gap-2 text-muted">Ready in <input v-model.number="t.hours" type="number" min="1" class="field w-20!" :disabled="!t.enabled" :aria-label="`${t.label} working hours`"> working hours</label>
            </li>
          </ul>
          <button class="btn btn-primary mt-3" :disabled="busy">Save speeds</button>
        </form>
      </DataState>
    </DataState>
  </AppShell>
</template>
