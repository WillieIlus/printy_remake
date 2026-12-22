# Role privacy

Enforcement model: privacy is applied in the store (`resolveJob` and `resolveQuote`) and in component templates. There is no route guard that blocks a role from another role's data, and the role is taken from the URL (F-19). The matrix below describes what each role sees in practice.

## Visibility matrix (observed)

| Data | Buyer | Manager | Printer | Admin | Source |
|---|---|---|---|---|---|
| Shop name | Hidden (store strips `shopId`) | Shown | Shown | Shown | H, D runs |
| Printer name | Hidden (store strips `printerId`) | Shown | Shown | Shown | H |
| Buyer phone | Shown on own account only | Shown | Hidden (H) | Shown | H |
| Internal cost split (production, markup, fee) | Hidden in UI (store strips `internal`) | Shown | Hidden | Shown | H |
| Internal cost split in browser storage | **Present** (F-14) | Present | Present | Present | H storage |
| Buyer uploader name on artwork | Shown | Shown | **Shown** (F-08) | Shown | Probe on job-13 |
| Delivery area | Shown | Shown | **Shown** (F-08) | Shown | Probe on job-13 |
| Raw `nextAction` text | **Shown** (F-06) | Shown | Shown | Shown | Probe on job-12, H |
| Draft quote total | **Shown** (F-07) | Shown | Hidden | Shown | Probe on quote-02 |
| Buyer chat | Own jobs only | Own jobs | Blocked (printers cannot message buyers) | Shown | Code |

Whether printers should see the buyer's uploader name and delivery area is not stated in the docs. The role matrix in the brief is needed to classify F-08 precisely.

## Rules applied

- Buyer must not see printer, shop, or internal economics. UI and store comply. Copy leaks through `nextAction` (F-06).
- Printer must not see buyer contact or internal pricing. Economics and phone are hidden. Uploader name and delivery area are visible (F-08).
- Manager sees internal economics (expected).
- Admin sees all (oversight). Admin can also run QC approval directly (F-20).

## Privacy gaps

1. Internal economics are stored in client state for every role (F-14). The UI hides them, but anyone with devtools can read them.
2. Buyer-facing `nextAction` exposes manager and printer instructions (F-06).
3. Draft pricing is visible to the buyer (F-07), pending confirmation of the rule.
4. Printer sees buyer uploader name and delivery area (F-08), pending brief.
5. No enforced role boundary (F-19). Acceptable for a demo; not for production.
