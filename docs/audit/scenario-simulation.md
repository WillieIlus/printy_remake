# Scenario simulation

Eight end-to-end simulations A–H were run in a real browser (Playwright-core, Chromium from `@sparticuz/chromium`) against the production build on port 3001. One browser context was used per run, so state persisted across roles, as in the prototype.

The brief's exact definitions of A–H are not stored in the repo. The scenarios below use the interpretation stated in the audit prompt.

Totals from the final run: **78 passed, 3 failed, 6 notes**. The 3 failures are listed below. Full results: `evidence/journey-results.json`.

## Results

| Sim | Scenario | Result | Notes |
|---|---|---|---|
| A | Successful end-to-end customer journey | **Pass** (all checks) | Request → quote → accept → artwork → approve → pay → confirm → assign → accept → production → QC → approve → dispatch → receipt. Stage consistent across buyer/manager/admin at each step. Buyer and manager both show "Delivered · order complete" |
| B | Failed payment, retry, production blocked | **Pass** | Failed payment shown to buyer with retry; no assignment control while failed; retry then confirm allows production |
| C | Artwork correction loop | **Partially pass, 2 fails** | Correction request shown to buyer as "Changes requested". **Fail:** manager sees "Approve artwork" while changes are outstanding (F-02). **Fail:** version history check, due to the script expecting the uploaded file name; the record shows `print-artwork-vN.pdf` (F-15). Approval then succeeded |
| D | Printer decline, manager reassigns, replacement accepts | **Pass** | Decline reason recorded; buyer sees no printer or shop names; reassignment reached replacement printer (user-p2). Partner choice is not user-selected (F-09) |
| E | Production delay and revised plan | **Pass** | Delay recorded; buyer sees "coordinating an updated production plan"; not marked complete |
| F | Quality failure, rework, reinspection | **Pass** | Delivery blocked; no dispatch while failed; rework and reinspection pass |
| G | Failed delivery, reschedule, receipt | **Pass** | Handover failure recorded; buyer sees reschedule copy; not complete until receipt |
| H | Role privacy on the same job | **Partial, 1 fail** | Buyer and printer views hide internal economics and buyer phone. **Fail:** internal economics are present in shared localStorage (F-14) |

## Failure detail

- C.manager.noApproveWhileChangesRequested: approve visible = true before v2 upload. Real finding (F-02).
- C.history.bothVersions: the script expected `banner-v1`/`banner-v2`. Real finding of a different kind: the file name is not preserved (F-15). Version history itself is recorded.
- H.storage.buyerBrowserHasNoInternalEconomics: `productionCost` and `printyFee` present in `printy-prototype-state-v1`, size 115 393 bytes. Real finding (F-14).

## Earlier runs

`evidence/journeys-early-run-timeout.txt` is from an earlier run that timed out at the tool limit and had a selector bug in stage detection. It is kept for transparency and is superseded by `journey-results.json`.

## Not run in browser

- Service-only cases S6b–S6d (completion without dispatch), S9 (confirmed payment regression), S3–S4 (production update guards), S13–S14 (price floor and fractional totals). These are reported from the service harness and need browser confirmation before a P0 classification (none is recorded).
- Sign-up with valid number was run on the probe (F-05), not as a full simulation.
