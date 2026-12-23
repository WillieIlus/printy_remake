# Remaining work

Status on 23 December 2026, after testing against a local `printy_api` (commit `13a629a`).
M-Pesa ran through the backend's sandbox stub. SMS was stubbed and email was printed to the console.

## Backend (`printy_api`): the frontend cannot fix these

1. **Print shops get no spec for manager walk-in jobs.** `create_request_for_client`
   (`clients/services/managed_clients.py`) stores the specs under
   `request_snapshot.request_snapshot` and `.request_details`, while `_spec_summary`
   (`api/canonical_jobs.py`) reads `request_snapshot.calculator_inputs`. The quantity
   reaches the printer as empty; the printer page shows a warning.
2. **Managers cannot answer a buyer's quote question.** `POST /api/shop/responses/{id}/reply/`
   returns 403 for the manager. The question is shown on the manager's quote page, without a reply box.
3. **Share links cannot be created.** `POST /api/quotes/{id}/share/` needs a staff user and then
   returns 500 (`quote.shop` is `None`, or `shop_id` violates NOT NULL). The `/share/{token}` page
   was tested with a link inserted directly into the database.
4. **No endpoint raises a dispute.** Admins can list and resolve disputes; no user action opens one
   (the test dispute was set in the database).
5. **Buyers cannot upload artwork after accepting a manager's direct quote.** The manager has to
   mark that they hold the file.
6. **Declining a quote leaves the request status at "Responded".** The buyer's quote page shows
   "Declined"; lists and the manager view still use the request status.
7. **Inconsistent text from the backend:** a next-step sentence is sometimes used as the job title
   or product; the manager badge can say "Artwork approval" while the progress bar says "Production";
   a quote conversation can contain the same system message twice.

8. **The chosen speed is not acted on.** The calculator sends it as
   `request_details_snapshot.speed`; the backend stores it there, but `speed_snapshot` stays empty.
9. **Recommended managers all show the same price per speed,** and `on_time_pct` is empty until a
   manager has 10 completed jobs.

## Calculator design (`/quote`)

- [ ] Add the Aglet Sans files to `public/fonts/` and `url()` sources to
      `app/assets/css/calculator-fonts.css`. Without them, only a locally installed copy is used.
- [ ] Add the images the design files reference under `export/`; they were never supplied.
- [ ] Compare side by side with `printy-calculator.html` and `recommended-manager-card.html`.
      Option chips come from the backend's configuration, so they differ from the mockup's.
- [ ] Show the chosen speed to the manager on their quote page.

## Frontend

- [ ] Admin screens for reviewing, approving and retrying individual payouts
      (`admin/payouts/{id}/approve|retry/`). Preparing, paying and marking paid are on Admin → Payments.
- [ ] A screen for people to verify their M-Pesa phone number, if the backend offers it.
      Unverified numbers block M-Pesa payouts.
- [ ] Show "Declined" in the buyer's quote list, not only on the quote page.
- [ ] Automated tests. None are in the repository; checks so far were manual and scripted in a browser.

## Not yet tested

- [ ] Sending a payout through M-Pesa B2C (blocked locally: no verified phone numbers).
- [ ] Refund and release outcomes of a dispute (only "Dismiss" was exercised).
- [ ] Real M-Pesa, SMS and email delivery.
- [ ] A production deployment (HTTPS, real domain, cookie and CSRF settings).

## Before deploying

- Set `NUXT_API_BASE` to the API's address.
- On the backend, set `FRONTEND_URL` to this site and add it to `CSRF_TRUSTED_ORIGINS`.
