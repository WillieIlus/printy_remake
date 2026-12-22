# Scope drift

The brief is not stored in the repo. Items below are judged against the paraphrased requirements in the audit prompt and `docs/product-decisions.md`. "Confirm against brief" means the classification depends on wording not available here.

| Item | Where | Assessment |
|---|---|---|
| Manager earnings page ("Quote economics", "Manager finance · local demonstration") | `app/pages/manager/earnings.vue`, `EarningsPage.vue` | Possible drift. Shows internal economics as earnings. Labelled "Not a payable or earned amount" and "Not a payout". Confirm against brief. |
| Admin "Simulate" controls (quality approval/failure, timeout, verified payment callback) | `JobDetailPage.vue` | Intentional demo controls, clearly labelled. Keep, but they bypass manager ownership (F-20). |
| Live following across tabs (`storage` events, BroadcastChannel) | `persistence.client.ts`, job follow | Extra capability not in the six-stage brief. Low risk. Confirm against brief. |
| Scenario loader and demo reset | Store `loadScenario`, `resetDemo` | Demonstration tooling. Appropriate for a prototype. |
| Demo account selector on the demo page; no real sign-in | `auth/demo.vue`, `auth/sign-in.vue` | Intentional for a prototype. Sign-in accepts any credentials (F-19). |
| Messages and job conversation | `sendMessage`, job conversation panel | Extra; buyer-manager only, printers cannot message buyers. Reasonable. |
| Notifications and notification preferences | Pages and `notifications` data | Extra. Not a requirement in the audit prompt. |
| Contact, About, Products marketing pages | `pages/about.vue`, `contact.vue`, `products.vue`, `index.vue` | Marketing copy promises spec-driven, customer-facing pricing that is not implemented (F-04). This is the main drift. |
| Cancellation request and review flow | `review_cancellation`, `cancel_request` | Extra lifecycle branch beyond the six stages. Confirm against brief. |
| Exception monitoring for admin | `admin/exceptions.vue` | Extra. Useful operational tool. |

Conclusion: the prototype adds several capabilities beyond the six-stage core. The one that matters for acceptance is the marketing promise of a spec-driven price, which is not built.
