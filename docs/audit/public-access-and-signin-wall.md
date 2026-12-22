# Public access and the sign-in wall

Status: prototype audit with implementation. Branch `arena/e303c87b-printy-remake` (base `e0f8dad`). Nothing is committed.
Scope: buyer and manager access, the homepage, calculator, estimate, quote submission, claiming, and verification.
Constraints kept: no backend or endpoint changes, no real OTP, SMS, email or payment, mock architecture kept, six lifecycle stages and manager assignment rules unchanged, `printy_ui` and the live site untouched.

## 1. Summary

- The calculator was never on the homepage. The homepage had no calculator entry point, and every call to action led to `/auth/demo` or `/auth/sign-in`. Git history shows no deliberate removal (one commit, `e0f8dad`).
- Before this work, the real sign-in barrier sat at the first step of a quote: `/buyer/*` redirected anonymous visitors to sign-in, so `/buyer/quotes/new` was unreachable without a session.
- Now: `/quote` is a public calculator, a homepage section and nav link point to it, and products link to it with the product preselected. Anonymous users configure and see the indicative estimate with no account.
- Registration is a commitment point. The request is saved as a pending record, and the visitor verifies their email before anything is sent to a manager. Verification is simulated and labelled as such.
- Manager discovery and onboarding are still not public. Private manager operations stay behind the role guard. No manager access control was weakened.
- Open risk: the public estimate shows per-manager totals computed from `managerRateFactors`, and that data ships in the client bundle. See §9. This needs a product decision before production.

## 2. Method and evidence limits

- Code read: `app/middleware/role.global.ts`, `app/services/mock/session.ts`, `app/stores/auth.ts`, `app/stores/prototype.ts`, the `auth/*` pages, `index.vue`, `products.vue`, `QuoteRequestForm.vue`, `calculator.ts`, and the manager, buyer and admin route trees.
- New tests: `tests/claims.test.ts` (13 pass) and `tests/store-claims.test.ts` (6 pass). They cover the anonymous save, claim, reuse, expiry, supersession, duplicate email and rejected identity.
- Existing suites still pass: lifecycle 48, access 47, session 31, calculator 18, manager-estimate 12, store-session 6.
- `yarn typecheck` returned 0 and `yarn build` returned 0 for the app. Both ran before the new test files were added. The dev server rendered `/`, `/quote`, `/products`, `/auth/verify` and `/buyer/quotes/new` with HTTP 200 and the expected markup. Anonymous `/buyer/quotes/new` still redirects on the client.
- Limit: the journeys in §11 were simulated in code and in the store tests. I did not walk them in a real browser, so the visual results are not confirmed.

## 3. Why the calculator left the homepage

Evidence:
- `app/pages/index.vue` contained no calculator entry point. Its CTAs went to `/auth/demo` ("Start a print request", "Explore the demo", "Open a team demo") and "See how it works" anchored to the page.
- `git log` shows one commit (`e0f8dad`) for this checkout. History cannot show when or why the entry point was removed, so the cause is not recoverable from git.
- The calculator logic exists (`app/services/mock/calculator.ts`, `QuoteRequestForm.vue`), and the calculator tests pass, so the removal was a navigation choice, not a missing feature.
- Two earlier audit docs disagree on whether a calculator exists. Code shows it does, so those docs are out of date on that point.

Decision: **B (lightweight entry point), with a prominent section.**
- The homepage now has a calculator section ("See an indicative price before you register") with one button to `/quote`, and the hero "Start a print request" now goes to `/quote` instead of the demo.
- A nav link "Calculator" sits in `PublicShell.vue`.
- Products link "Request a quotation" to `/quote?product=<id>`.
- The homepage stays focused. The calculator is one click away, not the page's only purpose.

## 4. Anonymous buyer journey (before and after)

