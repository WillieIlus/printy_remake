# Live API deployment kit for printy.ke

The frontend already ships its deploy spec (`printy_nuxt/deploy/`). What made
printy.ke untestable:

1. **CSRF cookie mismatch (fixed in this repo)** — the API issues its CSRF
   proof as `__Secure-printy-csrf`; the UI used to read a cookie named
   `csrftoken`, so every browser POST would 403 on the live site.
2. **No API at api.printy.ke** — `api_deploy/LIVE_TESTING_CHECKLIST.md` is the
   end-to-end path (DNS, droplet prep, `.env`, systemd, nginx/TLS, deploy,
   demo data, 10-minute smoke test), validated against the API repo's own
   production gates (`manage.py check --deploy` passes; CORS preflight for
   `https://printy.ke` with credentials verified against a DEBUG=false boot).
3. Two tiny files belong in `WillieIlus/printy_api` (the agent's GitHub
   credential is scoped to printy_remake only, so they live here until copied):
   - `docs/LIVE_TESTING_CHECKLIST.md` → copy to `printy_api/docs/`
   - `env-example-addition.auth-cookies.env` → append to `printy_api/.env.example`
