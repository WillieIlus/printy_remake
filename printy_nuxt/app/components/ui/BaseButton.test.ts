import { describe, expect, it } from 'vitest'
// Raw source check: the router-link branch must resolve NuxtLink as a component.
// The string 'NuxtLink' in <component :is> renders an unknown <nuxtlink> element,
// so the CTA never navigated (caught in the browser on /auth/role-selection).
import source from './BaseButton.vue?raw'

describe('BaseButton router links', () => {
  it('resolves NuxtLink as a component, not the string name', () => {
    expect(source).toContain("resolveComponent('NuxtLink')")
    expect(source).not.toMatch(/\?\s*'NuxtLink'/)
  })
})
