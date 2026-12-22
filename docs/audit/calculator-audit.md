# Printy quote calculator — deep audit (Phases A–F)

Status: **audit complete. Pricing decision taken (§12): demo rates from backend defaults. Remediation: see `calculator-remediation.md`.**
Branch: `arena/e303c87b-printy-remake` (HEAD `4039fee`, base `e0f8dad`).
Date: 2026-12-19.
Predecessor: `docs/audit/calculator-audit-prior-2026-12-19.md` (kept unchanged; its "no calculator exists" finding is **confirmed** by this audit).

## 0. Premise check (read first)

The mission assumes a calculator that "currently works". **The prototype has no price calculator.** Evidence:

- The buyer request form (`app/components/quotes/QuoteRequestForm.vue`) collects product, quantity, location, size, stock, notes and manager. It displays no price and no estimate.
- `submitQuoteRequest` (`app/stores/prototype.ts`, ~line 96–107) creates the quote with `total: 0` and `status: 'request_received'`.
- The only prices in the prototype are manager-typed totals (`#buyer-total`, `QuoteDetailPage.vue`), a revision re-send, and the fixed internal split in `selectShopForQuote` (62% production / 20% markup / 4% Printy fee).
- `app/data/mock-data.json` products (10 items) contain no price, rate, paper cost, machine cost or unit-price field.
- The public `app/pages/products.vue` offers "Request a quotation" links only.

Because the premise is false, this audit documents the real journey and the gap. It does not invent a calculator to match the premise.

## 1. Architecture (factual implementation map)

| Layer | Location | What it does for quoting |
|---|---|---|
| Entry page | `app/pages/buyer/quotes/new.vue` | Wraps the form in `AppShell`. |
| Form | `app/components/quotes/QuoteRequestForm.vue` | Product `<select>` (`product-1`…`product-10`), quantity (default 500; 1–100,000 integer), location (3–160 chars, free text), size (`A5`, `A4`, `A3`, `90 × 55 mm`, `Custom (confirm with manager)`), preferred stock (`150gsm silk`, `350gsm art card`, `100gsm uncoated`, `Not sure`), notes (≤600), manager select. Defaults: `size='A5'`, `stock='150gsm silk'`, `location='Westlands, Nairobi'`. |
| Hard-coded spec | same file, `submit()` | Sends `colour: 'Full colour, both sides'` and `finishing: 'Trimmed'` for every product. Not editable. |
| Store wrapper | `app/stores/quotes.ts` → `createRequest` | Delegates to `prototype.ts`. |
| Mock store | `app/stores/prototype.ts` → `submitQuoteRequest` | Pushes `quoteRequests` row and a `quotes` row (`total: 0`, `currency: 'KES'`, 7-day `validUntil`), creates a job. |
| Manager assignment | `selectShopForQuote` (`prototype.ts` ~line 90) | Writes `internal: { shopId, productionCost, managerMarkup, printyFee }` using fixed 62/20/4 ratios. No specification, quantity or rate is used. |
| Quote display | `app/components/quotes/QuoteDetailPage.vue`, `app/components/jobs/JobDetailPage.vue` | Shows `quote.total`; accept is offered only when `quote.total > 0` (`JobDetailPage.vue` line 33). Manager edits the total. |
| Types | `app/types/domain.ts` | `Quote` has `total`, `estimateLabel`, `lineItems`, `internal`. No estimate model. |
| Seed data | `app/data/mock-data.json` | 10 products with `description`, `unit`, `specifications`; no pricing data. |
| Persistence | Pinia + `persist()` to browser storage | Quote rows, including `internal`, are persisted in the buyer's browser (documented in Phase 2.1 storage findings). |

Journey as built: product card / products list → `/buyer/quotes/new` → submit → `/buyer/jobs/{id}` (quote with total 0, status request_received) → manager types total → buyer accepts or requests revision.

## 2. Backend evidence (permitted read-only source)

Source: local copy of `printy_api` at commit `13a629a6` (`/tmp/printy_api`, read-only; used for business-rule evidence only). Not inspected: `printy_ui`, `printy.ke`, other local projects.

Key facts, with file and function:

