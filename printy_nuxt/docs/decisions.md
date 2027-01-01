# Decisions

Numbered decisions with their reasons. Each is binding for future work unless
reversed in this file.

1. **The server owns the workflow; the frontend owns presentation.**
   Stages, owners and next actions come from the ticket payload
   (`GET /tickets/<ref>/` → `jobs.ticket_projection.build_ticket`). The local
   map in `utils/stages.ts` is a fallback only. The single job write path is
   `POST /managed-jobs/<id>/actions/next/` with the server's own code.

2. **Read path is the ticket endpoint, not the card endpoint.**
   `GET /api/tickets/<JT-or-QR-reference>/` returns the role-projected ticket
   plus quote card, thread and timeline in one call, and pops the handover
   code. The card endpoint (`/managed-jobs/<pk>/card/`) remains available but
   the store normalises all three payload shapes defensively (wrapper, list
   row with embedded `ticket`, legacy flat card).

3. **Exactly five customer stages.**
   Quote, Payment, Artwork, Production, Delivery. Finishing and QC are
   activities inside Production; dispatch lives inside Delivery. Only
   `utils/stages.ts` knows the status→stage map.

4. **Privacy is enforced by what is rendered, never by client-side filtering
   of sensitive numbers that the server already withheld.**
   The buyer-facing quote payload carries only the client total, so
   `PriceBreakdown` has nothing internal to leak; `revealInternal` exists for
   manager/admin views of manager-created payloads. Shop names for buyers are
   replaced by manager labels ("your manager"), matching the SVG.

5. **Handover code is a typed credential, never a displayed one.**
   The buyer types the code from the parcel into the ticket; the API never
   returns it and the label never shows it. The printer's dispatch action
   sends an empty `handover_code` (server generates one); the buyer's
   `confirm_delivery` sends theirs.

6. **Quote actions stay on the quote workflow.**
   `accept_quote`/`prepare_quote` are rejected by the card endpoint, so the UI
   never sends them there: buyers accept via `POST /quotes/<id>/accept/`
   (or the public token flow), managers send via `POST /manager-quotes/`
   (create+send) and `…/revise/`.

7. **Admin has no suspend/restrict power in the UI.**
   The backend exposes no such endpoint (verified across `api/urls.py`,
   `admin_desk_views.py`). Admin pages are read-only for accounts; mutations
   are limited to the audited verification decisions, payment review
   resolutions and dispute resolutions the backend actually provides. The
   audit trail shown is the `audit_history` embedded in the user detail.

8. **Verification decisions follow the server's contract exactly.**
   `{ decision: 'approve' | 'reject', reason }` — the frontend requires a
   reason whenever a decision can be rejected, and the payment resolve dialog
   collects `receipt_number` (+ optional amount) for `confirm_paid` because
   the server validates them.

9. **Messages are inboxes + ticket threads, not a chat list.**
   The backend exposes per-audience inboxes for buyer/printer and hosts the
   real conversation inside each Job Ticket. The manager/admin message pages
   deep-link into tickets; buyer/printer inboxes mark read via
   `POST /{client,shop}/messages/<id>/read/`. The store never invents a
   conversation endpoint.

10. **Money is whole KES everywhere.**
    `formatKes` uses `Intl.NumberFormat('en-KE')` with 0 fraction digits,
    mirroring the backend's single `ROUND_HALF_UP` rounding. Manager money
    endpoints return strings; the UI coerces with `Number(...)` only for
    display.

11. **Role header maps to the backend's vocabulary.**
    `X-Printy-Active-Role`: buyer→client, manager→partner, printer→production,
    admin→super_admin. `setRole` stores the role outside the auth store so a
    role switch never mutates the session.

12. **No runtime dependency beyond Nuxt's own stack.**
    `ofetch` is declared explicitly (it was previously relied on
    transitively). No `@vueuse/*`: `BaseDropdown` uses a window-level
    `pointerdown` listener with capture, and every auto-importable Vue/Nuxt
    API comes from Nuxt's imports.

13. **Strict TypeScript, no `any`.**
    `tsconfig` extends `.nuxt/tsconfig.json` with `strict` +
    `noUncheckedIndexedAccess`. Normalisers accept `Record<string, unknown>`
    and coerce defensively; the one documented loose seam is `AdminPaymentRow`
    (index signature) because the admin payments serializer returns a wide
    row. Typed tests cover the trickiest normalisers.

