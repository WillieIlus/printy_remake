# Phase 2.1 closure: privacy and authorisation

Prototype: Printy independent prototype (`WillieIlus/printy_remake`), branch `arena/e303c87b-printy-remake`.
Date: 2026-12-20 (UTC). Scope: close the privacy and authorisation gaps in Phase 2 only.
Evidence: `docs/audit/phase2.1-evidence/` (new). Previous evidence is unchanged.

**Verdict: PARTIALLY ACCEPTED.**

Reason, in short: every authorisation and session item in scope is fixed and tested. The required storage test (journey H.storage) still fails, because the browser stores the full dataset. That is a prototype limitation that the mock architecture cannot remove without a backend, so it is not closed here. Phase 2 is therefore not accepted. Nothing in this report is production security (see §9).

Principle applied: the buyer deals with the manager; the manager coordinates the printer; the printer fulfils production; Printy controls the workflow.

---

## 1. Summary of outstanding issues

| # | Issue | Status | Classification |
|---|---|---|---|
| 1.1 | `revise_quote` guard: revision while a payment is pending, timed out or confirmed | **Fixed** (guard kept, refusal split by state, tests for every payment state) | Authorisation / workflow integrity |
| 1.2 | Four changed lifecycle regexes, which were simply approved | **Fixed** (each rewritten with rule, action, lifecycle condition, exact reason and no-mutation check). Original regex text not recoverable (§3) | Test integrity |
| 1.3 | Admin reachable from the ordinary demo chooser and the role switcher | **Fixed** (removed from chooser; separate restricted entry `/auth/administrator`; ordinary role switch refuses admin) | Authorisation |
| 1.4 | Job-06 printer fallback (`user-p1`) for unassigned jobs | **Fixed** (fallback removed; tests for assigned, unassigned, previous printer, history) | Authorisation |
| 2 | One authoritative active-session identity; stale and URL-carried identity | **Fixed** for the store, the service and the route middleware. Not a security boundary (§9) | Authorisation (prototype) |
| 3 | Browser storage holds unscoped records and contact details | **Unresolved** (measured, documented, pinned by tests; journey H.storage fails) | Prototype limitation |
| 3a | Buyer, printer and manager projections (identity, costs, contact) | **Fixed / verified** (18 projection tests; no leak found in the final checks) | Authorisation (projection) |
| 4 | Raw errors from `approve_artwork` and `initiate_payment` | **Fixed** (next step on every refusal; raw detail kept for development only) | User-facing error handling |

---

## 2. What changed, by issue

### 1.1 `revise_quote` payment guard (KEEP the guard)

Rule: a quotation can be revised only at the Quote stage, and never while a payment is pending, timed out or confirmed.

- `app/services/mock/workflow.ts` (`revise_quote`): the single refusal is split by state.
  - confirmed → "A payment is already confirmed for this job, so the quotation cannot be revised."
  - pending or timed out → "A payment is awaiting confirmation or review, so the quotation cannot be revised until its outcome is resolved."
- Failed and not-started payments do **not** block revision. The existing revision logic already resets the payment to `not_started` at the new total, so a buyer pays the current price. (An attempted extra line that also synced the amount was removed as redundant.)
- Tests: `tests/revise-guard.test.ts` covers pending, timed out, confirmed (refused, no mutation), not_started and failed (allowed, reset to `not_started` at the new total), no payment (allowed), a refused revision is not partly applied, and a failed payment can be retried with its attempt history kept.

Reasoning: revision happens at the Quote stage, and a payment record normally appears only after artwork approval. The Quote-stage payment tests are therefore defensive: they prove the guard holds if an inconsistent payment record exists.

### 1.2 Lifecycle regexes (no simple approval)

The four regexes that changed were each reviewed against the rule they protect. Each is now a rule-specific assertion with the lifecycle condition and no-mutation check:

