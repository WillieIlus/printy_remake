# Calculator audit

## Finding: no quote calculator exists

No calculator was found in the prototype. The search covered `app/` for `calculat`, `estimat`, `pricing`, `price`, `markup`, and `kes`. The only price handling is:

- Manager types a total into `#buyer-total` (`QuoteDetailPage.vue`), with `min="1"` and `step="100"` in the UI only.
- Revision re-sends a new total (`revise_quote`).
- The buyer sees the stored total.
- The homepage and product pages promise a spec-driven, customer-facing price. Nothing computes it. The public products page shows only "Request a quotation" links (browser probe: no calculator text).

No formula has been invented for this report. Because no calculator exists, nothing in the prototype can be checked against a formula.

## What the code does instead (not a calculator)

`selectShopForQuote` in `app/stores/prototype.ts` writes an internal split: production cost = 62% of total, manager markup = 20%, Printy fee = 4%, each rounded. These are fixed constants. They are not derived from specification, quantity, paper, or machine rates. The seed fixture uses about 63/19/4. The ratios do not sum to a complete price. This is recorded as F-13 (invented pricing) and should not be presented as a pricing model.

## Backend evidence (not prototype behaviour)

The backend at `13a629a6` contains a real sheet-based pricing engine (`services/pricing/engine.py`: paper selection by lowest total per sheet, imposition, good sheets, waste policy, VAT summary, finishing lines), a tiered platform-fee policy (`pricing/services/platform_fee_policy.py`), and whole-KES rounding (`common/money.py`). The prototype does not call or mirror any of this. This is a scope gap relative to the backend, not a backend limitation. Source: GitHub API read-only, commit `13a629a6f4d6aea3a7698c70923923206d3553f7`.

## Quote request inputs present (no calculation)

Product (dropdown), quantity (1–100000 integer), delivery location (3–160 characters), size (A5, A4, A3, 90×55 mm, custom), stock (150gsm silk, 350gsm art card, 100gsm uncoated, advise), notes (≤600). Colour ("Full colour, both sides") and finishing ("Trimmed") are hard-coded in the store and not editable.

## Verdict for this area

Calculator requirement: **not met** (F-04). Internal split: **invented, should be removed or replaced by a stated policy** (F-13). Money rounding: **not met** (F-12). Floor: **not met** (F-11).
