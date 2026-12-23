# Printy web

Nuxt 4 frontend for Printy, managed printing in Kenya. It runs on the
[`printy_api`](https://github.com/WillieIlus/printy_api) Django backend; all
accounts, prices, payments, job stages and permissions come from that API.

## Run locally

Start `printy_api` (default `http://127.0.0.1:8000`), then:

```sh
cp .env.example .env
yarn install
yarn dev
yarn test       # unit tests
```

For production, `yarn build` (includes type-checking) then
`node .output/server/index.mjs`.

## Configuration

| Variable | Purpose |
| --- | --- |
| `NUXT_API_BASE` | Address of the Django backend, used by the server-side proxy. |
| `NUXT_PARTITIONED_COOKIES` | `true` only when the site is embedded in a cross-site iframe (for example a hosted preview). |

The browser only talks to this app. `server/routes/api` and `server/routes/media`
forward to Django, so auth cookies stay first-party.

On the backend, set `FRONTEND_URL` to this app's public address (email and SMS
links use it) and add that origin to `CSRF_TRUSTED_ORIGINS`.

## Layout

- `app/composables/useApi.ts` – every API call (CSRF, role header, token refresh).
- `app/composables/useAuth.ts`, `app/middleware/auth.global.ts` – session and role access.
- `app/pages/{buyer,manager,printer,admin}` – the four workspaces.
- `app/pages/{q,client,track}` – links shared with clients.
- `app/utils/format.ts` – formatting, and mapping of the backend's `/app/...` links.

Job stages and next actions are rendered from what the server sends; the
frontend does not keep its own workflow.

## Remaining work

See [TODO.md](TODO.md) for backend gaps, missing screens and untested flows.