1. **Buyer calculator contract** — `client_calculator/serializers.py` (`ClientCalculatorInputSerializer`): `product_type` (business_card, flyer, booklet, label_sticker, letterhead, large_format), `quantity` (1–1,000,000), `size_id` presets or `width_mm`/`height_mm` (paired), `pages` (≥4, ≤1000, **divisible by 4 for booklets**), `paper_id` / `paper_key` / `paper_gsm`, `material_id`/`material_key` (large format), `color_mode`, `sides`, `finishings`, `artwork_service` (print_ready, file_fix, full_design), `delivery_method` (pickup, nairobi_cbd, nairobi_metro, upcountry), `turnaround_tier` (standard, express, same_day), `location_slug`.
2. **Buyer response** — `client_calculator/services.py` (`build_client_quote_response`): returns `price_status` (`rate_card_exact` or `estimate`), `options` sorted by grand total (one per shop match), `unit_price`, buyer-safe `line_items` (VAT line removed), `warnings`, `assumptions`, `needs_confirmation` (artwork service, delivery). Save-draft and claim endpoints are declared in `handoff`.
3. **Sheet pricing** — `services/pricing/engine.py` (`calculate_sheet_pricing`): paper cost = paper rate × billable sheets; print cost = print rate × billable sheets; finishing from `compute_finishing_total`; subtotal = paper + print + finishing; VAT via `_resolve_vat_summary` (exclusive or inclusive); unit price = grand total ÷ quantity; whole-KES rounding (`common/money.py`, ROUND_HALF_UP).
4. **Billable sheets** — `pricing/services/production_cost_calculator.py` (`calculate_billable_sheets`): raw sheets = ceil(quantity ÷ yield per sheet); plus `fixed_waste_sheets` (default **2**) plus ceil(raw × `variable_waste_rate`, default **10%**); minimum billable sheets **3**; capped at raw + ceil(raw × `maximum_spoilage_rate`, default **50%**). Source: `WastePolicy` in `pricing/models.py`.
5. **Default rate templates** — `services/pricing/mvp_rate_card.py`:
   - `DEFAULT_MASTER_SETTINGS`: single-side print **15.00**, double-side print not set (derived), heavy-paper surcharge **10.00** at ≥250gsm, gloss first-side 5.00, matt first-side 15.00, lamination second-side ×2.
   - `DEFAULT_PAPER_DEFINITIONS` (11 SRA3 rows, e.g. 350gsm matte art card: paper base 30.00, single 55.00, double 70.00; 100gsm matt: 5.00 base, single 20.00, double 35.00).
   - `DEFAULT_FINISHING_DEFINITIONS` (13 rows, e.g. perfect bind KES 50 per piece with minimum 200; UV lamination KES 10 per sheet with minimum 200; cutting KES 50 per job).
   - **Every paper and finishing row ships with `"active": false`.** These are templates a shop must activate; they are not live Printy prices.
   - Arithmetic check (run in this audit): every default paper row equals paper base + 15 (single) or + 30 (double), plus 10 where gsm ≥ 250. All 10 checked rows pass.
6. **Speed tiers** — `pricing/migrations/0006_seed_speed_defaults.py` seeded standard 1.00, faster 1.50, fastest 2.00. **Migration `0011_speed_tier_approved_multipliers.py` overrides them to 1.000 / 1.750 / 2.625.** The later migration is authoritative. Tier applies to production only; shops opt into each tier (`ShopSpeedTierOptIn`).
7. **Time-window surcharges** — `pricing/migrations/0006_seed_speed_defaults.py` WINDOWS: evening ×1.5, overnight ×2.0, Sunday ×2.0, public holiday ×2.0. (Not exposed by the buyer contract.)
8. **VAT** — `shops/models.py`: `is_vat_enabled` default **False**; `vat_rate` default **16.00**; mode inclusive or exclusive. VAT is opt-in per shop.
9. **Delivery** — zone keys exist in `client_calculator/serializers.py` (`pickup`, `nairobi_cbd`, `nairobi_metro`, `upcountry`). **No delivery fee amounts were found** in the read code. Delivery cannot be priced from backend evidence.
10. **Platform fee and internal economics** — `pricing/services/platform_fee_policy.py` (`calculate_quote_financials`, `calculate_financial_split`): production cost, manager markup, Printy fee, shop payout, manager payout, with a minimum markup multiple and tiered thresholds. These are internal and must never reach the buyer.
11. **Shop-specific data** — `inventory/management/commands/seed_shop_pricing.py` seeds one demo shop with SRA3 300gsm gloss (buying 15, selling 24), single 45 and double 75 for colour. These values differ from the `mvp_rate_card.py` defaults (single 15 base plus paper). **Rates are per shop and not global**, so the buyer price depends on which shop is matched.
12. **Buyer access** — `docs/QUOTE_ACCESS_RULES.md` and `client_calculator/tests.py`: buyer receives no shop identity or cost fields.

