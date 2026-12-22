# Final verdict

## Verdict: not accepted as it stands

The prototype runs the six-stage path end to end in a real browser, and its basic guards work for payment, QC, and delivery. It is not acceptable as built because:

1. **No quote calculator exists** (F-04). The product promises a spec-driven price and nothing computes it.
2. **Lifecycle guards are missing** for artwork approval (F-02), delivery completion without dispatch (F-01, service-level), and confirmed-payment regression (F-03, service-level).
3. **Buyer and printer privacy gaps**: buyer sees internal next-action text (F-06) and draft prices (F-07, pending confirmation); printer sees uploader name and delivery area (F-08, pending brief); internal economics are in shared client storage (F-14).
4. **Registration rejects valid Kenyan numbers** (F-05).

## What is working

- Full happy path A (browser).
- Failed payment blocks production and recovers (B).
- Printer decline and reassignment flow, delay, QC failure and rework, failed delivery and reschedule (D–G).
- Role views hide shop, printer, and internal economics in the UI (H).
- Build and typecheck pass.

## Conditions for acceptance

| Condition | Findings |
|---|---|
| Implement or formally descope the quote calculator. Do not ship the invented 62/20/4 split | F-04, F-13 |
| Enforce artwork approval only after a new version when corrections are outstanding | F-02 |
| Block receipt, reschedule, and failed handover unless a dispatch exists | F-01 |
| Block confirmed-payment regression | F-03 |
| Fix the sign-up phone regex to accept `+254 7…` and `07…` | F-05 |
| Remove `nextAction` from buyer copy; use buyer-safe status text | F-06 |
| Confirm draft-price and printer-privacy rules against the brief | F-07, F-08 |
| Enforce manager choice on reassignment | F-09 |
| Enforce production guards in the service, not only the UI | F-10 |
| Enforce a price floor and whole-KES rounding | F-11, F-12 |
| Keep internal economics out of client storage for non-manager roles | F-14 |
| Preserve uploaded file names | F-15 |
| Isolate and fix hydration mismatches | F-16 |

## Not verified

- Brief wording for A–H, role matrix, and draft-price rule.
- Service-only items S3, S4, S6b–d, S9, S13, S14 were not run in browser.
- Messages, notifications, settings, earnings, clients, admin payments and exceptions pages were not browser-tested.
- Full visual review of all 22 screenshots.

## Severity summary

No P0. Four P1: F-01 (completion without dispatch, service-level), F-02 (artwork approval while corrections are outstanding, browser-confirmed), F-03 (confirmed-payment regression, service-level), and F-04 (no quote calculator). Remaining items are P2 and P3 as listed in `findings.md`. Severities were not inflated: service-only P1 items are marked as service evidence.
