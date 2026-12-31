<script setup lang="ts">
import { computed } from 'vue'
import BaseBadge from '~/components/ui/BaseBadge.vue'

const props = defineProps<{ status: string }>()

const map: Record<string, { tone: 'neutral' | 'brand' | 'success' | 'danger' | 'warning' | 'ink'; label: string }> = {
  // Job status
  quote_pending: { tone: 'neutral', label: 'New' },
  quote_sent: { tone: 'brand', label: 'In quote' },
  awaiting_payment: { tone: 'warning', label: 'Awaiting payment' },
  paid: { tone: 'success', label: 'Paid' },
  in_production: { tone: 'brand', label: 'In production' },
  finishing: { tone: 'brand', label: 'Finishing' },
  quality_check: { tone: 'warning', label: 'Quality check' },
  ready: { tone: 'success', label: 'Ready' },
  dispatched: { tone: 'brand', label: 'Dispatched' },
  delivered: { tone: 'success', label: 'Delivered' },
  completed: { tone: 'ink', label: 'Completed' },
  cancelled: { tone: 'danger', label: 'Cancelled' },
  problem: { tone: 'danger', label: 'Problem' },
  // Payment status
  unpaid: { tone: 'neutral', label: 'Unpaid' },
  initiated: { tone: 'brand', label: 'Payment initiated' },
  pending: { tone: 'warning', label: 'Pending' },
  under_review: { tone: 'warning', label: 'Under review' },
  failed: { tone: 'danger', label: 'Failed' },
  refunded: { tone: 'danger', label: 'Refunded' },
  // Artwork
  not_required: { tone: 'neutral', label: 'Not required' },
  awaiting_buyer: { tone: 'warning', label: 'Awaiting buyer' },
  manager_has_file: { tone: 'brand', label: 'Manager has artwork' },
  manager_uploaded: { tone: 'brand', label: 'Artwork uploaded' },
  manager_review: { tone: 'warning', label: 'In review' },
  proof_uploaded: { tone: 'warning', label: 'Proof uploaded' },
  proof_approved: { tone: 'success', label: 'Approved' },
  print_ready: { tone: 'success', label: 'Print ready' },
  rejected: { tone: 'danger', label: 'Rejected' },
  // Account
  active: { tone: 'success', label: 'Active' },
  suspended: { tone: 'danger', label: 'Suspended' },
  restricted: { tone: 'warning', label: 'Restricted' },
  verified: { tone: 'success', label: 'Verified' },
}

const resolved = computed(() => map[props.status] ?? { tone: 'neutral' as const, label: props.status })
</script>

<template>
  <BaseBadge :tone="resolved.tone" dot>{{ resolved.label }}</BaseBadge>
</template>
