# Business rules

Each rule is checked against the prototype and, where relevant, against backend behaviour at commit `13a629a6` (read-only, not verified against the prototype). "Backend" statements are backend evidence only and do not show prototype behaviour.

| # | Rule | Prototype | Backend reference | Result |
|---|---|---|---|---|
| BR1 | Quote cannot move to artwork or payment until accepted | Browser A–G: quote accepted before artwork | `quotes/models.py` lifecycle sent → accepted | Met |
| BR2 | Declined quote keeps the job at Quote | Decline exists on the quote detail page | `quotes/models.py` declined state | Met (not run in browser) |
| BR3 | Expired quote cannot be accepted | Not implemented. `validUntil` is stored but not enforced | `expire_quotes` command; `is_expired` | **Not met** |
| BR4 | Artwork must be approved before payment | Browser A–G: payment only after approval | — | Met |
| BR5 | Artwork cannot be approved while corrections are outstanding | Not enforced | — | **Not met** (F-02) |
| BR6 | Payment must be confirmed before production | Browser B: assignment hidden until confirmed | `payments/states.py`: only provider-confirmed `paid` maps to PAID | Met (simulated) |
| BR7 | Confirmed payment must not regress | Not enforced | `payments/states.py` | **Not met** (F-03) |
| BR8 | Failed payment blocks production and allows retry | Browser B | Payment states include `failed` and `timed_out` | Met |
| BR9 | Production cannot start on an unaccepted or declined assignment | UI hides; service accepts | — | Partially met (F-10) |
| BR10 | Printer decline returns the job to manager reassignment | Browser D | — | Met |
| BR11 | Manager chooses the replacement partner | Not enforced. Hard-coded printer-2 and shop-2 | — | **Not met** (F-09) |
| BR12 | Quality failure blocks dispatch | Browser F | — | Met |
| BR13 | Dispatch precedes receipt; receipt completes the order | Browser A, G. Service: receipt accepted without dispatch | — | Partially met (F-01) |
| BR14 | Money is whole KES, rounded once | Not enforced. Fractional totals stored | `common/money.py` ROUND_HALF_UP, `require_whole_kes` | **Not met** (F-12) |
| BR15 | Quote total has a sensible floor | Not enforced. 1 KES accepted | — | **Not met** (F-11) |
| BR16 | Price is computed from specification | Not implemented | `services/pricing/engine.py` (sheet-based pricing) | **Not met** (F-04) |
| BR17 | Internal split (production, markup, fee) follows a defined policy | Hard-coded 62/20/4 ratios on partner selection; not a policy | `pricing/services/platform_fee_policy.py` (tiers, caps, ceiling rounding) | **Not met** — invented ratio (F-13) |
| BR18 | Buyer sees only customer-facing price | Draft total visible to buyer (F-07); internal split hidden in view but stored in shared state (F-14) | — | Partially met |

Summary: 6 rules met, 4 partially met, 8 not met. The most important unmet rules are BR3, BR5, BR7, and BR14–BR17. The prototype does not implement a pricing policy; BR17 is an invented ratio and should be replaced by a stated policy or removed.
