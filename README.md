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
yarn test:e2e   # Playwright smoke tests against a running site
```

## Deploy

### Static site

The browser calls `printy_api` directly; no Node process runs.

```bash
NUXT_PUBLIC_API_BASE=https://api.printy.ke/api yarn build
```

| Host setting | Value |
| --- | --- |
| Build command | `yarn build` |
| Publish directory | `.output/public` |
| Catch-all document | `200.html` (needed for links such as `/share/…` and `/buyer/jobs/1`) |
| Build variable | `NUXT_PUBLIC_API_BASE` (with or without the trailing `/api`) |

The address is fixed at build time, so rebuild after changing it.

The site and the API must share a registrable domain, such as `printy.ke` and `api.printy.ke`.
On unrelated domains the sign-in cookies are third-party and sign-in fails.

On the backend, add the site's address to `CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS`, set
`FRONTEND_URL` to it, and keep `AUTH_COOKIE_CSRF_DOMAIN` and `AUTH_COOKIE_HINT_DOMAIN` on the shared
domain (both default to `.printy.ke`).

### Node server

`yarn build:server`, then `node .output/server/index.mjs`. Leave `NUXT_PUBLIC_API_BASE` empty: the
browser only talks to this app, and `server/routes/api` and `server/routes/media` forward to Django.
Set `FRONTEND_URL` on the backend and add that origin to `CSRF_TRUSTED_ORIGINS`.

## Configuration

| Variable | Purpose |
| --- | --- |
| `NUXT_PUBLIC_API_BASE` | Static builds only: the API address the browser calls. |
| `NUXT_API_BASE` | Node server and `yarn dev`: where the proxy forwards to. |
| `NUXT_PARTITIONED_COOKIES` | `true` only when the proxied app is embedded in a cross-site iframe. |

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
