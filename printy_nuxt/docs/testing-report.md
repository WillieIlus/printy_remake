# Testing report

All commands were run in `printy_nuxt/` with Yarn on node v22. Results below
are the real outputs, condensed.

## `yarn install`

```text
[4/5] Linking dependencies...
[5/5] Building fresh packages...
success Saved lockfile.
$ nuxt prepare
Done in 32.71s   (later refresh after devDep bumps: Done in 4.42s)
```

Lockfile (`yarn.lock`) is committed. Warnings only (peer-dep range notices for
vite/rolldown), no failures.

## `yarn typecheck` (vue-tsc, strict)

Final state: **0 errors** across the app (pages, components, stores,
composables, middleware, types).

Real errors found and fixed on the way (evidence the check is meaningful):

- `manager/pricing/[id].vue` — invalid in-template TS cast (syntax errors).
- `useApi.ts` — rewritten against ofetch's real types (`FetchOptions<'json'>`,
  `Headers`-based request interception, explicit 401-refresh in `request`)
  after the first version mis-typed `options.context`, `client.request`, and
  header casting.
- Admin types corrected to the backend rows (`AdminUserRow`/`AdminUserDetail`
  via `Omit`, `AdminAuditEntry` as the server's LogEntry payload), removing
  phantom fields (`user_ref`, `account_status`, `last_active`).
- `JobStatus` corrected to the backend's `ManagedJobStatus` vocabulary
  (`draft…disputed`), which exposed stale comparisons in
  admin/manager/printer dashboards — all fixed.
- `Message`/`NextAction`/`JobTicket.buyer` made nullable where the server
  projection really is; role map made total for `system`.

## `yarn test` (vitest + happy-dom)

```text
Test Files  3 passed (3)
     Tests  26 passed (26)
```

- `app/utils/stages.test.ts` — exactly five canonical stages; every real
  `ManagedJobStatus` maps to the right stage; `deriveStages` fallback state
  transitions; `nextStage`/`overallProgress`.
- `app/utils/format.test.ts` — whole-KES formatting and rounding display,
  durations, initials, label casing, truncation.
- `app/stores/jobs.test.ts` — ticket normalisation against both real payload
  shapes: the `GET /tickets/<ref>/` wrapper (server stage projection trusted,
  `next_action.key = advance_production` preserved, JT reference and numeric
  job id, buyer-safe quote card with a single client total) and the
  `ManagedJobSerializer` list row (`mark_dispatched` action, completed
  production stage).

## `yarn build`

```text
◆ Client (vite) built in 2.50s · 574.15 kB (216.34 kB gzip)
  Server (vite) built in 2.60s · 776.69 kB
  Nitro (rollup) built in 4.98s → 5.14s · 2.33 MB
◆ Build complete
```

Two build-level defects were caught and fixed by inspecting the emitted CSS:

1. `@apply` inside `@layer components` was emitted literally (lightningcss
   minifier warning) — replaced with plain declarations; verified
   `.label-caps`/`.container-page` compile.
2. The Tailwind Vite plugin was not registered, so **zero** utility classes
   were generated. Fixed in `nuxt.config.ts`
   (`vite.plugins: [tailwindcss()]`); re-verified the bundle now contains
   `.mx-auto`, `.bg-cream`, `.neu-raised{`, compiled theme variables and **no**
   literal `@theme`/`@apply`.

## Dev-server smoke test

`yarn dev` (0.0.0.0:4173):

- `/` → 200 (SSR HTML contains the marketing headline and neumorphic classes)
- `/auth/sign-in`, `/calculator` → 200
- `/buyer` unauthenticated → **302** to `/auth/sign-in?redirect=/buyer`
  (global auth middleware works)
- `/logo-mark.svg`, `/favicon.svg` → 200 (brand assets served)
- served CSS contains utilities + neumorphism classes

## What this testing does *not* cover

- No integration run against a live `printy_api` instance (no database or
  M-Pesa credentials in this environment); request/response shapes are pinned
  by reading the backend source and by the normaliser unit tests, not by
  end-to-end calls.
- No browser automation/screenshot diffing against the SVG — fidelity is by
  measured tokens, not pixel comparison.
- No load, i18n (beyond the backend's own rendered strings), or a11y audit.

Nothing in this report is aspirational: every ✓ above was executed, and the
two build defects it surfaced are documented in `docs/decisions.md` (15).
