# API integration map

Every backend endpoint this app calls, verified against
`printy_api/api/urls.py` and the view modules. Base URL: `NUXT_API_BASE`
(server) / `NUXT_PUBLIC_API_BASE` or `/api` (browser). Auth: cookie JWT;
`X-CSRFToken` on writes; `X-Printy-Active-Role` = `client|partner|production|super_admin`.

## Auth (`/auth/…`)

| Endpoint | Used by | Notes |
| --- | --- | --- |
| `POST /auth/login/` | sign-in | sets JWT cookies |
| `POST /auth/logout/` | settings, header menu | clears cookies |
| `GET /auth/me/` | session bootstrap (`auth.fetchSession`) | current user + roles |
| `PATCH /auth/me/` | settings profile form | profile fields |
| `POST /auth/register/` `POST /auth/register/{client,partner,production}/` | per-role sign-up | |
| `POST /auth/password-reset/`, `POST /auth/password-reset/confirm/` | forgot / reset | |
| `POST /auth/password-change/` | settings | current + next |

## Job Ticket (read)

| Endpoint | Used by | Notes |
| --- | --- | --- |
| `GET /tickets/<JT-or-QR-reference>/` | every ticket page | role-projected wrapper: `ticket` (stages/owner/next_action/progress), `quote` (quote card), `card`, `thread`, `timeline`, `job_id`, `quote_request_id`; handover code popped server-side |

## Job Ticket (write)

| Endpoint | Used by | Notes |
| --- | --- | --- |
| `POST /managed-jobs/` | list pages | actor-scoped ManagedJob rows with embedded `ticket` |
| `GET /managed-jobs/tracked/` | tracked lists | same shape |
| `POST /managed-jobs/<id>/actions/next/` | ticket action panels | body `{ code, note, …params }`; codes accepted by the resolver: `accept_job`, `start_printing`, `advance_production`, `pass_qc`, `mark_dispatched`, `review_artwork`, `approve_artwork`, `dispatch_job`, `reassign_job`, `coordinate_delivery`, `confirm_delivery` (+ `handover_code`), `reassign_job`. `accept_quote`/`prepare_quote`/`upload_artwork` are intentionally **not** sent here |
| `POST /managed-jobs/<id>/messages/` | ticket conversation | `{ body }` |
| `POST /managed-jobs/<id>/payments/mpesa/stk-push/` | buyer payment panel | `{ phone_number }`; STK prompt ≠ payment |
| `POST /managed-jobs/<id>/payments/mpesa/query/` | buyer "check status" | |
| `GET /managed-jobs/<id>/files/` | artwork version history | JobFile rows (artwork / customer_upload / broker_revision / print_ready) |
| `POST /managed-jobs/<id>/files/artwork/` | buyer/manager upload | multipart `file` |
| `POST /managed-jobs/<id>/files/proofs/` | printer proofs | multipart |
| `POST /job-files/<id>/approve/` · `/reject/` · `/request-revision/` · `/mark-print-ready/` | manager artwork review | |
| `GET /managed-jobs/<id>/artwork/workflow/` | artwork surfaces | claim/review state |
| `POST /managed-jobs/<id>/artwork-confirmation/respond/` | buyer artwork approval | `{ approved, note }` |
| `POST /job-assignments/<id>/advance/` | reserved printer path | `{ code, … }` |

## Quotes and pricing

| Endpoint | Used by | Notes |
| --- | --- | --- |
| `GET /workflow/quote-requests/` · `GET /workflow/quote-requests/<id>/` | manager work queue, pricing | `QuoteRequestReadSerializer` shape |
| `POST /intake/submit/` | buyer quote request | `{ title, selected_manager_public_id, manager_selection_mode, calculator_inputs_snapshot, request_details_snapshot }` → `{ intake_id, intake_reference, manager_name, already_submitted? }` |
| `GET /intake/recommended-managers/` | quote request manager picker | requires auth; the public calculator uses `POST /public/recommended-managers/` instead |
| `POST /partner/production-matches/` | manager calculator sourcing | body = canonical calculator inputs **+ `calculator_context: "manager_dashboard"`, `intent: "source_production"`** (required route guards, `workflow_views.py:187`) → `{ results: PartnerProductionMatchResult[], pricing_snapshot }` |