| Test | Rule | Lifecycle condition | Exact reason asserted | Change |
|---|---|---|---|---|
| F-01: `fail_delivery` by buyer (job-15) | Only the manager records a failed handover, for an active dispatch | Buyer owns job-15; role allowlist refuses first | `^That action is not available for your account\.$` | Was `/not available for your account/`; now anchored |
| F-01: `dispatch_delivery` by buyer (job-15) | Only the manager dispatches | Lifecycle would allow the manager's dispatch (passed QC) | `^That action is not available for your account\.$` | Added the positive control: the manager's dispatch then succeeds, so the refusal is about role, not state |
| `record_delivery_failure` by buyer (job-16) | Only the manager records failure | Buyer owns job-16 | `^That action is not available for your account\.$` | Anchored |
| Job-06 `production_update` by an unassigned printer | Only the assigned printer acts | Job-06 has no printer; named non-owner `user-p1` | `^This job is not available to your account\.$` | Was a fallback identity; now an explicit named account |
| Repeat approval after approval (`approve_artwork`, job-05) | Approval is for the Artwork stage only | Job-05 is past Artwork after approval | `^Artwork approval is not open for this job yet\. …$` | Expectation updated: the message now names the stage condition |
| Revision with confirmed payment (job-02 synthetic) | Guard §1.1 | Confirmed payment exists | `^A payment is already confirmed …$` | Expectation updated: was the generic "in progress" wording |

Each `reject(...)` also asserts the dataset is byte-for-byte unchanged (existing helper), so every rejection is checked for no mutation.

Lifecycle result: **48 PASS, 0 FAIL, 2 TODO** (the two known future-dated seed records; unchanged). The two TODOs are listed separately and are not passes.

### 1.3 Admin out of the ordinary chooser

- `app/pages/auth/demo.vue`: role list is buyer, manager, printer. Admin accounts are filtered out.
- `app/pages/auth/administrator.vue` (new): deliberate entry. Requires an explicit acknowledgement checkbox, then calls `store.signInAdministrator()`. It is a local prototype control, not authentication, and says so on the page.
- `app/pages/auth/sign-in.vue`: links to the administrator entry as a restricted route.
- `app/stores/auth.ts`: `switchDemoRole` refuses `admin`. `signInAdministrator` is the only admin route.
- `app/components/shared/AppShell.vue`: the role switcher navigates only when the switch succeeds.
- Admin functionality is kept: the administrator can still simulate the payment callback and see all records. Nothing was removed to hide the option.

Behavioural proof: 16-step step 13 ("admin is not in the ordinary role switcher") and step 14 (admin route change refused for a quality call) pass.

### 1.4 Job-06 printer identity

- The `user-p1` fallback in `accountFor` is removed. A printer account for a job without a printer now fails the fixture loudly rather than picking a printer.
- `app/services/mock/session.ts` (`decideSignIn`): a printer sign-in for a job with no assigned printer is refused ("Choose a printer account. No printer is assigned to the selected job.").
- `tests/printer-assignment.test.ts` (new, 7 tests): the seed is consistent; an unassigned printer cannot accept or update; the manager assigns explicitly and history records it; the assigned printer can accept, a different printer cannot; after decline and reassignment the previous printer loses authority; history keeps both printers (`declined` then `assigned`); the decliner cannot be reassigned the same job; reassignment never happens automatically.
- `app/services/mock/workflow.ts` (`recordAssignment`): writes `job.assignmentHistory` on assign, decline and reassign. `app/types/domain.ts`: optional `Job.assignmentHistory`.

### 2 Active session identity

One session decides identity. The store, the route middleware and the service all use it.

- `app/services/mock/session.ts` (new): pure decisions (`decideSignIn`, `routeDecision`, `cloneRecords`). No `~` import at runtime, so tests call it directly.
- `app/stores/prototype.ts`: `setRole` delegates to `decideSignIn`; `switchSession` replaces the session and clears transient state (toast, error, follows, mobile nav, selected job if no longer visible); `signOut` clears the session and keeps records; `runAction`, `selectInternalShop` and `sendJobMessage` restore a deep-cloned snapshot on failure; hydrate drops a stored `currentUserId` that no longer resolves.
- `app/middleware/role.global.ts`: uses `routeDecision`. The URL is not a session source.
- Removed: `demoUserId` in the URL. The app no longer reads it. (The earlier regression adapter did; §6 explains the harness update.)