Not read: `services/pricing/calculator_preview.py` (the engine that feeds the buyer view), `services/pricing/imposition.py` (`build_imposition_breakdown`), `services/pricing/finishings.py`, `services/pricing/rate_card_resolver.py` in full, and `engine.py` after line 600. The imposition and finishing behaviour in §5 is therefore **not fully verified**.

## 3. Comparison: backend evidence vs prototype

| Area | Backend evidence | Prototype | Finding |
|---|---|---|---|
| Price calculation | `engine.py` `calculate_sheet_pricing`; `client_calculator/services.py` | None | **Missing.** No buyer price anywhere. |
| Product catalogue | Six calculator product types with aliases (`PRODUCT_ALIASES`) | 10 products, no pricing or type keys | Prototype catalogue is broader than the calculator can price (products such as calendars, presentation folders, banners have no template). |
| Size | `SIZE_PRESETS`: 90×55, 85×40, 55×55, A6, A5, A4, A3, DL, A3→A4, 50/75/100 square, large-format 1×2 m, 2×1 m, 3×1 m, 0.8×2 m; or custom width and height | Dropdown: A5, A4, A3, 90×55, custom. Same list for every product | Size list is not product-specific; posters (A2/A1) and brochures (A4 tri-fold) cannot be expressed; banners have no size options. |
| Paper | Paper by id/key; keys (`bond80`, `matt100`, `gloss130`, `silk170`, `board250`…); default paper list with gsm, type, category | Three free-text choices (150gsm silk, 350gsm art card, 100gsm uncoated) plus "Not sure" | Names do not map to backend keys; `150gsm silk` has no direct default. Preference only; not priced. |
| Sheets and imposition | Yield per sheet, billable sheets (`calculate_billable_sheets`), spoilage cap | None | Missing. |
| Wastage | Fixed 2, variable 10%, minimum 3, cap 50% | None | Missing. Not visible to buyer by design; should inform price only. |
| Printing method and colour | `color_mode` (COLOR/MONO), `sides` (SIMPLEX/DUPLEX); single and double rates; duplex surcharge | Colour is hard-coded to "Full colour, both sides" | **Wrong spec for many products.** Single-sided or mono work cannot be requested. |
| Sides | Simplex or duplex, separate rates | Hard-coded both sides | As above. |
| Quantity breaks | `QuantityPricingTier` (min/max sheets, multiplier, floor); API flag `include_quantity_breaks` | Quantity only; no breaks | Missing. |
| Finishing | Finishing options with per-sheet, per-piece, per-book, per-job modes; minimums | Hard-coded "Trimmed" | No finishing choice; no pricing. |
| Turnaround | Speed tiers 1.0 / 1.75 / 2.625 (migration 0011); shop opt-in | Absent | Missing. Buyer cannot choose speed. |
| VAT | Opt-in per shop; default 16%; inclusive or exclusive; buyer line hidden | None | Missing. Must be shown as a stated assumption once a price exists. |
| Platform fee | Internal split (`platform_fee_policy.py`) | Fixed 62/20/4 split in `selectShopForQuote` | **Invented ratios** (F-13), stored in buyer-readable quote data. Must not be presented as pricing. |
| Rounding | Whole KES, ROUND_HALF_UP once | No money calculation | Missing. |
| Delivery | Four zones; no fee amounts found | Free-text location | Zones absent; delivery cannot be priced from evidence. |
| Artwork service | `print_ready`, `file_fix`, `full_design`; flagged as needing confirmation | None | Missing. Not a buyer choice. |
| Estimate vs confirmed | `price_status`: `rate_card_exact` or `estimate`; `needs_confirmation` | None | No estimate concept in the prototype; quote status has no estimate state. |
| Buyer-safe output | VAT line removed; no shop or cost fields | Quote rows include `internal` (productionCost, printyFee) in persisted buyer storage | **Privacy risk.** Adding any estimate must not reuse this shape (Phase 2.1 H.storage finding). |
| Validation | Serializer: sizes, booklet pages, paired custom dimensions, quantity 1–1,000,000 | Quantity 1–100,000; location length; notes length | Partly aligned; the prototype allows booklets without page count and combinations the backend rejects. |