## Manager pricing (the live printy.ke flow, per assigned request)

| Endpoint | Used by | Notes |
| --- | --- | --- |
| `GET /dashboard/partner/quotes/<id>/` | `/manager/pricing/[id]` | `{ quote }` — assigned request detail incl. `client_request.quantity`, `managed_job`, status |
| `POST /dashboard/partner/quotes/<id>/shop-options/` | shop picker | `{}` → `results[]` with `shop_id, shop_name, shop_slug, can_produce, eligible, price_available, production_cost, printer_quoted_price, is_recommended, turnaround_label, preview_snapshot` |
| `POST /dashboard/manager/quote-requests/<id>/preview-pricing/` | live split | `{ shop_id, markup_pct, specs }` → `breakdown` with `production_cost, printer_total, printy_fee, broker_payout, client_total, markup_amount, line_items[]` — the one authoritative response (no separate split call needed) |
| `POST /dashboard/partner/quotes/<id>/prepare/` | freeze | `{ shop, pricing_snapshot: { currency, selected_shops: [{ id, slug, preview }] }, markup_pct, note }` |
| `POST /dashboard/partner/quotes/<id>/send-to-client/` | send | `{}` or `{ speed_tier }` — the buyer's total lands on the Job Ticket |

`GET /workflow/quote-requests/<id>/` is shop-side only (`can_manage_quotes`), so
managers never call it; the pricing page resolves the request id from the ticket
reference (`GET /tickets/<ref>/` → `quote_request_id`).
| `POST /manager-quotes/` | manager send-quote | `{ shop, markup_pct, client_name, client_phone?, client_email?, send_now, pricing_snapshot? }` → record + `token`/`link`/`share_message` on first send |
| `GET /manager-quotes/<id>/` | share page | record payload (`client_price`, `printer_price`, `markup_amount`, `printy_fee`, `status`, `next_step`) |
| `POST /manager-quotes/<id>/revise/` | reserved revision path | |
| `POST /quotes/<id>/accept/` | buyer accepts sent quote | quote workflow, not a card action |
| `GET /share/<token>/` · `GET /q/<token>/` · `POST /q/<token>/accept/` | public quote pages | token, not credential |

## Money

| Endpoint | Used by | Notes |
| --- | --- | --- |
| `GET /manager-money/summary/?range=30d` | manager earnings | `{ totals: { job_count, earnings_released, earnings_held_in_escrow, fees_paid }, by_source }` |
| `GET /payouts/mine/` | printer earnings | `{ results, summary: { released_total, awaiting_total, payout_count }, account_notice }` |

## Notifications

| Endpoint | Used by | Notes |
| --- | --- | --- |
| `GET /me/notifications/?filter=all|unread|action_needed` | notifications page | server-rendered `title`/`body`/`action_url`/`is_read` |
| `GET /me/notifications/unread-count/` | nav badge | `{ count }` |
| `PATCH /me/notifications/<id>/mark-read/` | row click | |
| `PATCH /me/notifications/mark-all-read/` | mark all | |

## Messages

| Endpoint | Used by | Notes |
| --- | --- | --- |
| `GET /client/messages/` (+ `/unread-count/`, `POST <id>/read/`, `POST mark-all-read/`) | buyer inbox | `QuoteInboxMessageSerializer` rows |
| `GET /shop/messages/` (+ same sub-actions) | printer inbox | same shape |
| (thread itself) | manager/admin | federated in `GET /tickets/<ref>/` `thread` — ticket pages deep-link |

## Shops / dashboards