| Step | Before | After | Real barrier |
|---|---|---|---|
| Homepage | Public | Public, with calculator section | None |
| Products | Public, "Request a quotation" to demo | Public, links to `/quote?product=` | None |
| Calculator | Did not exist publicly (only inside the signed-in form) | `/quote`, public | None |
| Estimate | Shown only in the signed-in form | Shown anonymously as indicative only | None |
| Manager selection | Signed-in form | Anonymous form. Manager chosen before submit | None to view |
| Submission | Required a session and `/buyer/quotes/new` | Saves a pending request. No session needed | Verification before send |
| Manager response | Only after a submitted request | Unchanged. Only verified requests reach a manager | Verified email |
| Negotiation | Signed-in buyer | Unchanged | Signed-in buyer |
| Saving | Signed-in buyer | Pending request saved in the browser | Verification |
| Tracking | `/buyer/quotes`, signed-in | Unchanged | Verified, signed-in buyer |

Sign-in is simulated. `sign-in.vue` checks only that the email contains "@" and that the password is non-empty. It does not authenticate and must not be presented as real sign-in. The demo role switcher is a prototype feature, so the access model is a simulation and not real security.

## 5. Registration wall and configuration preservation

- Anonymous use: configuration and estimate need no account.
- Commitment point: submission. The identity block (name, email, optional phone) is shown in `QuoteRequestForm.vue` only in `publicMode` for anonymous visitors.
- Configuration is preserved. `startPublicQuoteRequest` saves the full input (product, quantity, manager, delivery location, notes, specifications) in a `PendingQuoteRequest` record before verification. The verify page calls `claimVerifiedRequest`, which submits that same input through the existing `submitQuoteRequest`.
- A signed-in buyer keeps the direct path with no change.
- If the claim fails, the store restores its snapshot, so the link is not burned and the pending request is not lost.

## 6. Email-only verification (simulated)

- Verification is by email link only. No OTP, SMS, WhatsApp, or phone-first claiming.
- A phone number is contact detail, not proof of identity. It is never used to claim a quote. The optional Kenyan mobile number is validated for format only.
- The panel after submission says "Prototype simulation" and offers an "open link" button that routes to `/auth/verify?token=`. No email is sent.
- `app/services/mock/claims.ts` holds the rules: identity validation, single-use tokens with a 30-minute TTL, reissue that revokes earlier links, and the redeem outcomes `unknown`, `used`, `superseded`, `expired`.
- `app/pages/auth/verify.vue` shows the outcome, labelled as a simulation. It offers "Send a new link" for expired or superseded links.

## 7. Production requirements (not implemented, required before launch)

- Send the verification link by a real email service. Never show the token in the UI.
- Store only a hash of each token on the server. Compare in constant time.
- Enforce single use and the 30-minute expiry on the server. Mark the token used atomically with the claim.
- Revoke all earlier links when a new link is issued.
- Rate-limit requests and link resends per email and per IP. Return the same response for known and unknown emails to avoid account enumeration.
- Verified ownership is required before any quote view. A request ID or an unverified email is not access.
- Email change must re-verify the new address.
- Keep the pending request out of manager views until it is claimed.
- Log verification events for support, without storing the token.

## 8. Duplicate email and claiming rules

- Lookup is case-insensitive and trimmed (`findBuyerAccountByEmail`).
- A verified claim for an email that already has a buyer account signs in that buyer and does not create a second account (tested).
- A manager or admin with the same email is not matched. Only buyer accounts are claimable here (tested).
- A used link is refused, and the job is not duplicated (tested).
- A link superseded by a newer one is refused (tested).
- An expired link is refused, changes nothing, and can be replaced with a new link (tested).
- Simulated limit: a new buyer account created by claim gets a placeholder id. A production build needs server-issued identifiers.

## 9. Open risks and decisions

