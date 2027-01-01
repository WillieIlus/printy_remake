# Deploying the Printy frontend to DigitalOcean

The frontend (`printy_nuxt/`) is a **static Nuxt site** (`nuxt generate` →
`.output/public`). It is hosted as a DigitalOcean App Platform **static site**:

| Field | Value |
| --- | --- |
| App name | **`printy-remake`** (the old `printy-ui` name is obsolete) |
| App id | `c8d0ede3-1496-473f-bb55-cbd090f9b742` |
| Component | `printy-remake` (Static Site) |
| Region | `fra` (FRA1) |
| Domains | `printy.ke` (primary), `www.printy.ke` (alias), behind Cloudflare |

The Django API stays on the droplet at `https://api.printy.ke` (see
[`../../api_deploy/LIVE_TESTING_CHECKLIST.md`](../../api_deploy/LIVE_TESTING_CHECKLIST.md)).
Browser calls go directly to `https://api.printy.ke/api`; there is no Node
process in production.

> The response header `x-do-app-origin: b521ff30-397e-4f3b-a7bb-0cd6e43ab730`
> is the static component/origin id, **not** the app id. Use
> `c8d0ede3-1496-473f-bb55-cbd090f9b742` with `doctl`.

## Why a one-time spec update is required

This repository was rebuilt on 2026-12-31: the Nuxt app moved from the repo
root into **`printy_nuxt/`**. The live `printy-remake` app is still serving the
2026-12-31 04:36 UTC build from the **old root layout**, and its App Spec still
uses `source_dir: /`, where the rebuilt repo has no `package.json`. A
push-to-deploy from the new layout fails until the spec is updated to:

| Field | Value |
| --- | --- |
| Source directory | `printy_nuxt` |
| Build command | `yarn install --frozen-lockfile && yarn build` |
| Output directory | `.output/public` (relative to the source directory) |
| Catchall document | `200.html` |
| Build env | `NUXT_PUBLIC_API_BASE=https://api.printy.ke/api` (scope: Build time) |

[`digitalocean-app.yaml`](./digitalocean-app.yaml) already contains exactly
these values (with the correct `printy-remake` app/component names). App
Platform reads this file only when it is **applied** — pushing it to GitHub
does not change the running app by itself.

Also verify the app's GitHub source points at **`WillieIlus/printy_remake` →
`main`**. Because the GitHub repo was deleted and recreated, the DigitalOcean
GitHub App can lose the repository grant. If builds do not trigger, re-select
the repository under the app's **Source** settings (and grant the DO GitHub App
access to the new repo).

---

## Option A — Dashboard (fastest, no token)

1. Open <https://cloud.digitalocean.com/apps/c8d0ede3-1496-473f-bb55-cbd090f9b742/settings>.
2. **App Spec → Edit**, and either:
   - replace the spec with the contents of
     [`digitalocean-app.yaml`](./digitalocean-app.yaml), or just change the
     static site's **Source Directory** to `printy_nuxt` and confirm the
     build/output/catchall values above.
3. Save. App Platform builds the current `main` and deploys it.
4. Confirm **Settings → Static Site → Custom Pages → Catchall document** is
   `200.html` (the YAML sets `catchall_document`).
5. Future pushes to `main` auto-deploy (provided the GitHub source is connected).

## Option B — `doctl` from this machine

```bash
# Install: https://docs.digitalocean.com/reference/doctl/how-to/install/
doctl auth init                       # paste a DigitalOcean token

# Apply the spec to the existing app by id:
doctl apps update c8d0ede3-1496-473f-bb55-cbd090f9b742 \
  --spec printy_nuxt/deploy/digitalocean-app.yaml

# Or let the helper resolve the app, update, trigger and wait:
DIGITALOCEAN_TOKEN=... bash printy_nuxt/deploy/deploy-do.sh
```

The helper is idempotent, update-only (it never creates a duplicate app), and
waits for the deployment to become `ACTIVE`.

## Option C — Fully automatic from GitHub Actions

