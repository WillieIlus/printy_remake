# Data integrity

## Static checks (mock data, `app/data/mock-data.json`, 3874 lines)

| Check | Result |
|---|---|
| Counts | 20 users (8 buyers, 5 managers, 6 printers, 1 admin), 5 print shops, 10 products, 20 quote requests, 20 quotes, 20 jobs, 16 artwork, 14 payments, 22 production events, 3 QC checks, 3 deliveries, 20 messages, 20 notifications, 15 scenario presets |
| Duplicate IDs | None |
| Dangling references | None. Every job has a quote and valid buyer and manager IDs |
| Buyer-facing term scan (shop, printer, markup, margin, internal) | No hits in buyer fixture text. (Runtime UI leaks are in `role-privacy.md`) |

## Contradictory job states (fixture)

| Job | State | Problem |
|---|---|---|
| job-14 | Quality Check, failed | Failed payment after production |
| job-08 | Payment, confirmed | Shows "Ready for payment" |
| job-04 | Artwork approved | Shows "under review" |
| job-15 | Quality Check, passed | No path to dispatch; service completes it without a delivery record (F-01) |
| job-05 | changes_requested in Payment, exception flag | Status and stage disagree |
| job-07 | failed in Payment, exception flag | Failed payment handled in Payment stage |
| job-19 | Cancelled in Quote | No printer; acceptable if cancellation is final, but no cancellation record checked |
| job-20 | Production, rework | Rework state not visible in buyer copy |
| job-18 | prod-18-2 | Demo run and finishing completed before inspection. Check against stage model |

## Dates

Today is 2026-12-19. Future-dated records: qc-14 (2026-12-31), qc-15 (2027-01-01), del-16 (2027-01-02, dispatched), del-17 (2027-01-03, delivery_failed). Past: del-18 completed (2026-12-10), qc-success-18 (2026-12-09). Records dated ahead of today are inconsistent with "completed" or "dispatched" states.

## Runtime integrity

| Check | Result |
|---|---|
| Simulated artwork file name | Not preserved (F-15) |
| New quote request record | Created with `request-new-<ts>`, `job-new-<ts>`, `quote-new-<ts>`. Total 0, status `request_received`. Specification hard-coded (A5, 150gsm silk, full colour, trimmed) |
| Fractional totals | Stored unrounded, e.g. 12345.67 (F-12) |
| Cost split arithmetic | Sum of 62/20/4 = 86% of total. Split is not a complete price (F-13) |
| Notifications user IDs | `printer-N` vs users `user-pN` mapping not verified (F-23) |
| Payment vocabulary | `pending`/`confirmed` vs API six states (F-28) |
| Scenario presets | 15 in data; README count differs; two presets reference job-06 (F-29) |
| Persistence | localStorage key `printy-prototype-state-v1`; BroadcastChannel sync. Reset available. Browser runs wrote new records into this storage (expected) |
| Hard-coded reassign target | printer-2 and shop-2 (F-09) |
