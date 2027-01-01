# Implementation plan (as executed)

The build followed eight phases. "Verified" below means the named tool ran
clean — nothing is claimed that was not executed.

## Phase 0 — Sources and toolchain
- Measured `printy-neumorphic.svg` with Python (colours, radii, type, filters,
  33 screens) → `docs/design-inventory.md` values.
- Shallow-cloned `printy_api` for read-only endpoint/action verification.
- Verified node v22, Yarn 1.22.22, npm registry reachability, disk space.
- Decided the toolchain: Nuxt 4 (srcDir `app/`), Pinia, Tailwind v4 via
  `@tailwindcss/vite`, vitest + happy-dom, Yarn only.

## Phase 1 — Foundation
- `package.json` (scripts: dev/build/typecheck/test, `packageManager` yarn),
  `nuxt.config.ts` (devProxy `/api` → `NUXT_API_BASE`, runtimeConfig,
  0.0.0.0-friendly dev server), `tsconfig.json`, `.gitignore`, `.env.example`.
- `assets/styles/`: `design-tokens.css`, `neumorphism.css`, `main.css` — the
  measured tokens only, no invented palette entries.

## Phase 2 — Domain and shell
- `types/index.ts` (canonical five stages, ticket, quote, message, admin rows…),
  `utils/format.ts` (whole-KES money), `utils/stages.ts` (the single
  status→stage map + `deriveStages` fallback), `utils/navigation.ts`.
- `composables/useApi.ts` (cookie JWT + CSRF + role header + one 401 refresh),
  `composables/useAuth.ts`, stores `auth`/`toast`, middleware
  `auth.global.ts`/`role.ts`, `app.vue`, layouts `default|auth|app`.

## Phase 3 — UI kit
- 23 primitives in `components/ui/` covering every neumorphic element found in
  the SVG.

## Phase 4 — Shared + job-ticket components
- 17 shared components (badges, tables, dialogs, cards), 7 job-ticket
  components (header/rail/action/card/activity/timeline), 6 artwork
  components, 2 messaging components.

## Phase 5 — Public + buyer surfaces
- Landing, calculator (public preview → intake submit → artwork upload),
  track, share/q token pages, about/contact, settings.
- Buyer dashboard, jobs list, ticket detail (quote → payment → artwork →
  production → delivery panels), quote request + artwork, messages,
  notifications.
- Auth: sign-in, forgot/reset, role-selection, per-role registration,
  onboarding.

## Phase 6 — Manager / printer / admin workspaces
- Manager: dashboard, jobs list, ticket detail (handover strip, QC + dispatch
  authorisation dialogs, artwork review actions), pricing flow, artwork
  review, quote share, clients, earnings, messages.
- Printer: dashboard, jobs list, ticket detail (production instructions,
  approved artwork, dispatch requiring manager coordination), shop, earnings,
  messages.
- Admin: ops desk, users list + detail, verification queues, tickets + ticket
  detail, payments with review resolution, disputes with resolution, messages.

## Phase 7 — Backend-contract verification pass
Every page/store call was re-checked against the cloned backend before
compiling, which produced these corrections (details in `docs/decisions.md`):
- Ticket read path re-aimed at `GET /tickets/<ref>/` (wrapper payload) with a
  normaliser that also accepts list rows and legacy cards.
- Action codes limited to the resolver's set; quote actions moved to the quote
  workflow; dispatch/confirm-delivery parameter shapes fixed
  (`handover_code`, never a client-supplied code on dispatch).
- Artwork chain re-aimed at `/managed-jobs/<id>/files/` (JobFile rows) and
  `/job-files/<id>/…` transitions.
- Notifications re-aimed at PATCH mark-read endpoints + unread-count.
- Messages re-aimed at the role inboxes (`/client/messages/`, `/shop/messages/`)
  and ticket-thread deep links for manager/admin.
- Earnings re-aimed at `/payouts/mine/` and `/manager-money/summary/` payloads.
- Admin surfaces re-aimed at the verified admin endpoints (verification
  decisions, resolve-review, dispute resolutions) — the backend has **no**
  user suspend/restrict endpoint, so the UI performs none.

## Phase 8 — Install, typecheck, tests, build, docs
- `yarn install` — lockfile committed.
- Type fixes until `yarn typecheck` reported 0 errors (strict).
- Unit tests written for the stage mapping, money formatting and ticket
  normalisation; `yarn test` 26/26.
- `yarn build` — and a real defect found and fixed: the Tailwind Vite plugin
  was not registered, so no utilities were generated; after registering it the
  output CSS was re-verified (utilities + neumorphism + compiled component
  classes, no literal `@theme`/`@apply` remaining).
- Dev-server smoke test: `/`, `/auth/sign-in`, `/calculator` 200; `/buyer`
  redirects unauthenticated users to sign-in; brand SVGs and fonts served.
- Docs set written (this file and its siblings).
