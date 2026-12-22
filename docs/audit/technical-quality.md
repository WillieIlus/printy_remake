# Technical quality

## Checks run

| Check | Command | Result |
|---|---|---|
| Install | `yarn install --frozen-lockfile` | Success (28.6 s). Only peer-dependency warnings |
| Typecheck | `yarn typecheck` | Exit 0 |
| Build | `yarn build` | Exit 0. Client 573 kB, server 526 kB, Nitro 2.85 MB |
| Production serve | `yarn preview --port 3001` | Listening on 0.0.0.0:3001. Pages return 200 for the preview Host and Origin headers |
| Dev serve | `yarn dev` (port 3000) | Running. Returns 500 for any request with an `Origin` header (F-21) |
| Browser probe | `evidence/probe.mjs` against 3001 | Ran. Zero HTTP errors and zero page errors in the probe |
| Browser journeys | `evidence/journeys.mjs` against 3001 | Ran. 78 pass, 3 fail, 6 notes |
| Service harness | `evidence/service-sim.ts` | Ran. 15 scenarios. Not browser |
| Unit or lint tests | none in `package.json` | Not available |

## Findings

- F-16: 96 console errors on the production build during the run, all "Hydration completed but contains mismatches". Likely a server/client render difference. Not yet isolated to a component. Recommend fixing before release.
- F-21: dev-server CORS config (`devServer.cors: { origin: true }`) returns 500 for `Origin` requests. Dev only; production unaffected.
- F-27: no lint or test script; Playwright is not a dependency. The audit used a separate Playwright install under `/tmp`, outside the repo.
- Nitro and Vue build sizes are acceptable for a prototype. No performance budget was set in the brief.
- Role access is client-side only (F-19).
- Persistence uses localStorage. No server state. Data loss on clearing storage is expected for a prototype.

## Environment notes

- The Playwright bundled Chromium download is blocked in this sandbox. The audit used `@sparticuz/chromium` with `LD_LIBRARY_PATH=/tmp/al2023/lib`.
- Preview host 403 warning at dev start was not reproduced with curl (F-30).
