# Printy: live remake compared with the simulated version

Tested 23 December 2026.

| | Live remake | Simulated version |
|---|---|---|
| Commit | `742453f` (main), backend `58ae88d` | `d3d23d4`, the last one before `58c265e` replaced the sample data with the real backend |
| How it was run | Local copy of the app, backend and Postgres, driven in a real browser | Local copy, same browser |

**Limits.** No orders were placed on printy.ke. M-Pesa confirmations were simulated and emails were written to files. printy.ke was only read, to confirm that it serves the same broken list code. Money figures use the default local fee policy; the policy on production may differ.

## Fixed since this report (branch `arena/ac76a997-printy-remake`, not yet deployed)

- **Problem 1:** rows on every quote, job, message and payment list open their record.
- **Cards:** the ones listed as data only below now open something:
  - Overview and admin counters open the list they count. The admin counters for unsent drafts and everyone's notifications are hidden, because the backend has no list for them.
  - Payout rows open the job. A manager's client opens that client's quote requests.
  - Admin users, managers, printers and quote requests have detail pages.
  - Products open the calculator with the matching product selected. Home and About cards open the page they describe.
- **Admin notifications:** the bell opens a list. It used to lead back to the Overview, and `/notifications` sent admins to a missing page.
- **Test:** `tests/e2e/lists.spec.ts` clicks the rows. It passes now and fails on the old code. CI does not run it yet.

Problems 2 to 8 and the smaller problems are still open. The rest of this report describes `742453f`, before these fixes.

## Can a client finish a job with ease?

**They can finish it, but not with ease.** One job went all the way from price to confirmed receipt. But the lists that should open quotes and jobs do nothing when clicked, so a returning client can only get in through Notifications.

| Step | Simulated | Live |
|---|---|---|
| Get a price | Works | Works, with real server prices |
| Send the request | Works | Works |
| Open the quote from Overview or My quotes | Works | **Nothing happens** |
| Open the quote from the email | No email | **Lands on My quotes, where nothing opens** |
| Open the quote from Notifications | Works | Works |
| Accept | Works | Works |
| Ask for a change to the quote | "Request a change" button | Message only |
| Upload artwork, manager approves | Works | Works |
| Pay | Simulated | Works; cancelling and retrying also work |
| Reopen the job from My jobs | Works | **Nothing happens** |
| Follow production | Status, next action, who owns it, full history | Stage bar only |
| Quality check | Manager approves it | Printer approves its own work |
| Confirm receipt | One button | Works; the handover code is already filled in |
| Track as a guest | Not checked | Works with job code and phone number |

## Problems, most serious first

### 1. Every quote and job list is dead (12 screens)
Rows highlight on hover but do not open.

- Buyer: Overview, My quotes, My jobs, Messages
- Manager: Overview, Quotes, Jobs
- Printer: Overview, Jobs
- Admin: Jobs, Quotes, Payments

Cause: `app/components/RecordList.vue:8` calls `resolveComponent('NuxtLink')` inside the template, so the browser gets a `<nuxtlink>` tag that is not a link. It arrived in `58c265e`. PR #3 does not fix it.

Fix: `import { NuxtLink } from '#components'` and use `NuxtLink` directly. Tested on a separate copy: rows on all 12 screens opened the right record. **Now applied, see above.**

### 2. The client's chosen speed is ignored
The client chose Faster: KES 6,741, ready 30 December. The manager's page did not mention it. The quote came back at KES 3,694 with a date of 7 January, and nothing told the client that Faster had been dropped. Already in `TODO.md`, but it should block launch.

### 3. The printer is told to start before the client has paid
When a client accepts, the shop is emailed "move the work into production". This is before payment and before the manager assigns the job. The email also shows the client's full price (KES 3,694), while the shop is paid KES 3,103.
Backend: `api/workflow_views.py:2509`, `quotes/messaging.py:293`.

### 4. The manager sees three different earnings figures for one job
KES 739 "Your margin" on the quote, KES 481 on Earnings, KES 333 actually paid out. Earnings leaves out the 5% uplift paid to the shop. See the comment in `pricing/services/manager_money.py`, near line 117.

### 5. "I already hold the file" gets stuck after payment
The manager pressed it, the client paid, then the job stopped at "Waiting on the buyer" until artwork was uploaded.

### 6. Nobody but the printer checks quality
The printer pressed "QC passed" and "Mark delivered" without the manager being involved. In the simulated version the manager approved quality and recorded dispatch.

### 7. Few emails
Across two jobs the manager got no email about new requests, acceptance or payment. The client got none about payment, dispatch or delivery. These appear only in Notifications.

### 8. Payouts need an admin, and M-Pesa payouts are blocked
After the client confirmed receipt, Earnings still said "Held until delivery" until an admin acted. (The backend has an automatic payout setting, off by default; its state on production is unknown.) Paying by M-Pesa was refused because phone numbers are not verified, and no screen lets a signed-in user verify one. "Mark as paid outside Printy" works.

### Smaller problems
- Opening the confirmation email in a new tab loses the priced job. The original tab keeps it.
- A printer's first sign-in lands on the buyer home, with no pointer to shop setup.
- After payment, "Checking your artwork" stays up even when artwork is approved and the job is waiting for a shop.
- "Mark delivered" stays on the printer's page after it is pressed. Pressing again does no harm.
- Job titles end in "none". The manager's note and the artwork file name appear twice.
- Quote emails come from "Verified Print Partner" instead of the manager's name.

## Does every card open?

No. The simulated version did not fully meet this either, but all of its quote and job rows opened.

| Cards | Simulated | Live |
|---|---|---|
| Quote and job rows | Open | **Dead** |
| Notifications | Open | Open for buyer, manager and printer; admin has no list |
| Counters at the top of each Overview | Data only | Data only |
| Admin counters (14) | 4, data only | Data only |
| Products | Open the quote form | **Data only** |
| Manager: Clients | Data only | Data only |
| Manager and printer: payout rows | Not the same feature | Data only |
| Admin: Users | Data only | Data only |
| Admin: Managers, Printers | Data only | Approve or reject, but no detail page |
| Admin: Exceptions | Open the job | Empty in this test; the code links to the job |
| About cards | Data only | Data only |

Stage bars, history entries and messages were left out, because they are not meant to be links.

## What the live version does better
Real prices, uploads, accounts and payment records; three speeds with dates; a share link for quotes; guest tracking; a handover code; dispute reporting. No page overflowed sideways at phone width (390 px).

## Suggested order
1. Fix the list links (problem 1).
2. Carry the chosen speed through to the manager and the quote (2), and stop the early printer email (3).
3. Make the counters, products, clients, users and payout rows open something.
4. Fix the earnings figures (4) and the held-file dead end (5).
5. Bring back the manager quality check, the next action with its owner, and the job history (6).
6. Add emails and phone verification (7, 8).
7. Turn on `tests/e2e/journey.spec.ts`, which is currently skipped. A test that clicks a list row would have caught problem 1.
