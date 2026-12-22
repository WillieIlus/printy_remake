# Phase 2: Role privacy, data visibility and production authorization

Prototype: Printy independent prototype (`WillieIlus/printy_remake`), branch `arena/e303c87b-printy-remake`.
Date: 2026-12-20. Observed HEAD `4039fee` (see §13 and `docs/audit/phase2-evidence/branch-head-reconciliation.txt`).

**Verdict: PARTIALLY ACCEPTED** (unchanged by Phase 2.1; see `docs/audit/phase-2.1-closure.md`).

> **Phase 2.1 update.** The admin chooser entry, the `user-p1` printer fallback, the raw errors from `approve_artwork` and `initiate_payment`, and the store/auth session wiring listed below as open are now fixed and tested. The browser storage limitation (§9) and the failing journey H.storage check are unchanged. This report's original evidence is kept as-is; the Phase 2.1 evidence is in `docs/audit/phase2.1-evidence/`.

Reasons, in short:
- Every required matrix (buyer, manager, printer, admin), the reassignment rules, the message and notification boundaries, and the 16-step shared-browser session test ran and passed (16/16 on the final build). No required test was skipped. One required browser storage check (journey H.storage) fails and is kept as a failure, because browser storage holds the full dataset (§9).
- In the direct service tests, no unauthorised call succeeded.
- Not ACCEPTED because: the whole authorisation layer runs in the browser, so it is not security; the browser store still holds the full unscoped dataset (§4); admin is reachable from the demo sign-in chooser (§2); the auth facade and store wrappers were not updated to the session model (§14); and several items are unresolved (§12).

Principle applied: the buyer deals with the manager; the manager coordinates the printer; the printer fulfils production; Printy controls the workflow.

> **Important:** everything in this document describes client-side demonstration behaviour. It is not production security. In the production system, Django REST Framework must enforce authentication, ownership, object permissions, field exposure and role-based authorisation on the server. A field hidden in the UI or removed from a browser projection is not authorisation.

---

## 1. Role model

Roles (no new roles were added): `buyer`, `manager`, `printer`, `admin`.

| Role | Who | Identity used by services |
|---|---|---|
| Buyer | Customer account (`buyers[]`, `user-buyer-*` mapped by `buyer-N` ids) | `resolveActor` → `buyerId` |
| Manager | Printing manager (`managers[]`, `user-mN`) | `managerId` |
| Printer | Shop owner (`printers[]`, `user-pN`) | `printerId`, `shopId` |
| Admin | Oversight account (`user-admin`) | `role: admin` |

Active role is derived only from the signed-in demo session (`currentUserId` in `app/stores/prototype.ts`, resolved by `resolveActor` in `app/services/mock/access.ts`). The URL does not set or change the role. The route middleware (`app/middleware/role.global.ts`) redirects based on the session role only.

Authoritative backend source for the rules this model mirrors: `WillieIlus/printy_api` at `13a629a6` (read-only): `api/permissions.py`, `accounts/models.py`, `jobs/models.py`, `notifications/fanout.py`, `accounts/services/client_visibility.py`, `docs/QUOTE_ACCESS_RULES.md`.

## 2. Ownership map

Full table: `docs/audit/phase2-evidence/ownership-map-and-service-audit.md` §1. Summary:

- Buyer owns: own profile, own quotes (non-draft, no internal economics), own artwork, payments, delivery details, own job messages, own notifications.
- Manager owns: assigned jobs and their quotes (including internal economics needed to quote), coordination messages for assigned clients, QC and dispatch on assigned jobs, payments (payer phone stripped).
- Printer owns: nothing outside its assigned jobs. Sees approved artwork only, production events for its own printer id.
- Admin: oversight of all records; payment-provider callbacks only (`confirm_payment`, `timeout_payment`, `fail_payment`). No quote, QC, dispatch, or reassignment actions.

Admin reachability (flag): the demo chooser at `app/pages/auth/demo.vue` offers an "administrator" option. The admin is hidden from the in-shell role switcher (`AppShell.vue`, admin-gated), but it can be reached through sign-in. Recorded as unresolved in §14.

## 3. Permission matrix

Source of truth: `ROLE_ACTIONS` in `app/services/mock/workflow.ts` (lines 38–44). Every action first resolves the account from the session, then checks `canActOnJob`, then `ROLE_ACTIONS`, then stage guards. Results of the matrix tests are in §12.

