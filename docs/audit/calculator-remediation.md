# Calculator remediation report

Branch: `arena/e303c87b-printy-remake`. Base `e0f8dad`, working HEAD `4039fee` plus uncommitted changes (not committed, per instructions).
Date: 2026-12-19. Audit: `docs/audit/calculator-audit.md`. Prior finding: `docs/audit/calculator-audit-prior-2026-12-19.md`.

## 1. Verdict

**PARTIALLY ACCEPTED.**

The prototype now has an indicative price estimate for the two products the backend templates can price (business cards, flyers), with the calculation method traced to the backend. It is kept separate from the quote and labelled as not a quote. Most other items from the audit remain open. In particular, products other than business cards and flyers still have no estimate, and the form still does not collect the product-specific inputs that booklets, banners and stickers need.

## 2. Scope and premise

- The mission assumed a working calculator. It did not exist (audit §0). Nothing was invented to match the premise.
- The user chose option A: demo rates copied from backend default templates, labelled indicative and not shop-confirmed.
- Out of scope and untouched: Phase 2 findings, role privacy, dashboards, navigation, messaging, payments, `printy_ui`, `printy.ke`, external sources. The backend was not modified.

## 3. What changed

| File | Change |
|---|---|
| `app/data/mock-data.json` | Added top-level `calculatorRates` (demo status, basis note, SRA3 sheet 320×450 mm, 3 mm bleed, waste policy, 4 colour paper rows, priced sizes for business cards and flyers). Key appended; no other content altered. |
| `app/services/mock/calculator.ts` (new) | Pure functions: `copiesPerSheet` (imposition), `billableSheets` (waste), `estimateIndicative` (estimate or refusal with reason and next step), `formatKes`, `ESTIMATE_EXCLUDED`. No Vue, no store, no I/O. |
| `app/components/quotes/QuoteRequestForm.vue` | Rewritten. Product change resets size to that product's options. Size and paper lists depend on product. Forced "Both sides" and "Trimmed" removed. Customer chooses one or both sides. Colour shown as "Full colour" with a note about mono. Live estimate panel with role=status. Handoff sends size, paper, colour, sides, finishing "not specified", and the estimate as a text note. |
| `tests/calculator.test.ts` (new) | 18 focused tests. |
| `package.json` | Added `test:calculator` script only. |
| `docs/audit/calculator-audit.md` | Audit, with §12 decision recorded. |
| `docs/audit/calculator-audit-prior-2026-12-19.md` (new) | Copy of the prior finding, preserved. |
| `docs/audit/calculator-evidence/` | Baseline and after-change test output, typecheck, build, browser results JSON, screenshots. |

`quote.total` is still written as 0 on submit (`submitQuoteRequest`, unchanged). The estimate never writes to the quote total.

## 4. Calculation method and backend basis

Per-sheet rate = demo selling rate for the paper and side (single-side or double-side row of `mvp_rate_card.py` defaults). Billable sheets:

- Copies per sheet: best of normal and rotated layout on SRA3 320×450, floor on each axis, 3 mm bleed (`imposition.py`, `compute_copies_per_sheet`).
- Good sheets = ceil(quantity ÷ copies). Waste = fixed 2 + ceil(good × 10%). Minimum 3. Spoilage cap = good + ceil(good × 50%) (`production_cost_calculator.py`, `calculate_billable_sheets`, `WastePolicy` defaults).
- Total = billable sheets × per-sheet rate, whole KES. Unit price = total ÷ quantity, computed in integer arithmetic.

Cross-check: the backend's own pure Python imposition module, run in this session, gave the same copies and billable sheets as the TypeScript (business cards 21/55, A5 4/277, A4 2/552, single-card cap 2).

Excluded from every estimate and listed to the buyer: VAT, faster turnaround, delivery, finishing, artwork work. Not used: shop identity, production cost, markup, platform fee, payout. These appear nowhere in the estimate output (tested).

## 5. Scenario results

Browser-verified at 1366 px (desktop) and 390 px (mobile):

