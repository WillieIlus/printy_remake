# Manager picker: reference card design (2026-12-21)

Reference: `/tmp/arena-coding-uploads/recommended-manager-card.html` (uploaded by the user as a guide for the card design).

## What changed (`app/components/quotes/QuoteRequestForm.vue`, `app/assets/css/main.css`)
- Layout: recommended manager in a large card on the left (7fr); the other two stacked in a right column (5fr). Single column below 1024px, recommended card first.
- Recommended card: orange "Recommended" tab absolutely at the top LEFT (per the user's instruction; the reference puts it top right), 16px card corner radius, 32px padding.
- "Your manager" stamp (rotated, Printy Orange) on the currently selected card, in the price row so it can't overlap the button.
- Live availability pill beside the section heading (pulse dot, reference styling).
- Cards: paper card stock, hairline border, layered shadow, hover lift, selected state via `:has(input:checked)` (accent border and ring), keyboard focus ring via `:focus-within`.
- Avatar (initials), name, service area, real availability text with green pulse dot, description, "Indicative price" label, KES price, and a full-width button: primary orange for the recommended card, outline for the others. The labels are "Choose <first name>" / "Select <first name>" / "Selected".
- Radio semantics kept (sr-only radio inside each label); `data-testid` values unchanged; refresh button and "Let Printy choose for you" unchanged.

## Deliberately NOT copied from the reference (not in the data)
- "Verified" badge, "97% on time · 24 jobs" / "91% on time" / "New on Printy": no such fields exist in the manager records.
- "Ready by <date>" and "Faster" labels: no per-manager delivery dates exist.
- Reference prices (KES 4,629 etc.) and "Available now/today": the app's prices come from the estimate engine (median-based range); availability is the stored `availability` field ("Taking requests").
- "Live availability" is a section label; it doesn't represent a live feed.

## Verification
- `yarn -s typecheck`: exit 0.
- `yarn -s build`: exit 0 (after fixing a missing closing tag found by the build).
- `tests/calculator.test.ts` + `tests/manager-estimate.test.ts`: 30 pass, 0 fail.
- Browser (`/tmp/audit-tools/mgr-cards-check.mjs`, evidence `docs/audit/manager-cards-evidence/`): 14/14 PASS, 0 console issues.
  - Desktop and 360px: 3 cards; exactly one recommended ribbon; ribbon at the card's top-left (offset 1px, 1px); ribbon bottom 28px vs avatar top 45px (clear); one "Your manager" stamp; KES prices; no horizontal overflow.
- Note: the first check reported misleading absolute coordinates because the sticky app header covered the scrolled card; the check now uses card-relative offsets.

## Open
- Aglet Sans is still not wired (font upload pending); the picker uses Inter.
- The stamp is in the price row, not in the card corner as in the reference, to avoid overlapping the button on mobile.