14. **Vitest with happy-dom for pure logic; no component-mount theatre.**
    Tests target the three riskiest pure units: five-stage mapping, money
    formatting, ticket normalisation (including that `mark_dispatched` /
    server states survive normalisation). Component integration is covered by
    `yarn typecheck` + build + dev smoke test, not mocked fetches.

15. **Tailwind v4 runs as a Vite plugin.**
    The first build shipped zero utility classes because the plugin was never
    registered — build output is now verified to contain compiled utilities
    and no literal `@theme`/`@apply`. `@apply` is not used in the stylesheet
    at all, so minification cannot silently drop component classes again.

16. **Fonts and marks ship from `public/`.**
    Aglet Sans static cuts + Montserrat Variable from the supplied Drive set,
    loaded via `@font-face` with `font-display: swap`. Logo/wordmark/favicon
    files are copied verbatim; no asset is redrawn or renamed semantically.

17. **The existing repo application stays intact.**
    All new code lives in `printy_nuxt/`; the root `README.md` is untouched;
    `google_drive/` (Drive staging) is git-ignored, not deleted.

18. **Dev server is preview-friendly.**
    `devServer.allowedHosts: true` so the sandbox preview host works in
    development; production hosting is a deployment concern, not a code
    default beyond binding 0.0.0.0.

19. **The live printy.ke look and copy are the authority (ported).**
    To replace the live site, the app was re-skinned with the shipped
    product's system: Paper & Press tokens (#F6F4EE canvas / #FDFBF4 stock /
    #D64225 action / #172B36 ink), the paper/neu shadows, the Aglet Sans
    14-cut family, `lucide-vue-next` icons and the verbatim landing copy
    (hero "Where's my job? / Never call again.", custody sub, six-step
    journey "From first brief to final handover."). Token *names* are kept,
    values replaced, so the whole app re-skins at once; the SVG-measured
    cream/terracotta values remain documented as the superseded baseline.

20. **The public chrome is a layout, not a wrapper component.**
    The live `PublicShell` became `PublicHeader.vue` + `PublicFooter.vue`
    rendered by `layouts/default.vue` — no page-by-page rewiring. Nav routes
    are adapted to this app's map (/calculator instead of /quote, sign-up to
    /auth/role-selection, "Become a print manager" to
    /auth/register/manager). The old `CookieBar` is NOT ported: it exists to
    ask for storage access when a third-party proxy partitions cookies, a
    flow this app (first-party cookies via the API origin) does not have.
    Legal + help pages are ported verbatim (`app/content/legal.ts`, hardened
    v2 copy) as `app/pages/[legal].vue` with the live URLs /terms /privacy
    /help /legal.

21. **Static generation is the deploy target.**
    `yarn build` runs `nuxt generate` (Node-server alternative stays as
    `build:server`). The config throws if `nuxt generate` runs without
    `NUXT_PUBLIC_API_BASE` (a static site has no server to proxy through;
    the API origin is fixed at build time). Public pages prerender
    (/, /calculator, /track, /about, /contact, /terms, /privacy, /help,
    /legal); signed-in areas are `ssr:false` route rules served from
    200.html by the catch-all. `deploy/digitalocean-app.yaml` (source_dir
    `printy_nuxt`, output `.output/public`, catchall 200.html) and
    `deploy/nginx.printy.ke.conf` are adapted from the live deploy specs.
    Landing counters come from `GET public/stats/` (verified:
    `workflow_views.py:1828`, AllowAny, `{print_managers, print_shops,
    jobs_completed}`) and render only when a count is > 0 — zero is a valid,
    honest answer, never an invented number.

22. **Composables that need the Nuxt instance are never called from timers.**
    Static generation caught a real bug: the calculator's debounced preview
    fired its `setTimeout` during prerender with no Nuxt app available
    (`NUXT_E1001`). `useApi()` is hoisted to setup scope and the debounce
    only schedules in the browser (`import.meta.client` guard). The sidebar's
    hard-coded fake `Messages: 10` badge was removed in the same pass —
    badges come from real notification counts only.