| Endpoint | Used by | Notes |
| --- | --- | --- |
| `GET /dashboard/shop-home/` | printer "My shop" | shop identity + counters |
| `GET /shops/<slug>/setup-status/` | printer "My shop" | rate-card setup status |
| `POST /managed-jobs/<ref>/assign-manager/` | reserved buyer manager-choice path | `{ manager_public_id }` |
| `POST /client/responses/<id>/reply/` | reserved buyer reject path | |

## Public

| Endpoint | Used by | Notes |
| --- | --- | --- |
| `GET /track/<code>/` | `/track` | public tracking of a ticket |
| `POST /calculator/public-preview/` | `/calculator` | spec = `CalculatorConfigPreviewSerializer` (`workflow_serializers.py:335`): `product_type` (business_card/flyer/label_sticker/letterhead/booklet/large_format), `quantity`, `finished_size` (90x55mm/A5/A4…), `requested_paper_category` (PaperCategory slug), `requested_gsm`, `color_mode` COLOR\|BW, `print_sides` SIMPLEX\|DUPLEX, `lamination` none\|gloss-lamination\|matt-lamination, `corner_rounding`, `speed_tier` standard\|faster\|fastest → `{can_calculate, estimate_min, estimate_max, display_price_text, source_label, confidence_label, speed_options[{key,label,total,turnaround_hours}], pricing_breakdown, missing_fields, warnings, message}` |
| `POST /public/recommended-managers/` | `/calculator` manager cards | AllowAny, same spec payload → `{tiers:{standard\|faster\|fastest:{key,label,not_offered,turnaround_hours,managers:[…]}}, meta}`; manager payload: `public_id, display_name, photo_url, verified, online, availability{label}, ready_label, price{total,per_piece,currency}, completed_jobs, recommended` (`manager_recommendation.py`, first per tier `recommended:true`) |
| `POST /calculator/artwork-upload/` | `/calculator` artwork | AllowAny multipart `{session_key, file}` (≤50 MB) → `{artwork_token, filename, size, expires_at, preview_url}`; token goes into intake submit |
| `POST /contact/` | contact form | |

## Admin

| Endpoint | Used by | Notes |
| --- | --- | --- |
| `GET /dashboard/admin/` | ops desk counts | `{ counts: { users, shops, quote_requests, quotes, managed_jobs, payments, … } }` |
| `GET /admin/users/` | users table | `search, role, is_active, verification_status, page, page_size` |
| `GET /admin/users/<id>/` | user detail | rich payload incl. `audit_history`, `capabilities`, `shops` |
| `GET /admin/verifications/managers/?status=pending` · `POST /admin/verifications/managers/<user_id>/decision/` | manager queue | `{ decision: approve|reject, reason }` |
| `GET /admin/verifications/printers/?status=pending` · `POST /admin/verifications/printers/<shop_id>/decision/` | printer queue | same contract (shop id, not user id) |
| `GET /admin/payments/` | payments list | `search`, `status`, `method` filters |
| `POST /admin/payments/<id>/resolve-review/` | review resolution | `{ resolution: confirm_paid|mark_failed, reason, receipt_number?, amount?, override_reason? }` |
| `GET /admin/disputes/` · `POST /admin/disputes/<job_id>/resolve/` | disputes | `{ resolution: release|dismiss|refund, reason }` |
| `GET /admin/shops/` | available ops surface | used for shop rows if needed |

**Deliberately not called:** anything not present in `api/urls.py`; no real
payment capture beyond the STK push/query pair; no courier booking endpoints;
no user suspend/restrict (does not exist server-side); the handover code is
never requested from any GET.

## Public site

| Endpoint | Used by | Notes |
| --- | --- | --- |
| `GET /public/stats/` | `pages/index.vue` (landing) | AllowAny (`workflow_views.py:1828`), returns `{print_managers, print_shops, jobs_completed}`; fetched client-side in `onMounted`, counters render only when a count is > 0. |

## Error handling

`useApi` normalises failures into `ApiError { status, code, message, fields }`;
401 triggers one shared `/auth/token/refresh/` retry before clearing the
session. Stores surface `error` strings to `BaseErrorState`; toasts carry
action failures with the server's `detail`.