| Action | Buyer | Manager (assigned job) | Printer (assigned job) | Admin |
|---|---|---|---|---|
| accept_quote, request_revision, reject_quote | Yes | No | No | No |
| upload_artwork, initiate_payment, confirm_receipt | Yes | No | No | No |
| request_cancellation_review, cancel_request | Yes | No | No | No |
| revise_quote (quote prep, under existing rules) | No | Yes (not if payment in progress; see §12 item 2) | No | No |
| request_artwork_changes, approve_artwork | No | Yes | No | No |
| assign_printer, reassign_printer | No | Yes (reassign only through explicit `reassign_printer`) | No | No |
| resolve_delay, start_rework, quality_fail, quality_pass | No | Yes | No | No |
| dispatch_delivery, fail_delivery, record_delivery_failure, reschedule_delivery | No | Yes | No | No |
| review_cancellation | No | Yes | No | No |
| accept_assignment, reject_assignment | No | No | Yes (own assignment only) | No |
| production_update, report_delay | No | No | Yes (own assignment only) | No |
| confirm_payment, timeout_payment, fail_payment | No | No | No | Yes (pending payments only; amount must match) |
| Buyer↔manager message | Yes (own job) | Yes (assigned job) | No | Read only |
| Printer → buyer message | — | — | Refused | — |
| Manager ↔ printer internal message | Not visible to buyers | No such channel in the prototype | No such channel in the prototype | Read only |
| Scenario load, demo reset | No | No | No | Yes |

Verified: direct service calls for each refused cell (access.test.ts), and browser steps 9, 10, 14 of the 16-step test.

## 4. Field visibility

Field-level projection in `app/services/mock/access.ts`, consumed by the store `view` getter. Classification of each finding is in §11.

| Field | Buyer | Manager | Printer | Admin | Where enforced |
|---|---|---|---|---|---|
| Other buyers' records | Hidden | Only assigned clients | Hidden | Visible | `buildScopedView` scope |
| Shop/printer identity on job | Removed (`printerId`, `shopId`) | Visible (own) | Own shop | Visible | `buyerJobView`, `printerJobView` |
| Raw shop cost, manager markup, Printy fee | Removed from quote | Visible on own quote | Hidden | Visible | quote projection (`internal` stripped for buyer) |
| Buyer phone, email, account | Own only | Only when originated or paid (`managerMayViewClientContact`) | Hidden (name `Customer`) | Visible | `buyerProjection` |
| Buyer name on artwork uploader | Own | Own job | `Customer` | Visible | artwork projection |
| Delivery address and recipient | Own job | Own job | Hidden | Visible | `printerJobView` (blank), deliveries scope |
| Payments | Own | Own job; payer phone stripped | Hidden | All | payments scope |
| Quality-check inspector name | Hidden (blank) | Visible | Hidden (blank) | Visible | QC projection |
| Manager name on printer timeline / QC | — | — | `Printy manager` / `Customer` | — | timeline projection |
| Internal notes, reassignment instructions | Hidden | Visible | Hidden | Visible | `INTERNAL_WORDS` filter on buyer copy; `PRINTER_EXCLUDED_EVENT` |
| Buyer-facing next-action text | Customer copy; manager/printer instructions replaced | — | — | — | `buyerNextAction` |
| Draft quote totals | Hidden (status `draft` filtered) | Visible | Hidden | Visible | quote filter |

Printer job page: the "Your manager" card is hidden for printers (`JobDetailPage.vue`, `v-if="role!=='printer'"`). Note: this UI gate is additional only; the projection already contains no manager identity.

## 5. Service authorisation

