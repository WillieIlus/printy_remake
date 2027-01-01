# Remaining work

Honest list of what is *not* done, ordered by impact. No item below is
claimed anywhere as working.

## Integration gaps (require a running `printy_api`)

1. **No live end-to-end pass.** Every request/response shape was verified
   against backend source, but the app has not been exercised against a
   running API with seeded users. First integration session should walk:
   sign-up → intake → manager pricing → send → accept → STK push (sandbox
   Daraja) → artwork upload → review → dispatch → confirm delivery.
2. **Manager work-queue counts.** `/manager` derives counters from the
   managed-jobs list; the backend's `dashboard/partner-home/` (role counts
   incl. `new_requests`, `quotes_awaiting_client`, `paid_jobs_awaiting_dispatch`)
   would make them exact. Endpoint verified, not yet wired.
3. **Quote-request desk for managers.** The manager queue currently reads
   `managed-jobs`; pre-job quote requests (`workflow/quote-requests/` +
   `resolve_quote_next_step`'s `prepare_quote`) deserve their own two-pane
   desk instead of appearing only after job creation.
4. **Buyer dashboard counts.** Same story with `dashboard/client-home/`
   (`new_quotes`, `payments_processing`, `active_jobs`, `completed_jobs`).
5. **Printer assignment surface.** The printer queue reads the managed-jobs
   list; the assignment-centric actions (`accept_job`/`start_printing`) also
   exist on `job-assignments/<id>/…` and `dashboard/shop-home/` — a dedicated
   assignment inbox would match the backend's intent more closely.
6. **Admin payouts page.** `admin/payouts/`, `/retry/`, `/approve/` and
   `admin/payout-run/…` are verified but unbuilt (the ops desk links money
   flows only through payments/disputes today).
7. **Admin quotes / quote-requests / shops / jobs detail pages.** Endpoints
   exist (`admin/quotes/`, `admin/quote-requests/`, `admin/shops/<pk>/`,
   `admin/jobs/<pk>/`); the UI covers users/tickets/payments/disputes first.
8. **Live events.** `me/events/` (SSE) and `me/chats/<conversation>/typing/`
   are not consumed; pages poll by refetching the ticket.
9. **Phone verification** (`auth/phone/*`), email confirmation resend, social
   sign-in, client invites claim — verified endpoints not yet surfaced.
10. **Artwork confirmation request** — the buyer "approve artwork" path is
    wired via the card action; the manager-initiated
    `artwork-confirmation/request/` side-channel is not yet in the UI.

## Design fidelity polish

11. **Pixel pass against the SVG.** Tokens, spacing and radii are measured,
    but no per-screen screenshot comparison has been done; expect small
    padding/typography deltas per screen.
12. **Nairobi skyline** asset is shipped but unused (the landing design's
    skyline motif is approximated with CSS).
13. **Swahili copy** — the backend renders notifications per language; static
    UI copy is English-only.

## Engineering

14. **Component tests.** Only pure logic is unit-tested; a thin
    `@vue/test-utils` layer for `JobTicketAction` (disabled/none state) and
    `PriceBreakdown` (internal rows gated by `revealInternal`) is set up
    (deps installed) but not written.
15. **Error boundary per route.** Global error pages exist; per-panel retry
    states exist; a top-level Nuxt `error.vue` tailored to the design system
    is still the default-looking one.
16. **Performance.** Ticket pages fetch the full wrapper; no per-chunk
    prefetching or `useLazyAsyncData` tuning yet. Bundle is 216 kB gzip.
17. **i18n infrastructure** if multi-language UI copy is ever required.

## Explicitly out of scope (by instruction)

- Real payments or courier bookings (STK push only against the sandboxed
  backend; no courier integration).
- Any change to the pre-existing repo application or root `README.md`.
- Any fabrication of data, endpoints or test results (see
  `docs/source-material-inventory.md` for what was and was not inspected).
