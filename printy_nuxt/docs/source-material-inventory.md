# Source material inventory

What was supplied, what was inspected, and what was deliberately not used.
Nothing here is fabricated: items marked **not inspected** were listed but
never opened, and no claim in the codebase depends on them.

## 1. Design source — `printy-neumorphic.svg`

- **Source:** Google Drive file `1DA22zadFuzBUDrAOu7d0oyh2heWD3-Fv`
  (PRIVATE, owner Wilson Mwangi, created 2026-12-31), downloaded to
  `google_drive/printy-neumorphic.svg` (1,258,162 bytes) and kept in-repo at
  `docs/source/printy-neumorphic.svg`.
- **Inspected:** yes — programmatically (Python over the XML), because the
  embedded base64 font makes text tools truncate. Measured: 33 screens
  (`PAGE-01`…`PAGE-33`), colour histogram, radius histogram, type sizes and
  weights, letter-spacing, stroke widths, neumorphic filter definitions
  (`neuR`, `neuS`, `neuBtn`, `neuI`, `neuI2`), sidebar metrics (248 px) and
  control radius (`rx=14`). Findings are recorded in
  `docs/design-inventory.md` and implemented in `app/assets/styles/`.
- **Screen inventory:** all 33 screens were extracted and mapped 1:1 to routes
  (`docs/design-to-component-map.md`).

## 2. Brand and font assets (Google Drive folder `1ZPiM…`)

- **Inspected:** the file listing; every asset used by the app was downloaded
  and committed under `public/`:
  - `printy-logo-brand.svg` → `public/logo.svg`,
    `printy-mark-brand.svg` → `public/logo-mark.svg`,
    `printy-wordmark-brand.svg` → `public/wordmark.svg`
  - on-dark variants (`logo/mark/wordmark-on-dark.svg`) and mono variants
    (`mark-mono.svg`, `wordmark-mono.svg`) → `public/brand/`
  - `icon-favicon.svg` → `public/favicon.svg`
  - `icon-nairobi-skyline.svg` → `public/brand/icon-nairobi-skyline.svg`
  - Aglet Sans TTFs (Regular, Semibold, Bold, Ultra) and
    `Montserrat-Variable.woff2` → `public/fonts/`, wired via `@font-face` in
    `app/assets/styles/main.css` (Ultra is loaded for the display weight used
    by headlines; italics were listed but not used by the design, so they are
    not shipped).
- **Not downloaded:** the nine product photos in the same folder — the design
  screens use flat neumorphic placeholders, not photography. The italic Aglet
  cuts were also left out for the same reason.

## 3. Frontend reference sources (Google Drive folder `17SUb61Fcw7d4wOEgELmyA5rMMNQ8U4Nv`)

- **Listing inspected:** 19 TypeScript files (notifications, printer-jobs,
  messages, responses, manager, live-desk, attention, calculator, client-jobs,
  admin, auth, mpesa, shop, intake, profile, tracked-jobs, workflow,
  offline-claim, assignments), modified 2026-11-07 … 2026-12-18.
- **Not inspected.** The files were never downloaded: the authoritative source
  for every API shape in this app is the backend repository itself (section 4),
  which supersedes a stale frontend dump. This app is an independent
  reconstruction, so copying an earlier frontend — even if available — would
  not have been the instruction. **No statement in this app or its docs claims
  knowledge of those files' contents.**

## 4. Backend — `github.com/WillieIlus/printy_api`

- **Source:** shallow clone used read-only (`/tmp/printy_api`; re-clone if a
  session loses it).