- **Identity source:** `simulateAction(data, userId, jobId, action, payload)` takes the account from `userId` (the session's `currentUserId`). The caller's claimed role is ignored (`resolveActor`).
- **Order of checks before any write:** account exists → job exists and `canActOnJob(account, job)` (same error for "missing" and "not yours", so ids cannot be probed) → action in `ROLE_ACTIONS[account.role]` → stage and state guards → mutation.
- **Rejected action:** no record changes. Verified by access.test.ts ("rejected action leaves records unchanged") and by the lifecycle suite.
- **Errors:** domain messages such as "This job is not available to your account." Known gaps (raw `Error` text in `approve_artwork`, `initiate_payment`) are listed in §12.
- **Store wrappers** (`jobs.ts`, `quotes.ts`, `payments.ts`, `notifications.ts`) are pass-throughs. They enforce nothing themselves (§14).

## 6. Production assignment

- Assignment is manual and manager-initiated. No automatic manager or printer assignment, no printer ranking, no manager-selection race was added.
- A manager can reassign only through the supported `reassign_printer` action. The manager's replacement-partner `<select>` in `JobDetailPage.vue` is shown only when `detailState === 'reassignment_required'`. It sends `{printerId}` in the payload.
- A printer loses authority immediately after reassignment: its job view disappears (scope check) and direct service calls on the job are refused.
- A printer may accept or reject only its own assignment. Printer `message` to buyer is refused in the service layer.
- Seed alignment (data change, justified): `shopId` on 11 jobs (job-09, 10, 11, 12, 13, 14, 15, 16, 17, 18, 20) and the matching quote `internal.shopId` now name the assigned printer's shop. Before this change, the printer's shop and the job's shop disagreed, so a printer's view could not be scoped consistently. Record: `docs/audit/phase2-evidence/seed-shop-alignment.json`. Original: `/tmp/mock-data.orig.json` (not in the repository).
- Backend reference: `ManagedJob.assigned_shop` and `JobAssignment` (history retained, `reassigned_from`). The backend keeps assignment history; the prototype does not yet keep an assignment history (flagged, §12).
- Manager verification is a backend gate for printer-facing resources (`PrintManagerMarketplaceAccess`, `is_verified_active_manager`). The prototype has no verification state; this is not modelled (§12).

## 7. Message and notification rules

- Buyer sees only its own customer-facing job messages (`messages` scope, buyer id match).
- Manager sees messages for assigned clients and jobs.
- Printer sees production communication for assigned work only. The prototype has no manager-printer message channel: every seeded message is manager–buyer, so printers receive production events only.
- Buyer–manager private conversations are not visible to printers (printer message scope is empty).
- Internal manager–printer messages are not visible to buyers (no such records are projected to buyers).
- Notifications: `notifications[].userId` values are buyer ids in the seed. Manager and printer notices are routed per role (`notice(..., 'manager')`). Backend equivalent: `notifications/fanout.py` (`_recipients`: printer audience is the shop owner, never the manager; a comment records that a previous mapping leaked client identity to printers).

## 8. Session behaviour

- Sign-in: demo chooser `app/pages/auth/demo.vue` calls `store.setRole(role, uid)`. No URL role or account is accepted.
- Role switch: `switchSession` replaces `currentUserId`; the scoped view is recomputed from the new session, so stale data from the previous role is not returned by the projection.
- Sign-out: `signOut()` calls `switchSession(null)`, sets a toast, and persists. It clears the active session. It does not delete records, payments, or job history (verified in 16-step steps 6, 12, 16). Role-specific transient UI state is cleared by the session change.
- Browser reload: session persists through `printy-prototype-state-v1` (`currentUserId`), so a reload keeps the signed-in role.
- Cross-tab: `persistence.client.ts` synchronises state through the storage event and BroadcastChannel. A role change in one tab changes the session in the other.
- Not verified: whether the initial state with no session redirects to the demo chooser in every route (initial store value is `buyer-2`; see §12).

## 9. Storage limitations

Verified from `app/stores/prototype.ts` (`persist`, `hydrate`):

- `localStorage['printy-prototype-state-v1']` holds the **full unscoped dataset** (`data`: all buyers, quotes with `internal` economics, printers, shops, payments with payer phone, messages, artwork with uploader names), plus `currentUserId`.
- Any user with developer tools can read every role's data from storage. Projection-only hiding is therefore presentation, not confidentiality.
- The seed artwork record `artwork[].uploadedBy` still contains the buyer name ("Brian Wairimu" for job-10 artwork v1). The printer projection shows `Customer` instead, but the stored record is unchanged.
- Role separation in storage: none. Records are shared between role sessions by design (for the shared-browser test), so a previous role's data stays in storage after sign-out.

These are classified as **present in browser storage**; they are not fixable in the prototype without a backend.

## 10. Server-side requirements (for Django REST Framework)

These are requirements for the production backend. The Django code was not modified in this phase.

1. Authentication on every job, quote, artwork, payment, delivery, message and notification endpoint.
2. Object-level permissions: buyer → own `ManagedJob` (`client`); manager → own `broker`; printer → `assigned_shop.owner`; staff only for oversight. Mirror `api/permissions.py` classes.
3. Field exposure in serialisers, not in the client: buyer serialiser excludes `assigned_shop`, cost, markup, fee, manager identity; printer serialiser excludes client identity and contact, delivery details, payments, quote breakdown, other shops' pricing, Printy fees; manager serialiser excludes admin settings.
4. Manager client-contact rule (client name, phone and email only when originated or paid): `accounts/services/client_visibility.py`.
5. Printer artwork: approved versions of the assigned job only, uploader shown as a neutral label (see §4).
6. Reassignment and printer changes: only through the supported reassignment workflow; history kept (`JobAssignment.reassigned_from`); no automatic reassignment.
7. Role-based actions: the action allowlist in §3 must be enforced by the server before any state change; the server ignores client-claimed roles.
8. Notification fan-out per role (`notifications/fanout.py`) must not route client identity to printers.
9. Admin: oversight only; no destructive capability and no bypass of payment integrity rules (amount match, append-only attempts, durable confirmed payment).
10. Manager verification gate for printer-facing resources (`PrintManagerMarketplaceAccess`).

## 11. Previous findings status

Prior findings are from `docs/audit/findings.md` (F-01..F-30) and `docs/audit/role-privacy.md`.

| Finding | Prior issue | Current status | Classification |
|---|---|---|---|
| F-19 | Role taken from URL; no enforced boundary | Role now derives from session; URL does not set role. No server enforcement. | Properly restricted in the prototype session; requires backend authorisation for production |
| F-14 | Internal cost split present in browser storage | Hidden from buyer and printer projections. Still in storage. | Present in browser storage (unresolved) |
| F-06 | Buyer `nextAction` exposed manager and printer instructions | Buyer copy mapped; internal wording filtered (`INTERNAL_WORDS`) | Properly restricted (service projection) |
| F-07 | Draft quote total visible to buyer | Draft quotes filtered from buyer view | Properly restricted (service projection) |
| F-08 | Printer sees buyer uploader name and delivery area | Printer: uploader `Customer`, delivery blank, buyer id blank. Seed still has the name. | Properly restricted in projection; present in browser storage |
| New: printer timeline and QC showed manager names | Found in this phase (`user-p2`, `user-p3`, `user-p6`) | Fixed: `Printy manager` / blank inspector | Properly restricted (projection) |
| New: printer job page showed "Your Printy manager" card | Found in this phase | Hidden for printers | Hidden only in UI, plus projection has no manager identity |
| New: buyer job pages crashed (500) for 23 of 51 pages | Null `shopId` read on a projected job with no `internal` | Guarded (`internal?.shopId`); all 51 job pages render | Fixed (defect, not privacy) |
| New: manager contact (phone, email) visible to any assigned manager | Prior UI | Now only when originated or paid (backend rule) | Properly restricted (projection) |
| New: admin reachable through demo sign-in chooser | — | **Phase 2.1: fixed.** Removed from the chooser; separate restricted entry `/auth/administrator`; ordinary switch refuses admin. | Fixed (prototype; not authentication) |
| New: raw `Error` text reaches buyers on `approve_artwork`, `initiate_payment` | — | **Phase 2.1: fixed.** `DomainError` with next steps; unexpected failures show a generic message and log the raw error. | Fixed (user-facing error handling) |

## 12. Tests and results

Commands and outputs are stored in `docs/audit/phase2-evidence/`.

| Check | Command | Result | Evidence |
|---|---|---|---|
| Typecheck | `yarn -s typecheck` | exit 0 | `typecheck-output-final.txt` |
| Build | `yarn -s build` | exit 0 | `build-output-final.txt` |
| Lifecycle suite (Phase 1 and 1.1) | `yarn -s test:lifecycle` | 50 tests: 48 pass, 0 fail, 2 todo (known seed date TODOs) | `lifecycle-test-output-final.txt` |
| Access suite (Phase 2 matrices) | `yarn -s test:access` | 47 tests: 47 pass, 0 fail | `access-test-output-final.txt` |
| 16-step shared-browser session | `docs/audit/phase2-evidence/session-16-step.mjs` | 16 pass, 0 fail (final build) | `session-16-step-stdout-final.txt` |
| Job page crawl (every account × every visible job, 51 pages) | `regression/crawl-job-pages.mjs` | 51 of 51 render; 0 page errors (final build) | `regression/crawl-stdout-final.txt`, `regression/crawl-job-pages-results.json` |
| Phase 1 browser regression | `regression/phase1-browser-phase2.mjs` | 28 pass, 0 fail | `regression/phase1-browser-stdout.txt` |
| Journeys A–H regression | `regression/journeys-phase2.mjs` | A–C: 43 pass, 0 fail (`journeys-stdout.txt`). D–H rerun after harness fix: 38 pass, 1 fail (H.storage, known limitation) (`journeys-stdout-DEFGH-rerun.txt`) | see left |

Final run status: `docs/audit/phase2-evidence/regression/run-final-status.txt`. The first full journeys output (`journeys-stdout.txt`) shows 20 failures in D–H; those are superseded by the harness fix in item 8 below and are kept as evidence. Earlier superseded runs: `regression/run-1-superseded/`, `run-2-startup-refused/`, `run-3-superseded/`. Evidence index: `docs/audit/phase2-evidence/README.md`.

Matrices covered by `tests/access.test.ts`: session identity; buyer matrix; manager matrix; printer matrix; printer reassignment (manager only); admin matrix; message and notification boundaries; printer no-identity for all printers and all jobs; seed shop alignment.

Failures found during this phase and their causes:

1. 16-step run 1 failed at step 7: printer job page showed "Your manager" card. Cause: UI gate missing. Fixed.
2. Printer projection leaked manager names (timeline actor, QC inspector) for `user-p2`, `user-p3`, `user-p6`. Fixed in projection.
3. Buyer job pages returned 500 (`Cannot read properties of undefined (reading 'shopId')`) for 23 of 51 pages (all buyers, and manager/printer pages for job-10 and job-18). Cause: a line-25 read of `internal.shopId` on a projected job that has no `internal`. An earlier edit that was meant to guard line 25 had not been applied (the grep matched a different line). The crawl found it; line 25 is now guarded with `internal?.shopId`.
4. Phase 1 browser check `P1.F02.buyerSeesCorrectionNeeded` failed and then `setInputFiles` timed out. Cause: the 500 above. Not a test defect.
5. Phase 1 check `P1.seed.job08StatusConfirmed` failed. Cause: my buyer-copy override replaced the real status "Payment confirmed · production setup" with "Production is being arranged". Fixed: the real label is shown unless it contains internal wording.
6. Phase 1 check `P1.F01.completedOnce` failed. Cause: my buyer-copy override replaced "Delivered · order complete" with "Order complete" (capital O), which does not match the lowercase check. Fixed by removing the override; the real label is shown.
7. First regression attempt aborted at startup with connection refused on the preview. Infrastructure, not app. Preview restarted; rerun.

8. Journeys D: the reassign step clicked "Select another print partner" without choosing a replacement. The app refused it ("Choose a production partner … No partner is selected automatically"), which is correct, so the job stayed in Production and E–G, which use the same job, failed in cascade. Cause: the harness predates the replacement-partner picker. Fix: the harness now selects `printer-2` through `#reassign-printer-<job>` before reassigning, and checks that the picker exists. This is the manager's explicit choice, not automatic selection. D–H rerun: all pass except H.storage.
9. H.storage.buyerBrowserHasNoInternalEconomics FAILS and is kept as a FAIL. Cause: `localStorage` holds the full dataset including `productionCost` and `printyFee` (§9). This is the storage limitation, not a fixed defect.

No check was weakened. The failures in items 5 and 6 were resolved by restoring the real status label, not by changing the assertions. The harness change in item 8 adds a step that the Phase 2 UI requires; it does not remove an assertion. Item 9 remains a failure.

Lifecycle wording review (flag for review): four rejection regexes in `tests/lifecycle.test.ts` were changed from gate-specific copy to authorisation copy (for example, `/not available for your account/` for wrong-role or wrong-job refusals). The job-06 printer fallback in the lifecycle test is `user-p1`. The original regex text is not preserved in the workspace: the Phase 1 run-4 output keeps only subtest names, such as "rejects fail_delivery before dispatch, and from the buyer role (job-15)". A snapshot of the current file is in `lifecycle.test.snapshot-final.ts`. Decision required: confirm the authorisation copy is acceptable, or restore the gate-specific wording.

## 13. Files changed

Phase 2 changes (uncommitted; Phase 1 and 1.1 changes are also uncommitted and kept):

- `app/services/mock/access.ts` (new): actor resolution, `canSeeJob`/`canActOnJob`, client-contact rule, role projections, `buildScopedView`, buyer copy tables.
- `app/services/mock/workflow.ts`: `simulateAction` identity from session; `ROLE_ACTIONS` allowlist; `sendJobMessage`; `selectInternalShop`; `ActionPayload.printerId`.
- `app/stores/prototype.ts`: session-derived role getters; `setRole`, `switchSession`, `signOut`; service-backed `runAction`, `sendMessage`, `selectShopForQuote`; admin-only `loadScenario`, `resetDemo`.
- `app/middleware/role.global.ts`: client-only, session-driven redirects; URL no longer sets role.
- `app/data/mock-data.json`: seed shop alignment for 11 jobs (justified in §6).
- `app/components/jobs/JobDetailPage.vue`: manager card hidden for printers; replacement-partner select bound to `reassignPrinterId`; `internal?.shopId` guard.
- `app/components/shared/AppShell.vue`: sign-out; admin-gated switcher and demo tools.
- `app/pages/auth/demo.vue`: `openWorkspace()` calls `store.setRole`; no URL role.
- `app/components/shared/ActivityPage.vue`, `DirectoryPage.vue`, `WorkspaceOverview.vue`, `quotes/*`, `manager/EarningsPage.vue`, `jobs/JobRow.vue`: projection-driven views.
- `tests/access.test.ts` (new), `tests/lifecycle.test.ts` (wording and fallback changes, see §12), `package.json` (`test:access`).
- Evidence: `docs/audit/phase2-evidence/` (new files only). `docs/audit/phase-1-lifecycle-remediation.md`, `docs/audit/role-privacy.md`, `docs/audit/findings.md`, `docs/audit/evidence/out.txt`, `journey-results.json`, and tracked screenshots were not modified.

Not changed: Django backend, calculator (F-04), the six lifecycle stages, payment workflow, quote pricing, palette and visual system, roles.

## 14. Remaining limitations

1. **Frontend-only authorisation.** All enforcement runs in the browser's mock services. It is not production security. Server-side enforcement (§10) is required before any real data.
2. **Full dataset in browser storage** (§9). Role separation is presentation only.
3. **Admin reachable through the demo sign-in chooser** (§2, §11). The brief says admin must not be reachable through ordinary role selection. A product decision is needed: remove it from the chooser, or accept it as a demo account.
4. **Auth facade and store wrappers not updated.** `app/stores/auth.ts` (`role`, `user`, `switchDemoRole`, `registerBuyer`) still wraps the old model; `jobs.ts`, `quotes.ts`, `payments.ts`, `notifications.ts` are pass-throughs. Sign-in, store wrappers and persistence need a final pass.
5. **`revise_quote` payment guard (beyond the brief).** `workflow.ts` refuses a quote revision when a payment is pending, timed out, or confirmed. This is not in the Phase 2 brief. It protects payment integrity, so the smallest correction is to keep it and confirm with the user; the alternative is to limit the refusal to confirmed payments only. Not removed silently.
6. **Raw errors.** `approve_artwork` and `initiate_payment` throw raw `Error` text to the buyer. Needs domain error wording.
7. **Artwork uploader in seed** (job-10 artwork v1 `uploadedBy: "Brian Wairimu"`) stays in stored data. Phase 1.1 open item: decide whether the seed should record a role-neutral uploader. Not changed in Phase 2.
8. **Manager verification and assignment history** are not modelled. The backend keeps both; the prototype does not.
9. **Lifecycle wording** changed for four rejection checks and the job-06 printer fallback (§12). Needs review.
10. **Message channel.** The prototype has no manager–printer message channel, so the internal-message boundary is tested for absence rather than for filtering.
11. **Initial session.** The store's initial `currentUserId` is `buyer-2`. Confirm no route renders a role workspace without a chosen session.
12. **Crawl check depth.** The job-page crawl checks that pages render without server or runtime error and that key headings appear. It does not check every field. Field rules are covered by `access.test.ts`.
13. **Phase 1.1 status.** Phase 1.1 (payment and seed consistency) verdict remains pending. Its open items are listed in `docs/audit/phase-1-lifecycle-remediation.md`.
14. **Not exercised:** `QuoteRequestForm.vue` and `sign-up.vue` compile in the build but are not exercised by the browser tests.
15. **Branch base.** The branch note gives base `e0f8dad`; `HEAD` is `4039fee`, a checkpoint commit on top of it. Reconciliation is in `branch-head-reconciliation.txt`.

Nothing was committed.
