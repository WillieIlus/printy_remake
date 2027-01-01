<script setup lang="ts">
import { HELP_GROUPS, LEGAL_UPDATED, PRIVACY_SECTIONS, TERMS_SECTIONS } from '~/content/legal'

// Legal + help, ported from the live site (hardened v2 copy).
const pages = {
  terms: { title: 'Terms of service', sections: TERMS_SECTIONS },
  privacy: { title: 'Privacy notice', sections: PRIVACY_SECTIONS },
  help: { title: 'Help', sections: [] },
  legal: { title: 'Legal and help', sections: [] },
}
definePageMeta({
  layout: 'default',
  public: true,
  validate: (route: { params: Record<string, string | string[]> }) =>
    ['terms', 'privacy', 'help', 'legal'].includes(String(route.params.legal)),
})
const kind = String(useRoute().params.legal) as keyof typeof pages
const page = pages[kind]
useHead({ title: page.title })
</script>

<template>
  <div class="mx-auto max-w-[760px]">
    <p class="kicker">Printy</p>
    <h1 class="page-title mt-2">{{ page.title }}</h1>
    <p class="page-subtitle">Last updated {{ LEGAL_UPDATED }}</p>

    <ul v-if="kind === 'legal'" class="mt-7 space-y-3">
      <li v-for="key in (['terms', 'privacy', 'help'] as const)" :key="key">
        <NuxtLink :to="`/${key}`" class="app-surface block p-5 font-bold text-ink">{{ pages[key].title }}</NuxtLink>
      </li>
    </ul>

    <template v-else-if="kind === 'help'">
      <section v-for="group in HELP_GROUPS" :key="group.id" class="mb-7 mt-7">
        <h2 class="text-lg font-bold text-ink">{{ group.title }}</h2>
        <details v-for="item in group.items" :key="item.question" class="app-surface mt-3 p-4">
          <summary class="cursor-pointer text-sm font-semibold text-ink">{{ item.question }}</summary>
          <p class="mt-2 text-sm leading-6 text-ink-2">{{ item.answer }}</p>
        </details>
      </section>
    </template>

    <section v-for="section in page.sections" :id="section.id" :key="section.id" class="mb-7 mt-7">
      <h2 class="text-lg font-bold text-ink">{{ section.number }}. {{ section.title }}</h2>
      <template v-for="(block, index) in section.blocks" :key="index">
        <p v-if="block.kind === 'p'" class="mt-2 text-sm leading-6 text-ink-2">{{ block.text }}</p>
        <ul v-else-if="block.kind === 'bullets'" class="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-ink-2">
          <li v-for="item in block.items" :key="item">{{ item }}</li>
        </ul>
        <div v-else class="app-surface mt-3 overflow-x-auto">
          <table class="min-w-full text-left text-sm">
            <thead>
              <tr>
                <th v-for="head in block.head" :key="head" class="px-3 py-2 font-bold text-ink">{{ head }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-line">
              <tr v-for="(row, r) in block.rows" :key="r">
                <td v-for="(cell, i) in row" :key="i" class="px-3 py-2 align-top text-ink-2">{{ cell }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </section>
  </div>
</template>
