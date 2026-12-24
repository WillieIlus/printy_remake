# Remaining work

Status on 24 December 2026, after testing against a local `printy_api` on Redis and PostgreSQL.
M-Pesa ran through the backend's sandbox stub. SMS was stubbed and email was written to files.

## Backend (`printy_api`): patch waiting to be applied

`backend-patches/printy_api-chat-delivery-and-open-points.patch` holds two commits on top of `printy_api`
`main` (`58ae88d`). In a clone of `printy_api`, with the path to this file:

```sh
git checkout main && git pull
git am /path/to/printy_api-chat-delivery-and-open-points.patch
git push origin main
```

Then on the server, in the `printy_api` folder: `git pull --ff-only && scripts/deploy.sh`. It runs one small
migration (`clients/0002`). `REDIS_URL` must be set; the script installs a local Redis when it is missing
and stops before the restart when Redis does not answer.

This app also works without the patch. Until it is deployed there are no photos, online dots, speed choice,
problem actions, phone confirmation, decline reason, payout figures or event emails.

By design, not a fault: every recommended manager shows the same price for the same job, and
`on_time_pct` stays empty until a manager has 10 completed jobs.

Still open:

1. **The printer approves their own quality check.** The manager is told, and can send the work back.
   If the manager should approve it first, as in the prototype, that is a new step to build.
2. **Reminders after 12 and 24 hours are not sent.** Nothing runs `notify_stage_owners` and
   `process_email_outbox`. The second sends *everything* still waiting, including old mails, so clear
   the old `EmailOutbox` rows before scheduling it. Emails at each event do not depend on it.

## Calculator design (`/quote`)

- [ ] Add the Aglet Sans files to `public/fonts/` and `url()` sources to
      `app/assets/css/calculator-fonts.css`. Without them, only a locally installed copy is used.
- [ ] Add the images the design files reference under `export/`; they were never supplied.
- [ ] Compare side by side with `printy-calculator.html` and `recommended-manager-card.html`.
      Option chips come from the backend's configuration, so they differ from the mockup's.

## Frontend

- [ ] Automated tests cover `app/utils/format.ts` (`yarn test`) and a small Playwright suite in
      `tests/e2e/` (page loads, list rows opening their record, chat, handover code, problem actions, phone number and money), which CI does not run. The four-role journey spec is skipped.
- [ ] Have someone who owns the legal text check `/terms`, `/privacy` and `/help`. They were copied
      unchanged from `printy_ui` (version 2.0) and may describe it rather than this app.
- [ ] Drafts: the backend can persist calculator drafts (`/api/calculator/drafts/`), so browser-tab
      `sessionStorage` is no longer the only option. Decision: keep `sessionStorage` for guests and the
      anonymous calculator; migrate signed-in users to server-side drafts in a follow-up. Multi-role
      account switching stays in `localStorage` (it is not a demo switcher).

## Not yet tested

- [ ] Sending a payout through M-Pesa B2C (`AUTO_PAYOUTS_ENABLED` is off).
- [ ] Refund and release outcomes of a dispute (only "Dismiss" was exercised).
- [ ] Real M-Pesa, SMS and email delivery.
- [ ] A production deployment (HTTPS, real domain, cookie and CSRF settings).

## Before deploying

- Follow the Deploy section in `README.md`.
- Static hosting was tested on local HTTPS stand-in domains, not on the real host. After deploying,
  check sign-in, a reload after 30 minutes, artwork upload and file download.
