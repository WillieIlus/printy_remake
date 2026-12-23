<script setup lang="ts">
const unread = useState('unread', () => 0)
const { data, error, loading, reload } = useResource(() => api('me/notifications/'))
const items = computed(() => asList(data.value))
const { busy, run } = useAction()
const text = (n: any) => n.message || (Array.isArray(n.body) ? n.body.map((p: any) => p.text).join('') : n.body) || ''
async function open(n: any) {
  if (!n.is_read) {
    await run(() => api(`me/notifications/${n.id}/mark-read/`, { method: 'PATCH', body: {} }))
    n.is_read = true
    unread.value = Math.max(0, unread.value - 1)
  }
  const to = appRoute(n.target_url || n.action_url)
  if (to) navigateTo(to)
}
async function markAll() {
  await run(() => api('me/notifications/mark-all-read/', { method: 'PATCH', body: {} }), 'All notifications marked as read.')
  unread.value = 0
  reload()
}
</script>
<template>
  <div>
    <PageHeader title="Notifications"><button type="button" class="btn btn-secondary" :disabled="busy || !items.some(n => !n.is_read)" @click="markAll">Mark all read</button></PageHeader>
    <section class="app-surface p-2">
      <DataState :loading="loading" :error="error" :empty="!items.length" empty-text="No notifications yet." @retry="reload">
        <ul class="space-y-2">
          <li v-for="n in items" :key="n.id">
            <button type="button" class="raised-row flex items-start gap-3 p-4" @click="open(n)">
              <span :class="['mt-1.5 h-2 w-2 shrink-0 rounded-full', n.is_read ? 'bg-transparent' : 'bg-action']" />
              <span class="min-w-0 flex-1"><span class="block text-sm font-semibold text-ink">{{ n.title }}</span><span class="mt-1 block text-xs text-muted">{{ text(n) }}</span><span class="mt-1 block text-[11px] text-muted">{{ dateTime(n.created_at) }}</span></span>
            </button>
          </li>
        </ul>
      </DataState>
    </section>
  </div>
</template>
