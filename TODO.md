# Remaining work

Status on 24 December 2026, after testing against a local `printy_api` on Redis and PostgreSQL.
M-Pesa ran through the backend's sandbox stub. SMS was stubbed and email was written to files.

## Backend (`printy_api`): patch waiting to be applied

The server still runs `58ae88d`, so none of this is live. A deploy that says "No pending migrations" ran
without the patch.

`backend-patches/printy_api-chat-delivery-and-open-points.patch` holds four commits on top of `printy_api`
`main` (`58ae88d`). In a clone of `printy_api`, with the path to this file:

```sh
git checkout main && git pull
git am /path/to/printy_api-chat-delivery-and-open-points.patch
git push origin main
```

Then on the server, in the `printy_api` folder: `git pull --ff-only && scripts/deploy.sh`. It

- runs one small migration (`clients/0002`),
- needs `REDIS_URL`, installs a local Redis when it is missing, and stops before the restart when Redis
  does not answer,
- installs `printy-reminders.timer` with `sudo`. If that fails it prints a warning and goes on. The
  commands to do it by hand are in `docs/DEPLOY_NOTES.md`, section 6. Check with
  `systemctl list-timers printy-reminders.timer`.

This app also works without the patch. Until it is deployed there are no photos, online dots, speed choice,
problem actions, phone confirmation, decline reason, payout figures, event emails or reminders, and the
printer still passes the quality check.

How it works with the patch:

- **Quality check.** When the printer has finished, the manager approves the work or sends it back with a
  note. Nothing can be dispatched before the approval. A job without a manager keeps the old rule. Orders
  that already passed the old check go on as they are.
- **Reminders.** After 12 hours whoever has to act gets one email, after 24 hours the manager too. Only in
  working hours, and a printer only once the planned production time is over. `docs/EMAIL_DELIVERY.md` in
  `printy_api` has the rules.

By design, not a fault: every recommended manager shows the same price for the same job, and
`on_time_pct` stays empty until a manager has 10 completed jobs.

Still open:

1. **The manager cannot see the finished work on the page.** The check assumes that they look at it in the
   shop. The backend can store proof files, but this app has no place where a printer adds a photo.

## Calculator design (`/quote`)

- [ ] Add the Aglet Sans files to `public/fonts/` and `url()` sources to
      `app/assets/css/calculator-fonts.css`. Without them, only a locally installed copy is used.
- [ ] Add the images the design files reference under `export/`; they were never supplied.
- [ ] Compare side by side with `printy-calculator.html` and `recommended-manager-card.html`.
      Option chips come from the backend's configuration, so they differ from the mockup's.

## Frontend

- [ ] Automated tests cover `app/utils/format.ts` (`yarn test`) and a small Playwright suite in
      `tests/e2e/` (page loads, list rows opening their record, chat, handover code, problem actions, quality check, phone number and money), which CI does not run. The four-role journey spec is skipped.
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
- [ ] The reminder timer on a real server. The commands and the install step were tested on their own.
- [ ] A production deployment (HTTPS, real domain, cookie and CSRF settings).

## Before deploying

- Follow the Deploy section in `README.md`.
- Static hosting was tested on local HTTPS stand-in domains, not on the real host. After deploying,
  check sign-in, a reload after 30 minutes, artwork upload and file download.