- **Inspected (read-only, targeted):**
  - `api/urls.py` — the full endpoint surface (the app calls only endpoints
    verified here; see `docs/api-integration-map.md`).
  - `jobs/action_resolver.py` — `resolve_next_step`, `_next_action_key`,
    `_ACTION_EXPLANATIONS`, `_action_params`, `HANDOVER_CODE_ACTIONS`,
    printer-stage branching (`accept`, `printing`, `finishing:*`,
    `quality_check`, `ready_for_dispatch`, `artwork_check`).
  - `jobs/card_views.py` — `ManagedJobCardView`, `ManagedJobNextActionView`,
    `_perform_next_action` (every accepted code and its service call).
  - `jobs/ticket_projection.py` — `build_ticket`, seven internal stages
    collapsed to five customer stages, server stage states/timestamps,
    progress and owner projection.
  - `jobs/serializers.py` — `ManagedJobSerializer` (legacy fields + `ticket`),
    `JobFileSerializer` (file_type/status/visibility/version/download_url).
  - `api/ticket_views.py` — `JobTicketView` payload assembly
    (`ticket`, `quote`, `card`, `thread`, `timeline`, `job_id`,
    `quote_request_id`, `viewer_role`) and the rule that the handover code is
    popped before serialisation.
  - `jobs/card_projection.py` — thread federation (`build_thread` item types),
    manager/client payload rules.
  - `jobs/order_events.py` — `serialize_order_event` (timeline rows).
  - `quotes/ticket_references.py` — `JT-YYYYMMDD-NNNN` canonical references,
    `QR-…` aliases, reference resolution.
  - `quotes/quote_projection.py` — `build_quote_card` (`spec`, `price`,
    `status`, buyer-safe money).
  - `api/admin_desk_views.py` / `api/admin_ops_views.py` / `api/admin_audit.py`
    — admin users/detail (`audit_history`), manager & printer verification
    decisions (`decision: approve|reject`, reason required on reject),
    payments list + `resolve-review` (`confirm_paid` requires receipt),
    disputes list + `resolve` (`release|dismiss|refund`), shop rows.
  - `api/dashboard_views.py`, `api/services/admin_dashboard.py` — role counts
    and the admin dashboard payload.
  - `api/manager_quote_views.py`, `api/pricing_views.py`,
    `api/workflow_views.py`, `api/workflow_serializers.py` — manager
    calculator quotes (create/send/revise, `_record_payload` incl. token/link),
    `QuoteFinancialPreviewView` (`production_cost` + `manager_markup` in),
    intake submit (`IntakeSubmitSerializer`), `PartnerProductionMatchView`
    (POST with calculator inputs; `PartnerProductionMatchResultSerializer`),
    quote request detail (`QuoteRequestReadSerializer`), shop dashboard home.
  - `jobs/views.py` — `ManagedJobListView` (actor-scoped list),
    `ManagedJobFileListView`, artwork upload rules.
  - `notifications/views.py` + `notifications/serializers.py` — list/feed/
    mark-read/mark-all-read/unread-count, rendered title/body/action_url.
  - `api/quote_views.py` — `ClientMessageInboxViewSet` /
    `ShopMessageInboxViewSet` (inbox, unread-count, read, mark-all-read).
  - `api/job_messaging_views.py` — job message bundle POST (`body` required).
  - `jobs/payout_views.py`, `jobs/auto_payouts.py` — `/payouts/mine/` payload
    (`results`, `summary.released_total/awaiting_total/payout_count`,
    `account_notice`).
  - `api/manager_money_views.py` — `/manager-money/summary/` shape
    (`range`, `totals.job_count/earnings_released/earnings_held_in_escrow/fees_paid`,
    `by_source`).
  - `api/workflow_views.py` `ShopHomeDashboardView` — shop counters payload.
  - `jobs/models.py`, `jobs/choices.py` — `ManagedJobStatus`, `JobFileStatus`,
    `JobFileType`, payout statuses (used to type `JobStatus`, artwork states
    and payout rows).
- **Not inspected:** database dumps, settings with credentials, test fixtures
  with customer data. Nothing outside the git-tracked source was read.

## 5. Dependency dump (Google Drive folder `14pzul…`)

A dumped `node_modules` tree (410 items). **Not used** — dependencies are
declared fresh in `package.json` and resolved from the npm registry by Yarn.

## 6. Pre-existing repository content

- `README.md` (2,704 bytes) at the repo root describing the intended static
  Nuxt 4 frontend. **Inspected** and preserved untouched; its stated
  conventions (browser calls `printy_api` via `NUXT_PUBLIC_API_BASE`,
  CSRF/role-header handling in `useApi.ts`, `auth.global.ts`, pages under
  `app/pages/{buyer,manager,printer,admin}` plus `{q,client,track}`,
  `/app/...` link mapping, server-payload stages) are all honoured.