23. **Components resolve by filename; every usage is also imported.**
    Nuxt's default `pathPrefix: true` registers `components/ui/BaseLoader.vue`
    as `UiBaseLoader`, so template-only references like `<BaseLoader>` inside
    `BaseButton` silently failed to resolve (dev warning; blank render on
    client-only pages). Fixed both ways: the eight missing imports were added,
    and `components: [{ path: '~/components', pathPrefix: false }]` (the live
    app's setting) removes the mismatch class entirely. Component basenames
    are unique, verified before switching.

24. **The updated design SVG governs structure; the live palette, icons and hero remain.**
    The refreshed `printy-neumorphic.svg` (2026-12-31) re-frames the product as
    five stages of one ticket and specifies the calculator concretely: product
    cards with photographs (extracted from the SVG into `public/products/`,
    six unique JPEGs), every option group as chips/cards (no dropdowns),
    quantity presets with custom input, per-tier turnaround cards, verified
    manager cards with the orange "Recommended" corner tab, a sticky
    server-priced estimate panel, and "What happens next" steps. The landing
    keeps the live hero (user-pinned verbatim) and follows the design below
    it: two honest counters (Job Tickets completed / Approved print shops,
    hidden at zero) and the "Five stages. One Job Ticket." explainer with the
    sample ticket (stage rail, stage detail, activities, conversation preview).
    The design's cream/terracotta values are mapped onto the live tokens
    (#BD5735→#D64225, #EAE8E1→#F4F0E8, #DDD8C9→#E4DED5, #F3D9C6→#F4D9CE).

25. **The calculator talks the canonical printy_api contract.**
    Functionality audit against the backend found the old page calling a
    fabricated contract: friendly field names the
    `CalculatorConfigPreviewSerializer` would reject, `/intake/recommended-managers/`
    (auth-only) for anonymous visitors, an intake payload whose spec fields
    would be silently dropped (`calculator_inputs_snapshot` missing entirely —
    submit could only fail), and a post-submit artwork route guests cannot
    reach. The rebuilt page sends the canonical spec (`product_type`,
    `finished_size`, `requested_paper_category`, `requested_gsm`, `color_mode`,
    `print_sides`, `lamination`, `corner_rounding`, `speed_tier`) to
    `POST /calculator/public-preview/` and `POST /public/recommended-managers/`
    (AllowAny), uploads artwork to `POST /calculator/artwork-upload/`
    (AllowAny, session-key scoped) and submits
    `calculator_inputs_snapshot` + `pricing_snapshot` + `request_details_snapshot`
    + `selected_manager_public_id`/`manager_selection_mode` + `artwork_token`
    to `/intake/submit/`. Guests hitting the auth wall at submit are routed to
    sign-in with a toast; nothing is invented — an unpriceable spec shows the
    server's `message`/`missing_fields` honestly.

26. **Role workspaces were tested against the seeded live API; two real bugs fixed.**
    Buyer/manager/printer endpoints were exercised with cookie-JWT sessions
    (role headers) through the Nuxt proxy. (a) Tracked-jobs rows
    (`GET /managed-jobs/tracked/`) carry `job_code` and `state`, which the
    ticket normaliser never read — buyer job cards rendered without a
    reference; the normaliser now reads `job_code` and falls back to `state`
    (unit test added). (b) The manager pricing page used an invented flow
    (`GET /workflow/quote-requests/<id>/` — shop-side only, 403 for managers
    — plus `/partner/production-matches/` without its required
    `calculator_context`/`intent` route guards). It now implements the live
    printy.ke flow verified in the backend and the old app source:
    `dashboard/partner/quotes/<id>/shop-options/` →
    `dashboard/manager/quote-requests/<id>/preview-pricing/` (one authoritative
    breakdown: production cost, Printy fee, manager payout, buyer total) →
    `dashboard/partner/quotes/<id>/prepare/` → `send-to-client/`.

27. **Brand wordmarks are images, not styled text.**
    Everywhere the brand appears as a lockup (workspace header, auth panel,
    auth mobile, public footer) the word "Printy" is now the real wordmark
    image (`/logo.svg` on light surfaces, `/brand/logo-on-dark.svg` recolored
    to paper-white text on the ink panel). Sentence-level mentions ("Sign in to
    your Printy account") stay text.