[`../../.github/workflows/deploy-digitalocean.yml`](../../.github/workflows/deploy-digitalocean.yml)
runs on every push to `main` that touches `printy_nuxt/**`. It applies the
spec, triggers a deployment and waits for it.

One-time setup in the GitHub repo
(**Settings → Secrets and variables → Actions**):

| Name | Kind | Required | Purpose |
| --- | --- | --- | --- |
| `DIGITALOCEAN_TOKEN` | Secret | Yes | DO API token (Apps read/write). Without it the workflow skips cleanly and native push-to-deploy is used. |
| `DO_APP_ID` | Variable/Secret | No | Override the target app id; the script otherwise resolves `printy-remake` and falls back to `c8d0ede3-…`. |

The CI workflow ([`../../.github/workflows/ci.yml`](../../.github/workflows/ci.yml))
runs typecheck, unit tests and the production static build on every push/PR so
a broken build never reaches DO.

> Two triggers can coexist: DO's own `deploy_on_push` and the Actions deploy.
> The helper tolerates an already-running deployment and watches the newest
> one, so this is safe. To make Actions the only trigger, set
> `deploy_on_push: false` in the spec before applying it.

---

## Verify the deployment

```bash
# Origin headers (look for a fresh last-modified and x-do-app-origin):
curl -sI "https://printy.ke/?cb=$RANDOM"

# The new build links to /calculator (the old build linked to /quote):
curl -s "https://printy.ke/?cb=$RANDOM" | grep -o '/calculator' | head
```

Then run the smoke path from
[`../../api_deploy/LIVE_TESTING_CHECKLIST.md`](../../api_deploy/LIVE_TESTING_CHECKLIST.md)
§9: public stats, calculator, sign-in, job list, settings avatar, manager
pricing, admin.

**Cloudflare cache:** HTML is cached at the edge (`s-maxage=86400`). After a
deploy, purge the Cloudflare cache (or wait for expiry) if `printy.ke` still
shows the previous build while the DO origin is already current. Fingerprinted
`/_nuxt/*` assets are immutable and safe to cache.

## Deep links and legacy URLs

The live API still emits the previous `/app/*` dashboard links in notifications
and emails, plus `/track/<code>` and `/auth/...` links.
[`../utils/legacyRoutes.ts`](../utils/legacyRoutes.ts) (unit-tested, applied by
the global auth middleware) redirects these onto the current routes, e.g.:

- `/app/buyer/orders/12` → `/buyer/jobs/12`
- `/app/manager/quotes/3` → `/manager/pricing/3?request=3`
- `/app/printer/jobs/31` → `/printer/jobs/31`
- `/track/JT-20260104-0012` → `/track?code=JT-20260104-0012`
- `/quote`, `/products`, `/sign-in`, `/join/manager`, `/notifications`, … → current pages
- `/auth/confirm-email?key=…` is implemented; `/auth/reset-password?key=…` matches the backend's `{key,password}` contract.

Single-segment legacy pages ship as real redirect pages (`quote.vue`,
`products.vue`, `sign-in.vue`, …) so they outrank the `[legal].vue` catch-all
(whose `validate` would otherwise 404 first); Nuxt prerenders them as static
`<meta refresh>` files.

**Known gap (not a redirect):** the passwordless client portal
`/client/<signed-token>` and `/app/client-invite?token=…` (OTP, artwork,
payment — backend `/api/client-portal/...`) has no page in this rebuild yet.
Those links currently reach the not-found state; port
`printy_remake_old/printy_react/app/pages/client/[token].vue` and
`client-invite.vue` when that flow is scheduled.

## Rollback

App Platform keeps every deployment: **printy-remake → Activity → previous
deployment → Rollback**. The previous build remains in DO history even after
the spec source directory changes. DNS/Cloudflare need no change.

## Build it locally exactly like DO

```bash
cd printy_nuxt
yarn install --frozen-lockfile
NUXT_PUBLIC_API_BASE=https://api.printy.ke/api yarn build
# output: .output/public  (must contain index.html, 200.html, _nuxt/)
```
