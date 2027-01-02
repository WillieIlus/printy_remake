import { describe, expect, it } from 'vitest'
// The backend mounts contact at /api/contact/submit/ (api/urls.py: "contact/" ->
// contact.urls "submit/"). Posting to /contact/ returned 404 for every message.
import source from './contact.vue?raw'

describe('contact form', () => {
  it('posts to the submit endpoint', () => {
    expect(source).toContain("api.post('/contact/submit/'")
    expect(source).not.toContain("api.post('/contact/'")
  })
})
