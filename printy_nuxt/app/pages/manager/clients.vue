<script setup lang="ts">
import { onMounted, ref } from 'vue'
import RaisedSurface from '~/components/ui/RaisedSurface.vue'
import BaseEmptyState from '~/components/ui/BaseEmptyState.vue'
import BaseErrorState from '~/components/ui/BaseErrorState.vue'
import BaseSkeleton from '~/components/ui/BaseSkeleton.vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'
import UserCard from '~/components/shared/UserCard.vue'
import SearchBar from '~/components/shared/SearchBar.vue'
import { useJobsStore } from '~/stores/jobs'

definePageMeta({ layout: 'app', role: 'manager' })

const jobs = useJobsStore()
const query = ref('')

onMounted(() => jobs.fetchList())

const clients = computed(() => {
  const map = new Map<string, { id: number; name: string; email: string; phone: string | null; date_joined: string; tickets: number }>()
  jobs.items.forEach((ticket) => {
    if (!ticket.buyer) return
    const id = `${ticket.buyer.id}`
    const existing = map.get(id)
    map.set(id, {
      id: ticket.buyer.id,
      name: `${ticket.buyer.first_name} ${ticket.buyer.last_name}`.trim() || 'Client',
      email: '—',
      phone: null,
      date_joined: ticket.created_at,
      tickets: (existing?.tickets ?? 0) + 1,
    })
  })
  const q = query.value.trim().toLowerCase()
  return [...map.values()].filter((c) => !q || c.name.toLowerCase().includes(q))
})
</script>

<template>
  <div>
    <h1 class="text-2xl font-bold tracking-tight">Clients</h1>
    <p class="mt-1.5 text-sm text-muted">Buyers whose Job Tickets you run.</p>

    <RaisedSurface class="mt-6 p-4">
      <SearchBar v-model="query" placeholder="Search clients…" />
    </RaisedSurface>

    <div class="mt-4">
      <BaseSkeleton v-if="jobs.loading" :lines="5" />
      <BaseErrorState v-else-if="jobs.error" :message="jobs.error" @retry="jobs.fetchList()" />
      <BaseEmptyState v-else-if="!clients.length" title="No clients yet" message="Buyers appear here once they request a quote." />
      <div v-else class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <div v-for="client in clients" :key="client.id">
          <UserCard :user="client">
            <BaseBadge tone="brand">{{ client.tickets }} ticket{{ client.tickets === 1 ? '' : 's' }}</BaseBadge>
          </UserCard>
        </div>
      </div>
    </div>
  </div>
</template>
