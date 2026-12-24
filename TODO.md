# Remaining work

Status on 24 December 2026, after testing against a local `printy_api` (commit `58ae88d` plus the patch below).
M-Pesa ran through the backend's sandbox stub. SMS was stubbed and email was printed to the console.

## Backend (`printy_api`): patch waiting to be applied

`backend-patches/printy_api-chat-and-delivery.patch` applies to `printy_api` commit `58ae88d` (`git apply`).
No model changes or migrations. This app also works without it, but then has no photos, online dots,
real names in chats, speed choice, new quantity, or problem actions.

New: `me/contacts/` (who a chat is with, photo, online, unread), `managed-jobs/<id>/problem/` (solve an
issue, print again, delivery failed, deliver again), and `quantity` when a manager prices a request again.

Fixed:

- A client's order page gave "not found" 24 hours after dispatch, before they could type the handover code.
- Withdrawing a request crashed. It was cancelled, but the client saw an error and the manager heard nothing.
- A withdrawn or declined request stayed "Pending" for the manager and could still be priced.
- Pricing a quote again after a "Faster" one charged the client too little.
- A client's replies, declines and acceptances went to the print shop, with the client's full price.
- Messages disappeared from a quote when it was priced again.
- A dispute did not stop the job: the printer could go on, which also wiped the "disputed" status.
- Accepting a quote whose price had changed crashed. The page now shows the old and new price and
  confirms the change (this part also works without the patch). A client without an account sees the
  price, and any change, after the SMS code (this needs the patch).
- Job titles ended in "none", and the client's history named the printer as their manager.

`backend-patches/printy_api-gaps.patch` was applied earlier and is part of `printy_api` `main`.

## Backend: still open

1. **Recommended managers all show the same price per speed,** and `on_time_pct` is empty until a
   manager has 10 completed jobs.
2. **The manager sees different production amounts for one job.** The gap is the shop uplift
   (`pricing/services/manager_money.py`).
3. **Manager job page: the badge can say "Artwork approval" while the progress bar says
   "Production".** The two come from different backend projections.
4. **No endpoint lets a signed-in user verify their phone number.** Numbers are only verified when a
   client accepts an invite. Unverified numbers block M-Pesa payouts, so no screen was built.
5. **"I already hold the file" stalls after payment** until somebody uploads the artwork.
6. **The printer approves their own quality check.** The manager can now send the work back afterwards.
7. **The client is not shown why a manager declined their request.** The reason is stored.
8. **No emails** about payment, dispatch or delivery. These are in-app notifications only.

## Calculator design (`/quote`)

- [ ] Add the Aglet Sans files to `public/fonts/` and `url()` sources to
      `app/assets/css/calculator-fonts.css`. Without them, only a locally installed copy is used.
- [ ] Add the images the design files reference under `export/`; they were never supplied.
- [ ] Compare side by side with `printy-calculator.html` and `recommended-manager-card.html`.
      Option chips come from the backend's configuration, so they differ from the mockup's.

## Frontend

- [ ] Automated tests cover `app/utils/format.ts` (`yarn test`) and a small Playwright suite in
      `tests/e2e/` (page loads, list rows opening their record, chat, handover code and problem actions), which CI does not run. The four-role journey spec is skipped.
- [ ] Have someone who owns the legal text check `/terms`, `/privacy` and `/help`. They were copied
      unchanged from `printy_ui` (version 2.0) and may describe it rather than this app.
- [ ] Drafts: the backend can persist calculator drafts (`/api/calculator/drafts/`), so browser-tab
      `sessionStorage` is no longer the only option. Decision: keep `sessionStorage` for guests and the
      anonymous calculator; migrate signed-in users to server-side drafts in a follow-up. Multi-role
      account switching stays in `localStorage` (it is not a demo switcher).

## Not yet tested

- [ ] Sending a payout through M-Pesa B2C (blocked locally: no verified phone numbers).
- [ ] Refund and release outcomes of a dispute (only "Dismiss" was exercised).
- [ ] Real M-Pesa, SMS and email delivery.
- [ ] A production deployment (HTTPS, real domain, cookie and CSRF settings).

## Before deploying

- Follow the Deploy section in `README.md`.
- Static hosting was tested on local HTTPS stand-in domains, not on the real host. After deploying,
  check sign-in, a reload after 30 minutes, artwork upload and file download.
