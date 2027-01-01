# Printy web

Nuxt 4 frontend for Printy, managed printing in Kenya. The application lives in
[`printy_nuxt/`](./printy_nuxt) and runs against the
[`printy_api`](https://github.com/WillieIlus/printy_api) Django backend; all
accounts, prices, payments, job stages and permissions come from that API.

The API deployment kit (droplet, nginx/TLS, env, smoke test) is in
[`api_deploy/`](./api_deploy).

## Run locally

Start `printy_api` (default `http://127.0.0.1:8000`), then:

```sh
cd printy_nuxt
cp .env.example .env
yarn install
yarn dev
yarn test       # unit tests
```

## Deploy to DigitalOcean (automatic)

The site is a static build hosted on the DigitalOcean App Platform static app
**`printy-remake`** (`c8d0ede3-1496-473f-bb55-cbd090f9b742`), served at
`printy.ke` / `www.printy.ke` behind Cloudflare.

- **App Spec:** [`printy_nuxt/deploy/digitalocean-app.yaml`](./printy_nuxt/deploy/digitalocean-app.yaml)
  (source dir `printy_nuxt`, output `.output/public`, catchall `200.html`,
  build-time `NUXT_PUBLIC_API_BASE=https://api.printy.ke/api`).
- **Runbook (one-time spec update, dashboard/doctl/Actions, verify, rollback):**
  [`printy_nuxt/deploy/README.md`](./printy_nuxt/deploy/README.md).
- **CI:** [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) — typecheck,
  unit tests and the production static build on every push/PR.
- **CD:** [`.github/workflows/deploy-digitalocean.yml`](./.github/workflows/deploy-digitalocean.yml)
  — applies the spec and deploys on push to `main` once the
  `DIGITALOCEAN_TOKEN` secret is set. Without the secret it skips cleanly and
  DO's own GitHub push-to-deploy is used.

> The Nuxt app moved from the repo root into `printy_nuxt/`. The live DO app's
> spec must be updated once to set **Source Directory = `printy_nuxt`**
> (Option A/B in the runbook). Until then, push-to-deploy builds from `/` and
> fails because the root has no `package.json`.

### Static build (what DO runs)

The browser calls `printy_api` directly; no Node process runs in production.

```bash
cd printy_nuxt
NUXT_PUBLIC_API_BASE=https://api.printy.ke/api yarn build
# publish directory: printy_nuxt/.output/public
```

| Host setting | Value |
| --- | --- |
| Build command | `yarn install --frozen-lockfile && yarn build` |
| Source directory | `printy_nuxt` |
| Publish directory | `.output/public` |
| Catch-all document | `200.html` (needed for links such as `/share/…`, `/track/…` and `/buyer/jobs/1`) |
| Build variable | `NUXT_PUBLIC_API_BASE` (with or without the trailing `/api`) |

The API address is fixed at build time, so rebuild after changing it.

The site and the API must share a registrable domain, such as `printy.ke` and
`api.printy.ke`. On unrelated domains the sign-in cookies are third-party and
sign-in fails.

On the backend, add the site's address to `CORS_ALLOWED_ORIGINS` and
`CSRF_TRUSTED_ORIGINS`, set `FRONTEND_URL` to it, and keep
`AUTH_COOKIE_CSRF_DOMAIN` and `AUTH_COOKIE_HINT_DOMAIN` on the shared domain
(both default to `.printy.ke`).

### Optional Node server

`yarn build:server`, then `node .output/server/index.mjs`. Leave
`NUXT_PUBLIC_API_BASE` empty: the browser only talks to this app, and
`server/routes/api` and `server/routes/media` forward to Django. Set
`FRONTEND_URL` on the backend and add that origin to `CSRF_TRUSTED_ORIGINS`.

## Configuration

| Variable | Purpose |
| --- | --- |
| `NUXT_PUBLIC_API_BASE` | Static builds only: the API address the browser calls. |
| `NUXT_API_BASE` | Node server and `yarn dev`: where the proxy forwards to. |
| `NUXT_PARTITIONED_COOKIES` | `true` only when the proxied app is embedded in a cross-site iframe. |

## Layout

- `printy_nuxt/app/composables/useApi.ts` — every API call (CSRF, role header, token refresh).
- `printy_nuxt/app/composables/useAuth.ts`, `printy_nuxt/app/middleware/auth.global.ts` — session, role access and legacy-link redirects.
- `printy_nuxt/app/utils/legacyRoutes.ts` — maps the API's `/app/*`, `/track/<code>` and old URLs onto current routes.
- `printy_nuxt/app/pages/{buyer,manager,printer,admin}` — the four workspaces.
- `printy_nuxt/app/pages/{q,share,track}` — links shared with clients.
- `printy_nuxt/app/utils/format.ts` — formatting and backend link helpers.

Job stages and next actions are rendered from what the server sends; the
frontend does not keep its own workflow.

## Remaining work

See [`printy_nuxt/docs/remaining-work.md`](./printy_nuxt/docs/remaining-work.md)
for backend gaps, missing screens and untested flows. The passwordless
`/client/<token>` portal and `/client-invite` claim page from the previous
build are not yet ported (see the deploy runbook's "Deep links" section).
