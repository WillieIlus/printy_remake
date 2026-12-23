<script setup lang="ts">
// Fixed to the screen so it can be acted on without scrolling or leaving the page.
const { state, check, allow } = useCookieAccess()
const auth = useAuth()
const toast = useToast()
const route = useRoute()
const busy = ref(false)
onMounted(check)
async function onAllow() {
  busy.value = true
  if (await allow()) {
    toast.show('Cookies allowed. You can sign in now.')
    await auth.fetchMe()
  }
  busy.value = false
}
</script>
<template>
  <div v-if="state !== 'ok'" class="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-white p-4 shadow-[0_-8px_24px_rgba(0,0,0,.12)]" role="alertdialog" aria-labelledby="cookie-title">
    <div class="mx-auto flex max-w-[720px] flex-col gap-3 sm:flex-row sm:items-center">
      <p class="flex-1 text-sm text-ink">
        <b id="cookie-title" class="block">{{ state === 'off' ? 'Cookies are turned off' : state === 'newtab' ? 'Your browser did not allow cookies here' : 'Allow cookies to sign in' }}</b>
        {{ state === 'off' ? 'Turn them on in your browser settings, then try again.' : state === 'newtab' ? 'Open Printy in its own tab and sign in there.' : 'Printy only uses them to keep you signed in.' }}
      </p>
      <button v-if="state === 'blocked'" type="button" class="btn btn-primary" :disabled="busy" @click="onAllow">Allow cookies</button>
      <a v-else-if="state === 'newtab'" :href="route.fullPath" target="_blank" rel="noopener" class="btn btn-primary">Open in new tab</a>
      <button v-else type="button" class="btn btn-primary" @click="check">Try again</button>
    </div>
  </div>
</template>