1. **Manager totals on the public estimate.** `estimateForManagers` shows a total per manager, derived from `managerRateFactors` in `mock-data.json`. That file ships to the browser, so anyone can read the rate factors. Buyers already saw these totals in the signed-in form, but anonymous visitors now see them too. Decision needed: show a single indicative range publicly and keep per-manager totals for verified buyers, or accept the current exposure for the prototype. Recommended: the first option before any real launch. I did not change it in this turn because it changes pricing behaviour.
2. **Whole dataset in the client.** The prototype stores the full dataset in local storage, including plaintext simulated tokens. This is a prototype property. Production must use a server (§7).
3. **Manager discovery and onboarding.** There is no public manager sign-up page, and none was added. Managers get in only through the demo entry (§10). Manager onboarding needs its own public page and a separate verification flow, which is out of scope here.
4. **Demo role switching.** Anyone can switch role in the prototype. Access results in §10 apply to the role guard and projection, not to a real authentication system.
5. **Earlier items still open.** The `round-check.mjs` radius audit (computed `radius: 0` on `.btn`) is unresolved, and the calculator Paper & Press items remain open. Font files are still needed from the user.

## 10. Access matrix

Key: Y = allowed, N = refused, S = simulated only, Sign-in = redirected to sign-in.

| Area | Anonymous buyer | Registered (verified) buyer | Anonymous manager | Registered manager |
|---|---|---|---|---|
| Homepage `/` | Y | Y | Y | Y |
| Products `/products` | Y | Y | Y | Y |
| Calculator `/quote` | Y (estimate, indicative) | Y | Y | Y |
| Estimate | Y (indicative only, no payment) | Y | Y | Y |
| Manager discovery | Y, names and totals as in §9.1 | Y | Y | Y |
| Quote submission | Pending save only, verification before send (S) | Y | N | N |
| Private quote view | N, Sign-in | Own quotes only | N, Sign-in | Assigned only |
| Job management | N, Sign-in | Own jobs only | N, Sign-in | Assigned jobs only |
| Internal pricing (cost, margin, platform fee) | N | N | N | Own pricing, role-scoped |
| Client management | N | N | N, Sign-in | Own clients only |

Notes:
- The manager row is enforced by the role middleware (`routeDecision`) and the scoped projection (`buildScopedView`). The access and session suites cover both.
- Verified buyer entries are simulated (§6).

## 11. Journeys A to G

| Journey | Path | Result |
|---|---|---|
| A | Anonymous visitor: homepage → calculator → estimate | Pass in code. No sign-in needed. |
| B | Anonymous visitor: product → calculator (preselected) → manager → submit → verify → claim → job created | Pass in store test (pending save, claim, one job). Browser walk not done. |
| C | Returning buyer, same email in different case → claim | Pass. Existing account reused, no duplicate. |
| D | Expired link → "Send a new link" → claim | Pass. Expired refused with no change, then the new link claims. |
| E | Reused link | Pass. Refused as used, no second job. |
| F | Earlier link after resend | Pass. Refused as superseded. |
| G | Anonymous manager opens `/manager/*`, then demo manager signs in | Pass in code. Redirected to sign-in, then the manager workspace. No public manager onboarding exists (§9.3). |

## 12. Files changed and how to verify

Added:
- `app/services/mock/claims.ts`: pure verification and claim rules.
- `app/pages/quote.vue`: public calculator route.
- `app/pages/auth/verify.vue`: simulated verification landing page.
- `tests/claims.test.ts`, `tests/store-claims.test.ts`, and two `package.json` scripts (`test:claims`, `test:store-claims`).
- `docs/audit/public-access-and-signin-wall.md`: this document.

Changed:
- `app/types/domain.ts`: optional `pendingQuoteRequests` and `verificationTokens` on `Dataset`, with two new types.
- `app/stores/prototype.ts`: `startPublicQuoteRequest`, `resendVerificationLink`, `claimVerifiedRequest`.
- `app/components/quotes/QuoteRequestForm.vue`: `publicMode` and `initialProductId` props, identity block, pending verification panel.
- `app/pages/index.vue`: calculator section and hero CTA to `/quote`.
- `app/pages/products.vue`: "Request a quotation" to `/quote?product=`.
- `app/components/shared/PublicShell.vue`: "Calculator" nav link.
- `app/pages/auth/sign-in.vue`: one line explaining the calculator needs no account.

Verify:
- `yarn test:claims`, `yarn test:store-claims`, and the six existing suites.
- `yarn typecheck`, `yarn build`.
- In a browser: open `/`, `/quote`, `/products`, then `/auth/verify?token=bad`.
