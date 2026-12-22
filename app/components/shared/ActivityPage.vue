<script setup lang="ts">
import { Bell, Check, MessageCircle, Send, ArrowUpRight } from 'lucide-vue-next'
import { nextTick, onMounted, watch } from 'vue'
import type { Role } from '~/types/domain'
const props=defineProps<{role:Role;kind:'messages'|'notifications'}>();const store=usePrototypeStore();const notificationStore=useNotificationsStore();const drafts=reactive<Record<string,string>>({})
const messages=computed(()=>store.view.messages.filter(message=>{if(props.role==='admin')return true;if(props.role==='printer')return false;const job=store.view.jobs.find(item=>item.id===message.jobId);return props.role==='buyer'?message.recipientId===store.currentUserId||message.senderId===(store.currentUserId ?? ''):job?.managerId===(store.actor?.managerId ?? '')}))
const notifications=computed(()=>notificationStore.items)
const conversations=computed(()=>{const grouped=new Map<string,typeof messages.value>();for(const message of messages.value){const arr=grouped.get(message.jobId)||[];arr.push(message);grouped.set(message.jobId,arr)}return [...grouped.entries()].map(([jobId,items])=>({jobId,items:items.sort((a,b)=>a.at.localeCompare(b.at))}))})
function send(jobId:string){store.sendMessage(jobId,drafts[jobId]||'');if(!store.error)drafts[jobId]=''}
function isMine(senderId:string){return props.role==='manager'?senderId===(store.actor?.managerId ?? ''):senderId===(store.currentUserId ?? '')}

// WhatsApp-style helpers. Times are shown in Nairobi time (the business's zone).
const CHAT_TZ='Africa/Nairobi'
const timeFormat=new Intl.DateTimeFormat('en-KE',{hour:'2-digit',minute:'2-digit',hour12:false,timeZone:CHAT_TZ})
const dayKeyFormat=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:CHAT_TZ})
const dayLabelFormat=new Intl.DateTimeFormat('en-KE',{day:'numeric',month:'short',year:'numeric',timeZone:CHAT_TZ})
function dayLabel(iso:string){
  const key=dayKeyFormat.format(new Date(iso))
  const today=dayKeyFormat.format(new Date())
  const yesterday=dayKeyFormat.format(new Date(Date.now()-864e5))
  if(key===today)return 'Today'
  if(key===yesterday)return 'Yesterday'
  return dayLabelFormat.format(new Date(iso))
}
type ChatEntry = { key:string; type:'day'; label:string } | { key:string; type:'msg'; item: ChatMessage }
type ChatMessage = { id:string; senderId:string; senderRole:string; body:string; at:string; read:boolean }
function timeline(items:ChatMessage[]):ChatEntry[]{
  const out:ChatEntry[]=[]
  let lastDay=''
  for(const item of items){
    const day=dayKeyFormat.format(new Date(item.at))
    if(day!==lastDay){out.push({key:`day-${day}`,type:'day',label:dayLabel(item.at)});lastDay=day}
    out.push({key:item.id,type:'msg',item})
  }
  return out
}
function senderLabel(role:string){return role==='buyer'?'Buyer':role==='manager'?'Printy manager':'Printy operations'}
// Ticks: read = double blue, delivered-but-unread = double grey. Only the sender sees ticks.
function tickState(item:ChatMessage){return item.read?'read':'delivered'}