| Scenario | Inputs | Expected | Actual | Result |
|---|---|---|---|---|
| Default business cards | 500, 350gsm, one side | KES 1,595 (29 × 55) | KES 1,595, KES 3.19 each | PASS |
| Business cards | 1000, one side | KES 3,025 (55 × 55) | KES 3,025, KES 3.03 each | PASS |
| Switch to flyers | product change | size resets to A5 | size = a5 | PASS |
| Flyers A5 | 1000, one side | KES 15,235 (277 × 55) | same | PASS |
| Flyers A4 | 1000, both sides | KES 38,640 (552 × 70) | same | PASS |
| Unpriced product (brochures) | — | no stale estimate, manager quotes | "No estimate yet", manager note, no KES figure | PASS |
| Invalid quantity | 0 | refusal with reason | "Enter a whole number from 1 to 100,000 to see an estimate." | PASS |
| Failed submit | quantity 0 | stays on form, review message | form message plus field error, no navigation | PASS |
| Successful submit | business cards, 1000, both sides | request created, job page | job page; spec shows KES 3,850 indicative note; no internal fields | PASS |
| Mobile 390 px | form and estimate | no horizontal overflow | overflow 0 px, estimate visible | PASS |

Browser totals: 15 pass, 0 fail, 2 notes, 0 console errors or warnings. Results: `calculator-evidence/browser-results.json`.

Notes recorded: (1) quote total is stored as 0 on submit; this is expected and unchanged. (2) The sides choice persists across product switches. This is intentional, because sides is a customer choice, not a product property.

## 6. Tests: before and after

| Suite | Before | After |
|---|---|---|
| typecheck | 0 errors | 0 errors |
| test:lifecycle | 48 pass, 0 fail, 2 TODO | 48 / 0 / 2 TODO (unchanged) |
| test:access | 47 / 0 | 47 / 0 |
| test:session | 31 / 0 | 31 / 0 |
| test:store | 6 / 0 | 6 / 0 |
| test:calculator (new) | — | 18 / 0 |
| build | — | exit 0 |

No existing test was modified or weakened. The 2 lifecycle TODOs are pre-existing seed gaps from Phase 2.1.

## 7. Privacy and quote transition

- The estimate contains only product, size, paper, sides, quantity, total, unit price, lines and assumptions. Tested: no `shop`, `margin`, `markup`, `printyfee`, `productioncost`, `payout` or `internal` in the output.
- The estimate is not written to `quote.total` and does not trigger payment.
- The job page shows the estimate only as a text note in the specification, labelled "indicative only (not a quote)".
- **Pre-existing, not fixed here:** the quote object still holds the `internal` economics block in buyer browser storage (Phase 2.1 finding H.storage). This is outside calculator scope and is reported separately.

## 8. Responsive and accessibility

- Desktop: two-column layout with the estimate sticky on large screens.
- Mobile 390 px: single column, no overflow. The estimate appears below the form.
- Sides control: radio group with `sr-only` inputs and labels. Estimate region uses `role="status"` and `aria-live="polite"`.
- Field errors use the existing `FieldHint` pattern. Form-level message uses `role="alert"`.
- Not tested with a screen reader.

## 9. Recommendations status (from audit §10)

| # | Recommendation | Status |
|---|---|---|
| 1 | Decide pricing source | Done (option A) |
| 2 | Product-specific specification | Partly done: size and paper follow product; products without rates still use the generic size list |
| 3 | Collect required product inputs (booklet pages, banner material, sticker shape, brochure fold) | **Not done** |
| 4 | Customer choice of colour and sides | Partly done: sides chosen; colour fixed to "Full colour" with a note; mono not priced |
| 5 | Separate indicative estimate | Done |
| 6 | Keep internal economics out of buyer storage | **Not done** (pre-existing, Phase 2.1) |
| 7 | Turnaround choice | **Not done** (no buyer-facing speed data in demo rates) |
| 8 | Delivery zone | **Not done** (no fee source) |
| 9 | Pre-submit summary | Partly done: estimate panel shows the lines and exclusions |
| 10 | Product-switch behaviour | Done for size; paper unchanged by product switch (paper list is the same for all products) |
| 11 | Persist calculator state on refresh | **Not done** |
| 12 | Align quantity limit with backend | **Not done** (prototype limit 100,000 kept) |
| 13–15 | Paper keys, palette cleanup, visual evidence | Partly done: browser evidence at two widths; warm info-note colours unchanged |

## 10. Known gaps and limitations

- Only business cards and flyers have estimates. Booklets, banners, stickers, letterheads, posters, brochures and other products are "manager quotes this" (no fake numbers).
- Paper list is four colour papers from the backend default templates. "150gsm silk" and "100gsm uncoated" from the old form were removed because no backend default matches them.
- Demo rates are not Printy's live rates and are not shop-confirmed. The panel says "indicative", and the rate basis is recorded in `mock-data.json` and this report.
- Mono and spot colour are not priced.
- Form state is not persisted across refresh (pre-existing, recommendation 11).
- The backend's `calculator_preview.py`, `finishings.py`, and `engine.py` after line 600 were not read. Finishing and VAT are therefore excluded, not modelled.

