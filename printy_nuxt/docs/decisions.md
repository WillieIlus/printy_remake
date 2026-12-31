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
