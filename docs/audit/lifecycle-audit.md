# Lifecycle audit

## Model

Six canonical stages, from `app/utils/lifecycle.ts`: Quote, Artwork, Payment, Production, Quality Check, Delivery. Detailed states sit beneath them (`detailState`). The backend maps about 100 internal statuses to five stages (`jobs/stage_mapping.py`). The prototype uses six; this is a product-brief choice, not a backend contradiction.

## Stage path verified in browser

| Stage | Entry | Exit | Browser run |
|---|---|---|---|
| 1 Quote | Request submitted | Quote accepted | A, B, C, D |
| 2 Artwork | Quote accepted | Artwork approved | A, B, C, D |
| 3 Payment | Artwork approved | Payment confirmed | A, B, D (failed/retry in B) |
| 4 Production | Payment confirmed and partner assigned | Production complete | A, D, E, F |
| 5 Quality Check | Production complete | QC approved | A, F |
| 6 Delivery | QC approved | Receipt confirmed | A, G |

Stage positions were read from the job page as buyer, manager, and admin and were consistent in every check (`stage.*` results).

## Guard results

| Guard | Expected | Result | Source |
|---|---|---|---|
| No assignment while payment failed | Blocked | Blocked | B (browser) |
| No dispatch while QC failed | Blocked | Blocked | F (browser) |
| Quote cannot be revised after acceptance | Blocked | Blocked | S15 |
| Failed handover needs prior dispatch | Blocked | Blocked | S6a |
| Production update needs confirmed payment | Blocked | Blocked | S11 |
| Reschedule needs a failed delivery | Blocked | **Allowed** | S6c |
| Receipt needs dispatch | Blocked | **Allowed**, job completes with no delivery record | S6d, F-01 |
| Artwork approval needs a new version after corrections | Blocked | **Allowed** | S7, B-C browser, F-02 |
| Confirmed payment is final | Blocked | **Allowed**, returns to pending | S9, F-03 |
| Printer production update needs accepted assignment | Blocked | **Allowed** | S3, F-10 |
| Printer production update on declined assignment | Blocked | **Allowed** | S4, F-10 |
| QC approval is manager-owned | Blocked for admin | **Allowed** for admin (demo control) | S10, F-20 |

## Loop checks

- Artwork correction loop: request corrections → buyer uploads v2 → manager approves. Browser C ran this. The manager can approve before v2 (F-02). Version history shows v1 "Changes requested" and v2 under review (screenshot C-02).
- Production delay: report delay → buyer sees softened message → manager confirms revised plan → production continues (E).
- QC rework: record quality issue → rework → corrective run → QC approval (F).
- Failed delivery: record handover failure → reschedule → dispatch again (manager) → receipt (G).

## Fixture job states

Contradictory or unreachable states are listed in `data-integrity.md`. Examples: job-15 Quality Check passed with no dispatch path, job-19 cancelled in Quote with no printer.