## 4. Product and UX findings (Phase C: ordinary Kenyan business customer)

Discovery: The products page is a list of names and descriptions with "Request a quotation" links. There is no price guidance, no "from KES" anchor, no explanation of what drives cost. A customer cannot judge whether a job is affordable before sending a request.

Configuration:
- **Product and specification are decoupled.** Changing product does not reset `size` or `stock` (refs are independent of `productId`). The customer can keep `A5` on business cards, which the backend would reject.
- **Two specifications are forced.** Colour ("both sides") and finishing ("Trimmed") are sent for every product, including letterheads, which are normally single-sided and unfinished.
- **Missing required inputs.** Booklets need a page count; banners need a material and eyelet choice; stickers need a die-cut shape; brochures need a fold. None are collected.
- **Default values bias the result.** Quantity 500, A5 and "150gsm silk" are defaults for all products.
- **No turnaround or delivery choice** is offered, although the backend supports both.

Price presentation and confidence: none. The customer receives no indicative figure and no statement of what the figure would include. After submit, the job shows a quote with a total of 0 until the manager sets one.

Conversion risk: a customer with a simple question ("how much for 1,000 business cards?") must submit a request and wait. There is no preview to support the decision.

Trust cues: the form correctly states that the manager confirms specification, price and timing. This is good copy and should be preserved, but there is nothing earlier in the journey that justifies the wait.

## 5. Simulations (Phase D)

Method: the prototype has no calculation, so "expected" is the outcome required by the backend contract (§2) for the same inputs. Each scenario was traced through the code. **No browser run was performed in this phase**; mobile and desktop rendering are not evidenced here.

| # | Product | Inputs the form accepts | Expected (backend contract) | Actual prototype | Difference | Class |
|---|---|---|---|---|---|---|
| S1 | Business cards | 1,000; A5; 150gsm silk; both sides; trimmed | Size must be a business-card preset (90×55 standard, etc.); A5 rejected or mapped | Accepted; stored with `size: A5`, total 0 | Invalid size accepted | Invalid configuration |
| S2 | Business cards | Switch product from flyers after choosing A4 | Irrelevant options cleared or re-validated | A4 and stock persist across product change | Stale option | Stale state |
| S3 | Flyers A5, 2,000 | Full colour both sides, finishing "Trimmed" | Colour and sides chosen by customer; finishing optional | Forced colour/sides and finishing | Customer cannot choose mono or simplex | Irrelevant/forced option |
| S4 | Posters A2 | Size options lack A2/A1 | A2/A1 presets are not in the backend list either; needs custom dimensions | Only "Custom (confirm with manager)" | Customer cannot express the product's own size | Missing capability |
| S5 | Booklet 32pp A5, 500 | No page field | `pages` required, divisible by 4 | Accepted with no page count | Required input missing | Incomplete configuration accepted |
| S6 | Banner, 1 unit 3×1 m | Paper stock only | Material (frontlit, mesh, vinyl, canvas) and width/height | Paper stock; no material; no dimensions | Wrong option set | Missing capability |
| S7 | Stickers 500 | Paper stock and "Trimmed" | Label sticker type; die-cut shape | Paper stock | Wrong option set | Missing capability |
| S8 | Letterheads 1,000 | Full colour both sides | Usually single-side, mono or colour chosen by customer | Both sides forced | Wrong spec sent to manager | Wrong specification |
| S9 | Quantity 0 | Invalid | Rejected | Rejected with message | None | Validation OK |
| S10 | Quantity 100,001 | Invalid in prototype; backend allows 1,000,000 | Backend limit higher | Rejected | Prototype is stricter than backend | Limit mismatch (Low) |
| S11 | Any product, valid brief | Submit | Estimate may be shown as indicative; quote remains manager-confirmed | Quote created with total 0, status request_received | No indicative figure; no estimate concept | Missing capability |
| S12 | Any, after manager total | Manager types 25,000 | Buyer sees confirmed quote; accept available | Accept available when total > 0 | None (quote path works) | Verified |
| S13 | Any, revision | Manager revises | New version kept on record | Revision history kept (Phase 2.1 tests) | None | Verified |
| S14 | Turnaround | Customer wants same-day | Speed tier with multiplier, shop opt-in | Not offered | Missing capability | Missing capability |
| S15 | Delivery | Customer selects CBD | Zone with fee if defined | Free-text location; no fee | Cannot be priced | Missing data (decision needed) |

