# Page inventory

68 Vue components and 14 TypeScript files under `app/`. 56 page routes under `app/pages/`.

## Public

| Route | Purpose | Notes |
|---|---|---|
| `/` | Homepage | Promises "customer-facing price" not implemented (F-04). "4 of 6 stages" copy |
| `/about`, `/contact` | Information | Static |
| `/products` | Product list | "Request a quotation" links only, no calculator |
| `/auth/sign-in`, `/auth/forgot-password`, `/auth/reset-password` | Auth | Simulated; sign-in accepts any credentials |
| `/auth/sign-up` | Buyer demo profile | Rejects valid +254 7 numbers (F-05) |
| `/auth/demo` | Demo account chooser | Sets role and account, then opens workspace |

## Buyer (`/buyer`)

`index`, `quotes/index`, `quotes/new`, `quotes/[id]`, `jobs/index`, `jobs/[id]`, `messages`, `notifications`, `settings`.

## Manager (`/manager`)

`index`, `quotes/index`, `quotes/[id]`, `jobs/index`, `jobs/[id]`, `clients`, `earnings`, `messages`, `notifications`, `settings`.

## Printer (`/printer`)

`index`, `jobs/index`, `jobs/[id]`, `messages`, `notifications`, `settings`.

## Admin (`/admin`)

`index`, `jobs/index`, `jobs/[id]`, `quotes/index`, `quotes/[id]`, `payments`, `exceptions`, `managers`, `printers`, `users`, `messages`, `notifications`, `settings`.

## Navigation and layout

- `AppShell` wraps authenticated pages. Sidebar lists role-specific items. Demo controls panel switches role.
- Role is taken from the URL segment (`role.global.ts`). Mismatched URLs are not blocked (F-19).
- No 404 or access-denied page for a role mismatch was found in code.

## Browser coverage

Routes visited in the run: `/buyer/quotes/new`, `/buyer/jobs`, `/buyer/jobs/{id}`, `/manager/jobs/{id}`, `/manager/quotes/{id}`, `/printer/jobs/{id}`, `/admin/jobs/{id}`, `/buyer/quotes`, `/buyer/quotes/quote-02`, `/products`, `/auth/sign-up`. Not separately visited: messages, notifications, settings, earnings, clients, admin payments and exceptions pages.