// Keep each conversation scrolled to the newest message.
const scrollers=new Map<string,HTMLElement>()
function setScroller(jobId:string,el:unknown){if(el instanceof HTMLElement)scrollers.set(jobId,el);else scrollers.delete(jobId)}
function scrollToEnd(){nextTick(()=>{for(const el of scrollers.values())el.scrollTop=el.scrollHeight})}
onMounted(scrollToEnd)
watch(()=>store.view.messages.length,scrollToEnd)
</script>
<template><div><div><p class="kicker">{{ role==='buyer'?'Your account':role==='manager'?'Client communication':role==='printer'?'Production updates':'Platform activity' }}</p><h1 class="page-title mt-2">{{ kind==='notifications'?'Notifications':'Messages' }}</h1><p class="page-subtitle">{{ kind==='notifications'?'Updates linked to meaningful quote, artwork, payment, production, quality, and delivery events.':'Conversations stay connected to a job. Printers coordinate with managers, not buyers.' }}</p></div>
 <template v-if="kind==='notifications'"><div class="app-surface mt-6 overflow-hidden"><div v-if="notifications.length" class="divide-y divide-[#eee9e2]"><button v-for="item in notifications" :key="item.id" class="raised-row flex w-full items-start gap-3 px-5 py-4 text-left" @click="notificationStore.markRead(item.id);navigateTo(`/${role}/jobs/${item.jobId}`)"><span :class="['mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',item.read?'bg-canvas text-muted':'bg-[#f8eee7] text-action']"><Bell :size="16"/></span><span class="min-w-0 flex-1"><span class="flex flex-wrap items-center gap-2"><strong class="text-sm text-ink">{{ item.title }}</strong><span v-if="!item.read" class="rounded-full bg-[#f7e9e2] px-2 py-0.5 text-[9px] font-bold uppercase text-action">New</span></span><span class="mt-1 block text-xs leading-5 text-muted">{{ item.message }}</span><span class="mt-1.5 block text-[10px] text-muted">{{ new Intl.DateTimeFormat('en-KE',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(item.at)) }} · {{ store.view.jobs.find(job=>job.id===item.jobId)?.code }}</span></span><ArrowUpRight :size="15" class="mt-1 shrink-0 text-muted"/></button></div><div v-else class="px-5 py-14 text-center"><span class="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-canvas text-muted"><Bell :size="18"/></span><p class="mt-3 font-semibold text-ink">You're all caught up</p><p class="mt-1 text-xs text-muted">New updates will appear here.</p></div></div></template>
 <template v-else><div v-if="role==='printer'" class="mt-6 rounded-xl border border-[#e9ddca] bg-[#fbf7ee] p-4 text-sm leading-6 text-[#806b49]">Printers do not message buyers directly. Add production progress or raise an issue from the assigned job ticket so the manager can coordinate any buyer update.</div><div v-else-if="conversations.length" class="mt-6 grid gap-4 xl:grid-cols-2"><section v-for="conversation in conversations" :key="conversation.jobId" class="app-surface overflow-hidden"><div class="flex items-center justify-between border-b border-[#eee9e2] px-4 py-3"><div><p class="text-sm font-bold text-ink">{{ store.view.jobs.find(j=>j.id===conversation.jobId)?.code }} · {{ store.data.products.find(p=>p.id===store.view.jobs.find(j=>j.id===conversation.jobId)?.productId)?.name }}</p><p class="mt-1 text-[11px] text-muted">{{ store.view.managers.find(m=>m.id===store.view.jobs.find(j=>j.id===conversation.jobId)?.managerId)?.name }} coordinates</p></div><NuxtLink :to="`/${role}/jobs/${conversation.jobId}`" class="text-xs font-bold text-action">Open job <ArrowUpRight class="inline" :size="13"/></NuxtLink></div><div :ref="el => setScroller(conversation.jobId, el)" class="flex max-h-96 flex-col gap-1 overflow-y-auto bg-[#F6F4EE] px-3 py-4 sm:px-4" role="log" aria-live="polite" :aria-label="`Messages for ${store.view.jobs.find(j=>j.id===conversation.jobId)?.code ?? 'this job'}`"><template v-for="entry in timeline(conversation.items)" :key="entry.key"><div v-if="entry.type==='day'" class="my-2 flex justify-center"><span class="rounded-md bg-white px-3 py-1 text-[11px] font-medium text-muted shadow-sm">{{ entry.label }}</span></div><div v-else :class="['flex', isMine(entry.item.senderId)?'justify-end':'justify-start']"><div :data-testid="`msg-${entry.item.id}`" :data-own="isMine(entry.item.senderId)" :class="['relative max-w-[85%] rounded-lg px-3 pb-1.5 pt-2 shadow-sm sm:max-w-[70%]', isMine(entry.item.senderId)?'rounded-tr-none bg-[#F3E3D8] text-copy':'rounded-tl-none bg-surface text-copy']"><p v-if="!isMine(entry.item.senderId)" class="text-[11px] font-bold text-action">{{ senderLabel(entry.item.senderRole) }}</p><p class="whitespace-pre-line text-sm leading-5">{{ entry.item.body }}</p><p class="mt-0.5 flex items-center justify-end gap-1 text-[10px] leading-none text-muted"><time :datetime="entry.item.at">{{ timeFormat.format(new Date(entry.item.at)) }}</time><template v-if="isMine(entry.item.senderId)"><svg v-if="tickState(entry.item)==='read'" class="h-[11px] w-[16px] text-[#34B7F1]" viewBox="0 0 16 11" role="img" aria-label="Read"><path d="M1 5.5 4.5 9 11 1.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 5.5 8.5 9 15 1.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg><svg v-else class="h-[11px] w-[16px] text-[#8696a0]" viewBox="0 0 16 11" role="img" aria-label="Delivered"><path d="M1 5.5 4.5 9 11 1.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 5.5 8.5 9 15 1.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></template></p></div></div></template></div><form v-if="role!=='admin'" class="flex items-center gap-2 border-t border-[#eee9e2] bg-[#EFEAE2] px-3 py-2.5" @submit.prevent="send(conversation.jobId)"><label class="sr-only" :for="`draft-${conversation.jobId}`">Write a message</label><input :id="`draft-${conversation.jobId}`" v-model="drafts[conversation.jobId]" class="field min-h-10 flex-1 rounded-full border-0 bg-surface px-4 py-2 text-sm" placeholder="Type a message"><button class="btn btn-primary btn-icon shrink-0" :disabled="!drafts[conversation.jobId]?.trim()" aria-label="Send message"><Send :size="16"/></button></form><p v-if="role==='admin'" class="border-t border-[#eee9e2] px-4 py-3 text-[10px] text-muted">Read-only operations oversight</p></section></div><div v-else class="app-surface mt-6 p-8 text-center"><MessageCircle class="mx-auto text-muted" :size="22"/><p class="mt-3 font-semibold text-ink">No conversations yet</p><p class="mt-1 text-xs text-muted">Job messages appear here and remain attached to their job.</p></div></template>
 </div></template>