Not simulated, because no rates exist: numeric totals, per-unit reconciliation, rounding, VAT and fee duplication. These will be simulated once a rate source is decided (§12). Without an agreed price model, any numeric simulation would invent prices.

Reference values (not Printy prices): the default paper templates imply a 350gsm single-side sheet rate of 55 per sheet and a double-side sheet rate of 70 (paper base plus print base plus surcharge). These are templates in `mvp_rate_card.py` with `active: false`; they must not be used as buyer prices without a decision.

## 6. Discrepancies

1. The earlier finding (`calculator-audit-prior-2026-12-19.md`) is **confirmed**: no calculator exists.
2. `mvp_rate_card.py` defaults and `seed_shop_pricing.py` demo prices disagree (single 15 base versus colour 45). Rates are shop-specific; there is no single authoritative buyer price.
3. Speed-tier multipliers changed between migrations 0006 (1.5 / 2.0) and 0011 (1.75 / 2.625). Migration 0011 is the later and should be treated as authoritative. Confirm with the owner.
4. `selectShopForQuote` fixed split (62/20/4) is not derived from any specification and is stored in buyer-readable quote data.
5. Prototype size, paper and finishing options do not match the backend's product, size or material keys.
6. The form sends the same specification for every product, so product-specific requirements are lost on handoff.
7. Prototype quantity limit (100,000) is stricter than the backend (1,000,000).
8. Form defaults (A5, 150gsm silk, 500) are not product defaults.

## 7. Quote-transition findings (Phase E)

Trace: Calculator (none) → request form → `submitQuoteRequest` (quote total 0, `request_received`, job created) → `selectShopForQuote` (internal split written) → manager types total → `quote_sent` → buyer accept or revision.

- **Estimate versus confirmed quote:** the prototype has no estimate. The only money state is `total`, which the buyer can read as a confirmed quote once the manager sets it. If an estimate is added, it must be a separate object with its own status and label, never written into `quote.total`.
- **No payment from estimate:** no payment is triggered from the request form. This must remain true.
- **Internal exposure:** `quote.internal` holds production cost, markup and Printy fee and is persisted in buyer browser storage (Phase 2.1). Any calculator output must be built from an allow-list (as in `client_calculator/services.py`), not by passing the quote or engine output through.
- **Manager carry-forward:** the manager's `managerId` is carried into the request. Specification fields are carried as free text. No structured spec reaches the manager, so the manager must re-key it.
- **Acceptance gate:** accept requires `total > 0`, so a manager who leaves total unset cannot be accepted. This is a reasonable guard.

## 8. Missing capabilities

- Any buyer-facing price or range (no estimate).
- Product-specific configuration (size, paper or material, colour mode, sides, pages, finishing, fold, eyelets, die-cut).
- Validation that matches product rules (booklet pages, size per product).
- Turnaround choice.
- Delivery zone and fee source.
- VAT statement.
- Quantity breaks.
- Clear "what is included" summary and assumptions list.
- Saved draft that preserves the calculator inputs (the backend has `drafts`; the prototype has "Save for later" link only).
- Mobile and desktop browser evidence for the form.

## 9. Visual findings

Not evaluated in browser during this phase. Code observations only:

- The form uses the shared design classes (`app-surface`, `field`, `btn-primary`); the right column is a "What happens next" panel on a navy (`bg-ink`) box. Whether the rendered palette matches the brief is unverified until a browser check is run.
- The info note uses a hard-coded warm colour (`#fbf7ee`, `#806b49`) outside the shared palette. Minor.
- The form is one long column with no visible summary of the request, so a customer cannot see what they are sending before submitting.
- Browser checks at mobile and desktop widths are required before any visual verdict.

## 10. Prioritised recommendations

