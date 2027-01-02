# Printy remake: open items

## Paused (kept on the list)

- [ ] **Calculator sign-out flow.** The calculator still posts to the signed-in
  `POST /intake/submit/` and sends a 401 to sign-in. Backend has an OTP route for
  guests: `POST /api/quote-requests/guest-by-phone/` (`GuestQuoteByPhoneView`), which
  needs `POST /api/auth/phone/request-code/` first. Needs a product decision on the
  guest sign-up experience before wiring.
- [ ] **Guest ticket view.** `GET /api/tickets/<JT-ref>/?phone=<number>` (or `?email=`)
  serves phone-verified guests. No page in this app reads it yet. Decide whether guests
  get a `/ticket/<ref>` page or the `/track` page covers it.

## Blocked on backend

- [ ] **Role projection and manager-reply visibility.** Prompt in
  `docs/BACKEND_PROMPT_ROLE_PROJECTION.md`. Covers `/managed-jobs/` role scoping and
  identity fields, `/tickets/<ref>/` header-driven projection, and manager replies saved
  as `sender_role=manager` plus a backfill. When live, remove the frontend fallbacks:
  PR #26 `/client/messages/` merge on buyer ticket detail, and the `/managed-jobs/<id>/card/`
  enrichment in `fetchList()` once list rows carry `ticket_reference`.

## Needs live verification

- [ ] Signed-out `/track?code=…&phone=…` with a real job. The `ticket` block shape is
  taken from backend source, not a live response.
- [ ] Card enrichment request count on accounts with many list rows.
- [ ] Role header on a multi-role account in the browser Network tab.