Tests:
- `tests/session.test.ts` (16): admin gate (ordinary role, admin account id, admin entry, cross-role account), printer sign-in per job, unknown account refused, route rules for each role and signed-out state, previous-role access loss, previous-session permissions (old printer account cannot act after switching), clone-based rollback, and sign-out keeping records.
- `tests/store-session.test.ts` (6, real Pinia store via `tests/harness/`): sign-out clears session and transient state and keeps jobs and payments in memory and in the persisted blob; role switch replaces the session; a refused switch keeps the old session; the ordinary switcher cannot reach admin while the administrator entry can; a refused action restores the exact records; an unexpected failure shows only the generic message and logs the raw error once.

Mutation check: removing the admin gate makes two session tests fail (confirms the tests are not vacuous).

Limit: sign-in checks that the chosen account is a printer, not that it owns the selected job. Ownership is enforced where it matters, on every action and projection, and by the printer-assignment tests. This was a deliberate choice, recorded here.

### 3 Browser storage (unresolved)

Measured from the stored blob (`printy-prototype-state-v1`), identical for every role:

- The blob holds the **full seed dataset**: 28 phone numbers, 23 email addresses, 20 internal shop blocks, and the cost fields `productionCost` and `printyFee` in the quote and payment records (journey H.storage reads them). Size about 77–117 KB depending on session state.
- Excluding fields per role would stop the store from running the mock workflow, which reads every record. The mock architecture needs the full dataset in the browser.
- So the storage limitation is **not fixed**. The projections (§3a) decide what each role reads. They do not stop someone with browser developer tools from reading the stored records.

Tests: `tests/storage-privacy.test.ts` (6) pins the measured state (so a silent change is visible) and checks that the stored session is re-validated (unknown account dropped; a stored id resolves only to its own role).

### 3a Projections (verified)

`tests/privacy-projection.test.ts` (18) reads the real `buildScopedView` output for each role and checks forbidden values anywhere in it:

- **Buyer** (buyer-2): no `printerId` or `shopId` identity value on any job (the keys are kept as `null`); no `internal`, cost, margin, fee or commission key; no shop or printer list; no quote internal block.
- **Printer** (user-p3, job-09): buyer id and delivery address blank; no buyer records or buyer phone or email; sees only its own account; no quote internal block; no payments; inspector identity blank; no projection on a job it does not hold.
- **Manager** (user-m3): client contact only within scope; buyers only where on their own jobs; only its own manager and user record; no payer phone.
- **Buyer isolation**: buyer-2 sees only its own user and buyer record and no other buyer's phone or email.
- **Admin**: sees every buyer, manager and printer account.

Earlier leak found and fixed during this work: the test first failed on `printerId`/`shopId` keys. The value is `null` on buyer jobs, so the test now checks values, not key presence, and keeps the key check for `internal`, costs and margins where a key must never appear.

### 4 Raw errors (approve_artwork and initiate_payment)

- `app/services/mock/errors.ts`: `DomainError` for expected refusals; `userFacingFailure()` returns the domain message for expected refusals, and a generic message (with the raw detail kept for development) for unexpected failures.
- `app/stores/prototype.ts`: unexpected failures log the raw error once to the console and show "That action could not be completed. Nothing was changed. Try again, or contact your Printy manager."
- `approve_artwork`: the stage refusal now says when approval opens; the no-artwork refusal says to ask the buyer to upload.
- `initiate_payment`: refusals already name the next step (confirmed, not yet approved, awaiting approval).
- The `approve_artwork` "only the manager" message is a **defensive guard**: no non-manager role is on the action's allowlist, so it is unreachable through `simulateAction` today. Kept for the case where the allowlist changes. Stated, not hidden.

Tests: `tests/user-errors.test.ts` (9) check each refusal's exact text and reason, that refusals are domain errors, that no refusal text carries raw wording, and that an unexpected error is generic and flagged.

---

## 4. Test evidence (new, final run)

Evidence folder: `docs/audit/phase2.1-evidence/`.

