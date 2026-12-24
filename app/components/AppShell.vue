<script setup lang="ts">
import { Bell, BriefcaseBusiness, CircleDollarSign, ClipboardList, FileText, Home, Menu, MessageCircle, PackageCheck, Printer, Scale, Settings2, ShieldCheck, Store, UserRound, X } from 'lucide-vue-next'
import type { UiRole } from '~/composables/useAuth'

const route = useRoute()
const auth = useAuth()
const open = ref(false)
const unread = useState('unread', () => 0)
const section = computed(() => (route.path.split('/')[1] || 'buyer') as UiRole)
const TITLES: Record<UiRole, string> = { buyer: 'Your Printy workspace', manager: 'Manager workspace', printer: 'Production desk', admin: 'Operations overview' }
const ROLE_LABEL: Record<UiRole, string> = { buyer: 'Buyer view', manager: 'Manager view', printer: 'Printer view', admin: 'Admin view' }
const MENUS = {
  buyer: [['Overview', '', Home], ['My quotes', '/quotes', FileText], ['My jobs', '/jobs', BriefcaseBusiness], ['Messages', '/messages', MessageCircle], ['Notifications', '/notifications', Bell]],
  manager: [['Work queue', '', Home], ['Quote requests', '/quotes', FileText], ['Managed jobs', '/jobs', BriefcaseBusiness], ['Clients', '/clients', ClipboardList], ['Earnings', '/earnings', CircleDollarSign], ['Messages', '/messages', MessageCircle], ['Notifications', '/notifications', Bell]],
  printer: [['Production queue', '', Home], ['Assigned jobs', '/jobs', PackageCheck], ['My shop', '/shop', Store], ['Earnings', '/earnings', CircleDollarSign], ['Notifications', '/notifications', Bell]],
  admin: [['Operations desk', '', Home], ['Users', '/users', ClipboardList], ['Managers', '/managers', UserRound], ['Printers', '/printers', Printer], ['Quotes', '/quotes', FileText], ['Jobs', '/jobs', BriefcaseBusiness], ['Payments', '/payments', ShieldCheck], ['Disputes', '/exceptions', Scale], ['Notifications', '/notifications', Bell]],
} as const
const items = computed(() => MENUS[section.value].map(([label, path, icon]) => ({ label, to: `/${section.value}${path}`, icon })))
const isActive = (to: string) => route.path === to || (to !== `/${section.value}` && route.path.startsWith(`${to}/`))
const initials = computed(() => String(auth.user.value?.name || auth.user.value?.email || '?').split(/\s+/).map(p => p[0]).slice(0, 2).join('').toUpperCase())

async function loadUnread() {
  try { unread.value = (await api('me/notifications/unread-count/')).count ?? 0 } catch { /* badge only */ }
}
onMounted(loadUnread)
watch(() => route.path, () => { open.value = false; loadUnread() })

function change(event: Event) {
  const next = (event.target as HTMLSelectElement).value as UiRole
  auth.switchRole(next)
  navigateTo(`/${next}`)
}
</script>
<template>
  <div class="workspace-grid">
    <div v-if="open" class="fixed inset-0 z-40 bg-ink/30 lg:hidden" @click="open = false" />
    <aside :class="['fixed inset-y-0 left-0 z-50 flex w-[268px] flex-col overflow-y-auto border-r border-line bg-ink px-4 py-5 text-white transition-transform lg:sticky lg:top-0 lg:z-20 lg:h-screen lg:w-auto lg:translate-x-0', open ? 'translate-x-0' : '-translate-x-full']">
      <div class="flex items-center justify-between px-2">
        <NuxtLink :to="`/${section}`" class="flex items-center gap-2.5" aria-label="Printy workspace home"><img src="/brand/printy-mark.svg" alt="" class="h-8 w-auto"><span class="text-[17px] font-extrabold tracking-[.08em]">PRINTY</span></NuxtLink>
        <button type="button" class="btn btn-secondary btn-icon lg:hidden" aria-label="Close navigation" @click="open = false"><X :size="18" /></button>
      </div>
      <div class="mx-2 mt-8 rounded-lg border border-white/10 bg-white/[.06] p-3">
        <p class="text-[10px] font-bold uppercase tracking-[.14em] text-white/45">Workspace</p>
        <p class="mt-1 text-sm font-semibold">{{ TITLES[section] }}</p>
        <p class="mt-1 break-words text-xs text-white/55">{{ auth.user.value?.name || auth.user.value?.email }}</p>
      </div>
      <nav class="mt-7 space-y-1" aria-label="Main navigation">
        <NuxtLink v-for="item in items" :key="item.to" :to="item.to" :class="['group flex min-h-[42px] items-center gap-3 rounded-lg px-3 text-[13px] font-medium', isActive(item.to) ? 'nav-tab-active text-white' : 'text-white/65 hover:bg-white/[.06] hover:text-white']">
          <component :is="item.icon" :size="17" :stroke-width="1.8" />{{ item.label }}
          <span v-if="item.label === 'Notifications' && unread" class="ml-auto rounded-full bg-action px-1.5 text-[10px] font-bold">{{ unread }}</span>
        </NuxtLink>
      </nav>
      <div class="mt-auto space-y-1 border-t border-white/10 pt-4">
        <NuxtLink :to="`/${section}/settings`" class="flex min-h-[42px] items-center gap-3 rounded-lg px-3 text-[13px] text-white/60 hover:bg-white/[.06]"><Settings2 :size="17" /> Settings</NuxtLink>
        <NuxtLink to="/" class="flex min-h-[42px] items-center gap-3 rounded-lg px-3 text-[13px] text-white/60 hover:bg-white/[.06]">← Printy home</NuxtLink>
        <button type="button" class="btn btn-secondary mt-1 w-full" @click="auth.logout()">Sign out</button>
      </div>
    </aside>
    <div class="min-w-0">
      <header class="sticky top-0 z-30 flex h-[68px] items-center justify-between border-b border-line bg-canvas/95 px-4 backdrop-blur-sm sm:px-7">
        <div class="flex items-center gap-3">
          <button type="button" class="btn btn-secondary btn-icon lg:hidden" aria-label="Open navigation" @click="open = true"><Menu :size="20" /></button>
          <span class="hidden text-xs font-semibold text-copy sm:block">{{ TITLES[section] }}</span>
        </div>
        <div class="flex items-center gap-3">
          <select v-if="auth.roles.value.length > 1" class="field h-9 min-h-9 w-[145px] py-1 text-xs" aria-label="Switch workspace" :value="section" @change="change">
            <option v-for="r in auth.roles.value" :key="r" :value="r">{{ ROLE_LABEL[r] }}</option>
          </select>
          <NuxtLink :to="`/${section}/notifications`" class="relative rounded-lg p-2 text-muted" :aria-label="`Notifications, ${unread} unread`"><Bell :size="18" /><span v-if="unread" class="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-action" /></NuxtLink>
          <div class="flex h-8 w-8 items-center justify-center rounded-full bg-[#e6e0d7] text-[11px] font-bold text-ink">{{ initials }}</div>
        </div>
      </header>
      <main class="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-7 sm:py-8">
        <div v-if="auth.user.value && !auth.user.value.is_email_verified" class="mb-5 rounded-lg border border-[#e9d9bd] bg-[#fbf6ec] px-4 py-3 text-sm text-ink">Verify your email address to unlock every action. Check your inbox for the link.</div>
        <slot />
      </main>
    </div>
  </div>
</template>
