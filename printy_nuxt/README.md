# Printy — Nuxt 4 frontend

An independent reconstruction of the Printy managed-printing product as a
Nuxt 4 + Vue 3 + TypeScript + Pinia + Tailwind CSS v4 application, faithful to
the supplied neumorphic design system and integrated against the real
`printy_api` Django backend.

Printy is managed printing in Kenya: one **Job Ticket** (`JT-YYYYMMDD-NNNN`)
carries a print job through **exactly five customer-facing stages** —
Quote, Payment, Artwork, Production, Delivery — with a print manager
coordinating verified print shops. Buyers never see shop identities, raw shop
prices, markups or Printy fees. Printers never see markups or fees, cannot
message buyers directly, cannot approve their own quality check and cannot
self-authorise dispatch. Money is escrow-held until the buyer confirms receipt
with a private handover code that is never printed on a label.

## Quick start

```bash
cd printy_nuxt
yarn install          # Yarn only — npm/pnpm are not used
yarn dev              # http://localhost:3000 (binds 0.0.0.0)
yarn typecheck        # vue-tsc over the whole app
yarn test             # vitest unit tests
yarn build            # production build (.output/)
```

### Environment

Copy `.env.example` to `.env`:

| Variable | Purpose | Default |
| --- | --- | --- |
| `NUXT_API_BASE` | Server-side/dev-proxy target for the Django API | `http://127.0.0.1:8000/api` |
| `NUXT_PUBLIC_API_BASE` | Browser-facing API origin for static deployments; empty = relative `/api` (Nitro dev proxy or deployment reverse proxy) | *(empty)* |

In development `/api/**` is proxied to `NUXT_API_BASE` so JWT cookies stay
first-party. No secrets live in this repo; `.env` is git-ignored.

## Architecture

```
printy_nuxt/
├── app/
│   ├── assets/styles/     design-tokens.css · neumorphism.css · main.css
│   ├── components/
│   │   ├── ui/            23 neumorphic base primitives (BaseButton, RaisedSurface, …)
│   │   ├── shared/        StatusBadge, PriceBreakdown, DataTable, ConfirmationDialog, …
│   │   ├── job-ticket/    header, 5-stage rail, action panel, card, activity, timeline
│   │   ├── artwork/       uploader, version history, delivery tracker
│   │   └── messaging/     thread, composer
│   ├── composables/       useApi (cookie-JWT client), useAuth
│   ├── layouts/           default (public), auth, app (workspace shell)
│   ├── middleware/        auth.global.ts, role.ts
│   ├── pages/             buyer/ manager/ printer/ admin/ + auth, public, share, track
│   ├── stores/            auth, toast, jobs, quotes, artwork, messages, notifications, admin
│   ├── types/             domain types mirroring the API serializers
│   └── utils/             format (KES/dates), stages (five-stage mapping)
├── docs/                  source, design, decisions, API map, testing, remaining work
├── public/                brand SVGs (logo, mark, wordmark, favicon) + Aglet Sans fonts
└── nuxt.config.ts
```

### The backend owns the workflow

The frontend renders whatever the server projects and never invents a
transition of its own:

- **Read path** — `GET /api/tickets/<JT-reference>/` returns the
  role-projected Job Ticket: server-computed five-stage projection,
  owner/next-action, quote card, federated conversation thread and timeline.
- **Write path** — one endpoint, `POST /api/managed-jobs/<id>/actions/next/`,
  carrying the **server's own action code** from the ticket payload
  (`accept_job`, `start_printing`, `advance_production`, `pass_qc`,
  `mark_dispatched`, `review_artwork`, `dispatch_job`, `reassign_job`,
  `coordinate_delivery`, `confirm_delivery`, `approve_artwork`). Stale or
  replayed codes are rejected server-side; quote actions stay on the quote
  workflow (`/quotes/<id>/accept/`, `/manager-quotes/…`).
- **Stage mapping** — `app/utils/stages.ts` is the only place backend statuses
  map onto the five canonical stages, used only as a fallback when the server
  omits its stage projection.

### Auth and roles

Cookie-based JWT (`credentials: 'include'`, `X-CSRFToken` from the
`csrftoken` cookie) with one transparent `/auth/token/refresh/` retry on 401.
The active role is sent as `X-Printy-Active-Role` using the backend's
vocabulary: `buyer→client`, `manager→partner`, `printer→production`,
`admin→super_admin`. Four workspaces (Buyer, Manager, Printer, Admin) with
role-aware navigation, guards and onboarding; sign-in, registration per role,
forgot/reset password and role selection.

### Money

Whole KES only (`Intl.NumberFormat('en-KE')`, 0 fraction digits), matching the
backend's single `ROUND_HALF_UP` rounding. The invariant
`shop_payout + manager_payout + printy_fee == client_total` is rendered only
where the server exposes each term: buyers see one client total;
managers see the internal split in `PriceBreakdown` with `revealInternal`;
printers see their payout only.

## Verification

```text
yarn install    ✓ (lockfile committed)
yarn typecheck  ✓ 0 errors (vue-tsc, strict)
yarn test       ✓ 26/26 (vitest: stage mapping, money formatting, ticket normalisation)
yarn build      ✓ nuxt build (utilities + neumorphism verified in output CSS)
```

See `docs/testing-report.md` for scope and limitations.

## Documentation

| Document | Contents |
| --- | --- |
| `docs/source-material-inventory.md` | Every supplied source, what was inspected, what was not |
| `docs/design-inventory.md` | The 33 design screens, tokens, radii, type scale, shadows |
| `docs/design-to-component-map.md` | Design elements → CSS tokens → Vue components → routes |
| `docs/implementation-plan.md` | The phased plan as executed |
| `docs/decisions.md` | Decisions and their reasons (workflow, privacy, typing, tooling) |
| `docs/api-integration-map.md` | Every backend endpoint this app calls, per role |
| `docs/testing-report.md` | What was run and what it proves |
| `docs/remaining-work.md` | Honest list of what is not done |
