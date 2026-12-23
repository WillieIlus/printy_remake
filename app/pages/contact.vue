<script setup lang="ts">
const form = reactive({ topic: 'quote', name: '', email: '', message: '' })
const sent = ref(false)
const { busy, run } = useAction()
async function submit() {
  if (await run(() => api('contact/submit/', { method: 'POST', body: form }))) sent.value = true
}
</script>
<template>
  <PublicShell>
    <div class="mx-auto max-w-[620px]">
      <PageHeader kicker="Contact" title="Tell us what you need" subtitle="For order questions, open the job and message your manager." />
      <section class="app-surface p-6">
        <p v-if="sent" class="text-center text-ink" role="status">Thank you, {{ form.name }}. Your message has been sent.</p>
        <form v-else class="space-y-4" @submit.prevent="submit">
          <div><label class="label" for="c-name">Name</label><input id="c-name" v-model="form.name" class="field" required minlength="2"></div>
          <div><label class="label" for="c-email">Email</label><input id="c-email" v-model="form.email" type="email" class="field" required></div>
          <div><label class="label" for="c-topic">Topic</label><select id="c-topic" v-model="form.topic" class="field"><option value="quote">A quote or order</option><option value="partner">Joining as a printer</option><option value="manager">Becoming a manager</option><option value="other">Something else</option></select></div>
          <div><label class="label" for="c-msg">Message</label><textarea id="c-msg" v-model="form.message" rows="5" class="field" required minlength="8" /></div>
          <button class="btn btn-primary" :disabled="busy">Send message</button>
        </form>
      </section>
    </div>
  </PublicShell>
</template>
