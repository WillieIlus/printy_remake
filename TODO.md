# Remaining work

Status on 23 December 2026, after testing against a local `printy_api` (commit `13a629a`).
M-Pesa ran through the backend's sandbox stub. SMS was stubbed and email was printed to the console.

## Backend (`printy_api`)

The changes in `backend-patches/printy_api-gaps.patch` were applied to `printy_api` `main` in
`1e47fa3`. Its CI PostgreSQL job was failing both before and after that commit.

A buyer can upload artwork after accepting a quote while payment is waiting on artwork. Uploading
closes once the file is approved.

## Backend: still open

1. **The chosen speed is not acted on.** The calculator sends it as
   `request_details_snapshot.speed`; the backend stores it there, but `speed_snapshot` stays empty.
2. **Recommended managers all show the same price per speed,** and `on_time_pct` is empty until a
   manager has 10 completed jobs.

3. **Manager job page: the badge can say "Artwork approval" while the progress bar says
   "Production".** The two come from different backend projections.
4. **No endpoint lets a signed-in user verify their phone number.** Numbers are only verified when a
   client accepts an invite. Unverified numbers block M-Pesa payouts, so no screen was built.

## Calculator design (`/quote`)

- [ ] Add the Aglet Sans files to `public/fonts/` and `url()` sources to
      `app/assets/css/calculator-fonts.css`. Without them, only a locally installed copy is used.
- [ ] Add the images the design files reference under `export/`; they were never supplied.
- [ ] Compare side by side with `printy-calculator.html` and `recommended-manager-card.html`.
      Option chips come from the backend's configuration, so they differ from the mockup's.
- [ ] Show the chosen speed to the manager on their quote page.

## Frontend

- [ ] Automated tests cover only `app/utils/format.ts` (`yarn test`). There are no component or
      end-to-end tests in the repository.

## Not yet tested

- [ ] Sending a payout through M-Pesa B2C (blocked locally: no verified phone numbers).
- [ ] Refund and release outcomes of a dispute (only "Dismiss" was exercised).
- [ ] Real M-Pesa, SMS and email delivery.
- [ ] A production deployment (HTTPS, real domain, cookie and CSRF settings).

## Before deploying

- Follow the Deploy section in `README.md`.
- Static hosting was tested on local HTTPS stand-in domains, not on the real host. After deploying,
  check sign-in, a reload after 30 minutes, artwork upload and file download.