Each recommendation gives the business or customer problem it solves. None is implemented yet.

**Critical**
1. **Decide the pricing source before any buyer price is shown** (§12). Problem: a customer cannot tell whether a request is affordable, and the prototype's invented split must not be mistaken for pricing.
2. **Make the request specification product-specific** (product resets size, stock, colour, sides and finishing to that product's options). Problem: wrong or impossible specifications reach the manager; customers request options that do not exist for their product.

**High**
3. **Collect required product inputs** (booklet pages divisible by four; banner material and dimensions; sticker shape; brochure fold). Problem: incomplete briefs force manager back-and-forth.
4. **Replace forced colour and finishing with customer choices** (colour mode, simplex or duplex, finishing optional). Problem: single-sided or mono jobs cannot be requested accurately.
5. **Add an indicative estimate as a separate object**, labelled "estimate, not a quote", built from an allow-list, with stated assumptions (VAT status, rate source, speed tier, delivery excluded). Problem: customers need a price to decide before waiting; the label prevents an estimate being read as a confirmed quote.
6. **Do not expose the `internal` quote block to buyer storage** (linked to Phase 2.1 H.storage). Problem: shop costs and Printy fee visible to the customer.

**Medium**
7. Turnaround choice (standard, faster, fastest) with multipliers only once the shop opt-in source is decided. Problem: urgent customers cannot ask for speed.
8. Delivery zone selector without fee until a fee source exists. Problem: delivery cost is unknown at request time.
9. Clear pre-submit summary of the brief and what the manager will confirm. Problem: customers submit without checking.
10. Clear product-switch behaviour (clear dependent options, keep the customer's quantity and location). Problem: stale choices reach the manager.
11. Persist calculator state on refresh and navigation (no persistence test exists for the form).
12. Align quantity limit with the backend (up to 1,000,000) or document the prototype limit. Problem: large orders blocked.

**Low**
13. Replace free-text paper names with the backend's paper keys once a source is chosen. Problem: naming inconsistency.
14. Move the form's warm info colours onto the shared palette. Problem: visual consistency.
15. Browser evidence at mobile and desktop widths for the calculator states (empty, valid, invalid, submitted, failed). Problem: no evidence of responsive behaviour yet.

## 11. Unverified or out of scope

- `services/pricing/calculator_preview.py`, `imposition.py`, `finishings.py`, and `engine.py` after line 600 were not read. Imposition and finishing numbers are not verified.
- No numeric buyer price was computed or simulated, because the rate source is undecided.
- The `printy_ui` repository, `printy.ke`, competitor designs and external templates were not inspected, per scope.
- No browser run in this phase.

## 12. Decision (taken by the user)

User chose **option A, demo rate card from backend defaults**, labelled as indicative. Original options retained below for the record.

The mission's Phase G asks for pricing "where evidence supports it" and forbids inventing prices. The backend supports a sheet-based formula, but the rates are per shop, and the defaults are inactive templates. Options:

- **A. Demo rate card in mock data**, copied from the backend's default templates (`mvp_rate_card.py`), labelled "indicative demo rates, not shop-confirmed", with VAT, speed and delivery excluded and stated. Needs explicit approval, because these values are real backend defaults rather than invented numbers but are not Printy's live rates.
- **B. Request-only**: no buyer price. Implement the product-specific configuration and validation (recommendations 1–4, 6–12) and keep price with the manager.
- **C. Manager-set rates in mock data** as a simulated shop rate card, with buyer estimates derived from it.

Until this is decided, implementation will be limited to the non-pricing items in §10 if the user asks for them. Phases G and H will then be run for the chosen scope, with the baseline in `docs/audit/calculator-evidence/`.

## 13. Baseline test evidence (before any change)

Recorded in `docs/audit/calculator-evidence/`:
- `baseline-typecheck.txt`: exit 0.
- `baseline-test:lifecycle.txt`: 48 pass, 0 fail, 2 TODO.
- `baseline-test:access.txt`: 47 pass, 0 fail.
- `baseline-test:session.txt`: 31 pass, 0 fail.
- `baseline-test:store.txt`: 6 pass, 0 fail.

No product files were changed in this phase.

## 14. Verdict for this phase

At audit time the calculator requirement was **not met**. See `calculator-remediation.md` for the post-implementation verdict.