| Check | Result | File |
|---|---|---|
| Typecheck (`yarn typecheck`) | exit 0, 0 errors | `typecheck-output.txt` |
| Build (`yarn build`) | exit 0, build complete | `build-output.txt` |
| Lifecycle | **48 PASS, 0 FAIL, 2 TODO** (TODO = known future-dated seed records) | `lifecycle-test-output.txt` |
| Access | 47 PASS, 0 FAIL | `access-test-output.txt` |
| Session (sign-in, routes, switching) | 31 PASS, 0 FAIL (`session.test.ts` 16, plus `revise-guard` 8 and `printer-assignment` 7) | `session-test-output.txt` |
| Store (real Pinia store) | 6 PASS, 0 FAIL | `store-test-output.txt` |
| Projections (privacy) | 18 PASS, 0 FAIL | `privacy-projection-output.txt` |
| Storage inspection | 6 PASS, 0 FAIL (pins the limitation) | `storage-privacy-output.txt` |
| User-facing errors | 9 PASS, 0 FAIL | `user-errors-output.txt` |
| Phase 1 browser | **28 PASS, 0 FAIL, 1 NOTE, 16 console issues** | `phase1-browser-stdout.txt` |
| Journeys A–H | **81 PASS, 1 FAIL, 5 NOTE, 96 console issues** (the FAIL is H.storage, below) | `journeys-stdout.txt` |
| Shared-browser role switching (16-step) | **16 PASS, 0 FAIL** | `session-16-step-stdout.txt` |
| Printer assignment and reassignment | Covered by `printer-assignment` (8) and 16-step steps 7–12 | as above |
| Job-page crawl (all accounts, visible jobs) | **51 rendered / 51, 0 page errors** (buyer 20, manager 20, printer 11 checks) | `crawl-stdout.txt`, `crawl-job-pages-results.json` |

Lifecycle, with PASS separated from TODO: 48 PASS; 2 TODO (`job-15 quality pass is not dated after the audit date`, `job-08 timeline has no event dated after the audit date`). Those 2 are seed-date gaps with no evidence for their true values. They are not passes.

### The required storage test fails

Journey H.storage: `buyerBrowserHasNoInternalEconomics — productionCost=true printyFee=true`. The check is not changed or weakened. The stored record set contains these fields for every role, because the mock needs them (§3). **This is why Phase 2 is not accepted.** The failure is recorded as-is.

Journey H also reports matrix notes (`shop name`, `printer name`, `internal economics` visible to manager and admin only; `buyer phone` visible to nobody). These are informational notes from the harness, not failures.

---

## 5. Harness and expectation changes (explained)

No assertion was weakened. Each change is listed with its reason.

1. **Regression adapter `lib-session.mjs`** (copied into the new folder; the original is unchanged): the earlier adapter signed admin in through the ordinary `setRole`, which now refuses admin by design. Admin now signs in through `signInAdministrator`. The journeys' assertions are unchanged.
2. **16-step `session-16-step.mjs`**: `signIn('admin')` clicked a chooser button that no longer exists. It now uses the administrator entry (acknowledgement, then "Administrator console"). Step 13 still asserts admin is not in the ordinary switcher.
3. **Crawl `crawl-job-pages.mjs`**: the relative import path was one level too shallow for the new folder. Path corrected to the repository root. Crawl logic unchanged.
4. **Lifecycle expectations** (3 updated, see §2 1.2): a repeat approval and a confirmed-payment revision now match their exact new reasons; one role-based expectation was made exact.

Phase 1 browser initially failed 24/4 in the new folder. The cause was the adapter's admin sign-in (item 1), not the app. After the adapter change it returned to 28/0, the earlier clean baseline.

---

## 6. Decisions not implemented

- **§1.1 alternative (allow revision while payment is pending)**: not implemented. The guard is kept, as decided.
- **Per-role browser storage filtering**: not implemented. It would break the mock workflow that reads the full dataset. Documented as a limitation (§3).
- **Attempt-history panel for payments**: not added. Out of Phase 1 scope (recorded as a NOTE in Phase 1).
- **Sign-in per job ownership for printers**: not enforced at sign-in (§2 limit). Enforced on actions and projections.
- **Admin password, real authentication**: not implemented. The administrator entry is a local, deliberate control only.

