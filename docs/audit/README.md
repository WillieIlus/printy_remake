# Printy prototype — acceptance audit

Branch `arena/e303c87b-printy-remake`, base `e0f8dad`. Audit date 2026-12-19.

## Scope and limitation

The original brief is not stored in the repository. Requirements were taken from the audit prompt and from paraphrases in `docs/`. Where the brief's exact wording is needed to decide severity, the report says so. Findings marked "confirm against brief" should be re-checked when the brief is available.

The audit does not use the existing Printy frontend or the live website. The only external source is the backend repository `WillieIlus/printy_api` at commit `13a629a6f4d6aea3a7698c70923923206d3553f7`, read through the GitHub API to check backend-supported behaviour.

## What was done

- Repository read: docs, app code (68 Vue, 14 TS files), mock data, stores, workflow, role middleware.
- Static checks: `yarn install --frozen-lockfile`, `yarn typecheck` (exit 0), `yarn build` (exit 0).
- Service-level harness: `evidence/service-sim.ts` against the real workflow service and fixture, 15 scenarios (S1–S15). Not a browser test.
- Browser (Playwright-core with a Chromium binary from `@sparticuz/chromium`, since the Playwright CDN download was blocked) against the **production build** on port 3001. The dev server on port 3000 was not used for evidence because of F-21.
  - Probe: `evidence/probe-prod-3001.txt`.
  - Full journey run A–H: `evidence/journey-results.json` (78 pass, 3 fail, 6 notes). Screenshots in `screenshots/`.
- No source code, configuration, or backend file was changed. Only `docs/audit/` was added.

## Results at a glance

- Stage path works end-to-end in the browser: request → quote → accept → artwork → payment → production → QC → delivery → receipt (A). Failed payment blocks assignment and recovers on retry (B). Printer decline, reassignment, delay, QC failure, rework, and failed delivery with reschedule all behave as the UI describes (D–G).
- Lifecycle guard gaps: completion without dispatch, artwork approval without a corrected version, confirmed-payment regression (service-level; F-01 to F-03).
- Calculator: none exists (F-04).
- Role privacy: buyer and printer leaks of internal copy and identities (F-06 to F-08, F-14).
- Registration rejects valid Kenyan numbers (F-05).

See `final-verdict.md` for the decision and `findings.md` for the full register.

## Index

| File | Contents |
|---|---|
| requirements-matrix.md | Requirement-by-requirement status |
| scope-drift.md | Features outside the brief or unverifiable against it |
| business-rules.md | Rule-by-rule check |
| lifecycle-audit.md | Six-stage model and guard checks |
| calculator-audit.md | Calculator absence and what the code does instead |
| page-inventory.md | Routes and roles |
| scenario-simulation.md | Simulations A–H with results |
| role-privacy.md | Visibility matrix |
| data-integrity.md | Fixture and state checks |
| visual-quality.md | Visual review of what was captured |
| technical-quality.md | Build, typecheck, console, environment |
| findings.md | P0–P3 register |
| final-verdict.md | Verdict and conditions |

## How to reproduce

```
yarn install --frozen-lockfile
yarn build && yarn preview --port 3001
# with /tmp/audit-tools (playwright-core + @sparticuz/chromium), LD_LIBRARY_PATH=/tmp/al2023/lib
node evidence/probe.mjs
node evidence/journeys.mjs
# service harness
node --experimental-strip-types evidence/service-sim.ts
```

Note: `evidence/*.mjs` import from `/tmp/audit-tools` paths in their original form. They are copied for reference and are not wired into the repo's scripts.
