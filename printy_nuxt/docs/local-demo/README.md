# Local demo environment — printy_api + demo data

The frontend in this repo is wired for local testing against
[printy_api](https://github.com/WillieIlus/printy_api). In the Arena sandbox the
stack runs as:

| Process | Port | Notes |
| --- | --- | --- |
| `printy_nuxt` dev server | `4173` | `yarn dev --port 4173`; browser `/api/*` is proxied to the API (`nuxt.config.ts devProxy`), so cookies stay first-party |
| printy_api (Django) | `8000` | SQLite (`docs/local-demo/settings_sqlite.py`) + seeded demo data |

No frontend configuration is needed: `NUXT_PUBLIC_API_BASE` stays empty in dev,
so the browser calls same-origin `/api/...` and Nuxt forwards it to
`http://127.0.0.1:8000/api`.

## Demo credentials (all seeded)

| Role | Email | Password | What to try |
| --- | --- | --- | --- |
| **Buyer** | `mwangaza@printy.ke` | `PrintyBuyer2026!` | Sign in → Overview shows 5 Job Tickets (JT-0000-0008…0015) across stages; open JT-0000-0012 (in production). Or stay signed out and run the calculator end to end. |
| **Buyer (2nd)** | `grace@printy.ke` | `PrintyBuyer2026!` | Second buyer for multi-account tests (2 tickets). |
| **Print manager** | `amina@printy.ke` | `PrintyManager2026!` | Verified manager (recommended on the calculator cards); partner dashboard with quote requests + jobs. |
| **Print manager (2nd)** | `joseph@printy.ke` | `PrintyManager2026!` | Second verified manager (large format, flyers). |
| **Printer (shop owner)** | `rift@printy.ke` | `PrintyPrinter2026!` | Owns **Rift Digital** (public, priced, Nakuru) — shop dashboard + job tickets. |
| **Printer (2nd)** | `kilele@printy.ke` | `PrintyPrinter2026!` | Owns **Kilele Print Hub** (public, priced, Nairobi). |
| **Admin** | `admin@printy.ke` | `PrintyAdmin2026!` | Operations desk: platform counts (7 users, 2 shops, 8 tickets). |

All passwords follow one pattern per role so they are easy to type; they are
demo-only and never used in production.

## What is seeded

- 7 users across every role, managers verified + public-opted-in with photos
  (`manager_verified`, `manager_public_opt_in`, `max_concurrent_jobs=5`).
- 2 public active shops with digital presses, SRA3 paper stocks (gloss /
  artcard / matt), COLOR+BW print rates and finishing rates (cutting, matt
  lamination) — enough for the calculator to price specs for real.
- 8 Job Tickets (JT-0000-0008 … JT-0000-0015) across the lifecycle:
  3 completed, 2 in production, 1 artwork pending, 1 awaiting payment,
  1 assigned — with quote requests, accepted quotes and M-Pesa payments
  (3 completed ⇒ the landing counters render).
- Public endpoints confirmed working through the frontend proxy:
  `GET /api/public/stats/`, `POST /api/calculator/public-preview/`
  (server-priced), `POST /api/public/recommended-managers/`,
  `POST /api/calculator/artwork-upload/`, and `GET /api/tickets/<JT-ref>/`.

## Reproducing from scratch (e.g. after a sandbox reset)

```bash
git clone https://github.com/WillieIlus/printy_api /tmp/printy_api
cd /tmp/printy_api
python3 -m venv /tmp/apienv && /tmp/apienv/bin/pip install -r requirements.txt
cp docs/local-demo/settings_sqlite.py config/settings_sqlite.py   # from this repo
cp docs/local-demo/seed_demo.py seed_demo.py
SECRET_KEY=dev-demo-secret-not-for-production DEBUG=1 \
  DJANGO_SETTINGS_MODULE=config.settings_sqlite \
  /tmp/apienv/bin/python manage.py migrate
SECRET_KEY=dev-demo-secret-not-for-production DEBUG=1 \
  DJANGO_SETTINGS_MODULE=config.settings_sqlite \
  /tmp/apienv/bin/python manage.py shell -c "exec(open('seed_demo.py').read())"
ACCOUNT_EMAIL_VERIFICATION=optional PHONE_OTP_ENABLED=true \
  MESSAGE_PROVIDER=console \
  SECRET_KEY=dev-demo-secret-not-for-production DEBUG=1 ALLOWED_HOSTS='*' \
  DJANGO_SETTINGS_MODULE=config.settings_sqlite \
  /tmp/apienv/bin/python manage.py runserver 0.0.0.0:8000
```

`ACCOUNT_EMAIL_VERIFICATION=optional` lets a fresh sign-up sign in
immediately: the activation email still prints to the API console (console
email backend), but it does not block sign-in — mandatory verification would
dead-end locally because the activation page is a live-site flow.

`PHONE_OTP_ENABLED=true` turns on self-service phone verification
(`POST /api/auth/phone/request-code/` + `/auth/phone/verify/`; without it the
endpoints answer `503 otp_paused`). With `MESSAGE_PROVIDER=console` the SMS is
faked and the 6-digit code prints to the API process log
(`LOCAL SMS (fake provider) … Your Printy verification code is 123456.`) —
type that code into Settings → Profile → Verify this number. Requests throttle
to one code per 60s (`429 otp_throttled` if you resend sooner).

Then in `printy_nuxt`: `yarn dev --port 4173`. Sign in at `/auth/sign-in`.

Notes:

- The SQLite settings module is a demo shim (imports `config.settings` and
  swaps the database + LocMem cache); the API code itself is untouched.
- `DEBUG=1` enables LocMem cache and the dev `ALLOWED_HOSTS` default; the seed
  prints the credential summary when it finishes.
- M-Pesa runs in sandbox mode and email prints to the server console — no real
  money or mail moves in this environment.