## 11. Unrelated items observed (reported, not fixed)

- Phase 2.1 H.storage: buyer browser storage contains quote `internal` economics.
- Quote total is 0 after submit until the manager sets it. Pre-existing behaviour, not a calculator defect.

## 12. Verdict rationale

PARTIALLY ACCEPTED because:

- Accepted: a traceable, separately labelled indicative estimate for two products. Arithmetic cross-checked against backend code. Failed and successful submissions tested. Privacy checks pass for the estimate. Existing suites unchanged and green.
- Not accepted: most products are not priced, product-specific inputs are missing for booklets, banners and stickers, form state is not persisted, and the pre-existing buyer-storage economics exposure remains.

Preview left running for review: `printy-prototype-calculator-buil-d80282ce` on port 3001 (built from current changes).

## Addendum: price range and manager choice (2026-12-19)

Requested change: show a range from the managers' median, let the buyer choose from three managers with one recommended (bigger, different colour), and a refresh that works once before becoming "Let Printy choose for you".

What was built:
- **Range:** lower-half median to upper-half median of all five managers' indicative totals, with the overall median shown as "typical". No band width is invented.
- **Per-manager totals:** each manager's total = base estimate × that manager's factor, computed in integer percent and rounded once to whole KES.
- **Three cards:** the visible three are shown with their own price. The recommended card is the visible manager closest to the pool median. It is navy, larger, and labelled "Most recommended".
- **Refresh:** one press rotates to the next three managers. The button then becomes "Let Printy choose for you", which selects the recommended manager. It does not submit the request.
- **Handoff:** the chosen manager's id is sent as `managerId`. The job page shows that manager (browser-verified).

Important disclosure: **the per-manager factors (1.00, 0.96, 1.08, 1.02, 1.12) are invented demo values.** The prototype has no manager rate cards, and the backend has no per-manager demo prices. They exist only to exercise the range and recommendation. They are marked `DEMO ONLY` in `mock-data.json` (`managerRateFactors`, `managerRateNote`). Real variation must come from manager-set rate cards.

Also a judgement call: "most recommended" uses price closeness to the median, because the data has no ratings. Change this rule if you have a better one.

Verification (this addendum):
- `test:manager-estimate` 12 pass, 0 fail (median, range, paging, recommendation ties, one-refresh rule, rounding).
- `test:calculator` 18 pass; typecheck 0 errors; build exit 0; lifecycle 48/0/2 TODO, access 47, session 31, store 6, all unchanged.
- Browser (desktop 1366 and mobile 390, fresh preview build): 26 pass, 0 fail, 0 console issues. Covers range 3,025–3,267 (typical 3,086), refresh rotation, button change, Let Printy choose, buyer pick, failed submit, successful submit with the chosen manager on the job page, unpriced product, and mobile overflow. Results: `calculator-evidence/browser-results-managers.json`; screenshots `managers-*.png`.

Verdict for this addendum: **PARTIALLY ACCEPTED** for the same reason as above. The UI and logic meet the request, but the manager spread is demo data, not real manager pricing.

## Addendum: no dropdowns in the calculator form (2026-12-21)

Change: the product, size and paper dropdowns are now button groups. Product is a grid of ten cards, and size and paper are wrapping chips. All use the same radio-button pattern as the sides control, so keyboard and screen-reader semantics are preserved. The manager picker was already cards. The form now contains no `<select>` elements.

Behaviour is unchanged: switching product resets size, the estimate and handoff use the same bindings, and the request still carries size, paper, sides and manager.

Also fixed: the range figure overflowed the estimate card at desktop width. It now wraps.

Verification:
- Typecheck 0 errors. Build exit 0. `test:calculator` 18 pass; `test:manager-estimate` 12 pass.
- Browser (fresh build, desktop and mobile): 17 pass, 0 fail, 0 console issues. Results: `calculator-evidence/browser-results-buttons.json`. Screenshots: `buttons-desktop-01.png`, `buttons-mobile-01.png`.
- Check B8 (flyers A5 estimate) matched on page text, not only the panel. It passes, but it is a looser check than the others.

Browser harness note: the earlier harness in `/tmp` was cleared by the sandbox. It was rebuilt from `playwright-core` and `@sparticuz/chromium`, with the Chromium libraries unpacked to `/tmp/al2023`. The harness lives outside the repo and is not committed.