---

## 7. Files changed in this phase

New:
- `app/services/mock/session.ts`, `app/services/mock/errors.ts`, `app/pages/auth/administrator.vue`
- `tests/session.test.ts`, `tests/store-session.test.ts`, `tests/harness/store-loader.mjs`, `tests/harness/store-register.mjs`
- `tests/revise-guard.test.ts`, `tests/printer-assignment.test.ts`, `tests/privacy-projection.test.ts`, `tests/storage-privacy.test.ts`, `tests/user-errors.test.ts`
- `docs/audit/phase2.1-evidence/` (all outputs, snapshots, tracked diff)

Changed in this phase:
- `app/stores/prototype.ts`, `app/stores/auth.ts`, `app/middleware/role.global.ts`
- `app/pages/auth/demo.vue`, `app/pages/auth/sign-in.vue`, `app/components/shared/AppShell.vue`
- `app/services/mock/workflow.ts` (`DomainError`, `recordAssignment`, `revise_quote` split, `approve_artwork` messages)
- `app/types/domain.ts` (`Job.assignmentHistory`)
- `tests/lifecycle.test.ts` (4 rewritten rejections, 2 expectation updates, `accountFor` without fallback)
- `package.json` (`test:session`, `test:store`)

Note: `app/stores/jobs.ts`, `payments.ts`, `app/data/mock-data.json` and several components are modified on this branch from earlier Phase 2 work. They are not new in Phase 2.1 (see `docs/audit/phase2-evidence/current-tracked.diff`).

---

## 8. Remaining limitations (prototype, not authorisation defects)

1. **Browser storage holds the full dataset** (28 phones, 23 emails, internal shop blocks and cost fields). Required test H.storage fails. Not fixable in the mock without a backend.
2. **Projection is presentation, not confidentiality.** Anyone with developer tools can read `localStorage`.
3. **No real authentication.** The demo chooser, the administrator entry and the sign-in page accept a chosen demo account. No password or token.
4. **The lifecycle has two seed-date TODOs** (future-dated records with no evidence for their true dates).
5. **Harness dependence**: the regression scripts sign in through the store and the administrator entry, not through a real login.

---

## 9. Not production security

Everything here is client-side demonstration behaviour. Production must enforce authentication, job ownership, object permissions, field exposure and role authorisation on the server (Django REST Framework). See `docs/audit/phase-2-role-privacy.md` §10. None of the checks above is a security boundary.

---

## 10. Verdict

**PARTIALLY ACCEPTED.**

- Fixed and tested: §1.1, §1.2, §1.3, §1.4, §2 (session identity), §3a (projections), §4 (errors).
- Unresolved: §3 browser storage. Required test H.storage fails and is reported as failing.
- Phase 2 is not accepted while the storage test fails. Phase 2.1 closes the authorisation and projection gaps that the prototype can close.


---

## Addendum: demo fix (clean build)

**Symptom:** the demos did not work. Choosing Manager or Printer did nothing, and "Open workspace" never navigated.

**Cause:** not an app defect. The preview had been rebuilt while serving the old `.output`. The served HTML referenced a client chunk that no longer existed (`_nuxt/BlJwyuDS.js`, 404), so the app never hydrated.

**Fix:** clean rebuild and fresh preview. Verified in a browser: all four workspaces open, the account list follows the selected role, and there are no bundle 404s.

**Evidence correction:** the final evidence step re-copied `lib-session.mjs` from the original folder, which reverted the administrator adapter fix in `phase2.1-evidence`. It is re-applied in both folders. The Phase 1 browser run on the clean build returns 28/0.

**Evidence folder for this fix:** `docs/audit/phase2.1-demo-fix-evidence/` (Phase 1 28/0, 16-step 16/0, crawl 51/51, journeys re-run on the clean build). The earlier `phase2.1-evidence` results were produced on an earlier build; the main verdict is unchanged.
