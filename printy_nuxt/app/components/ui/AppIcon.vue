<script setup lang="ts">
import { computed } from 'vue'
import {
  CreditCard,
  FileText,
  Home,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Printer,
  Scale,
  Settings,
  Store,
  UserCheck,
  Users,
  Bell,
  Wallet,
  type LucideIcon,
} from 'lucide-vue-next'

/**
 * Central icon registry (lucide-vue-next, the live site's icon set).
 * Nav items reference icons by key via `utils/navigation.ts`.
 */
const ICONS: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  tickets: FileText,
  messages: MessageSquare,
  mail: Mail,
  notifications: Bell,
  settings: Settings,
  clients: Users,
  users: Users,
  managers: UserCheck,
  printers: Printer,
  shop: Store,
  earnings: Wallet,
  payments: CreditCard,
  disputes: Scale,
  home: Home,
  'sign-out': LogOut,
  menu: Menu,
}

const props = withDefaults(
  defineProps<{
    name: string
    size?: number
  }>(),
  { size: 16 },
)

const icon = computed(() => ICONS[props.name] ?? FileText)
</script>

<template>
  <component :is="icon" :size="size" aria-hidden="true" />
</template>
