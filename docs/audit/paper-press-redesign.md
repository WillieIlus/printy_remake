# Paper & Press visual pass (2026-12-21)

Scope: visual skin only. No API, data shape, status, pricing, permission or route changes.

## Repo note
The brief names `printy_ui` paths (`UiCard.vue`, `design/Button.vue`, `design/Stat.vue`, `job/JobTicket.vue`, `job/JobRow.vue`, admin Table/Sheet). None of these exist in this prototype (`printy_remake`). The styling was applied through the shared primitives that do exist: `main.css` classes (`.app-surface`, `.btn`, `.btn-primary`, `.btn-secondary`, `.field`, `.status`, `.mini-label`, `.label`, `.divider`) and `AppShell.vue`, `ConfirmationDialog.vue`, `JobRow.vue`. Per earlier audit constraints, `printy_ui` was not inspected.

## What changed
- Tokens (`:root` in `main.css`): card stock `#FDFBF4`, paper `#F6F4EE`/`#ECE8DE`, ink `#1C1814`, ink-2 `#565043`, ink-3 `#8B857A`, hairline `rgb(28 24 20 / .14)`, strong line `rgb(28 24 20 / .32)`, paper shadow (inset highlight + contact + ambient), sheet shadow.
- Cards (`.app-surface`): card-stock fill, 1px hairline, 16px radius, layered paper shadow, CSS-only grain (`radial-gradient` dots, 3px tile, low opacity, behind content via `z-index:-1`). Interactive cards (`a`/`button.app-surface`) lift 1px on hover and press down 1px on active.
- Primary button: Accent Orange `#F06A4B` → Printy Orange `#E54725` gradient, 1.5px accent border, 12px radius, 44px minimum height, pressed state `translateY(1px) scale(.98)` with a tighter shadow, deep-orange focus ring.
- Secondary button: card-stock plate with strong hairline, clearly subordinate to primary.
- Inputs (`.field`): inset paper well (`#FBF9F3`, inner top shadow, hairline, 12px radius), ink-3 placeholder, accent focus ring.
- Labels and mini-labels: stamped uppercase ink-2 with letter-spacing.
- Status chips (`.status`): rubber-stamp rectangles (6px radius, 1px border in the semantic colour, uppercase, inner highlight). Semantic colours kept: green, amber, red, neutral, blue. Status is also conveyed by text, not colour alone.
- Navigation (`AppShell.vue`): active item uses `.nav-tab-active`, a pressed paper index tab with an inset shadow and an accent-orange left edge. Inactive items unchanged.
- Job rows (`JobRow.vue`): hairline ledger separators, warm hover.
- Dialog (`ConfirmationDialog.vue`): `.paper-sheet` card, heavier ambient shadow, slight backdrop blur. Escape and focus logic unchanged.
- Motion: 180ms ease-out for hover and press. `prefers-reduced-motion` disables transforms and transitions for cards and buttons.
- `.perforation` utility added for ticket-stub dividers (not yet used on any screen).

## Not done (named in the brief, not present here)
- `UiCard`, `design/Button`, `design/Stat`, `JobTicket` and an admin Table/Sheet component do not exist. Ticket notches and perforations are not applied because there is no ticket component.
- Stat cards get the paper plate through `.app-surface`, but no embossed well behind the number. Attention pins are not restyled.
- Checkbox styling is not changed.
- Tabular numerals: `.tabular-nums` class is defined but not applied to money fields.
- Aglet Sans is not loaded; the font awaits the user's upload (Inter fallback).
- Sheet grabber omitted: the confirm dialog is centred, not a bottom sheet.
- Bottom/top mobile nav was not restyled beyond the shared active tab.

## Verification
- `yarn -s typecheck`: exit 0.
- `yarn -s build`: exit 0.
- Test suites: lifecycle 48/48, access 47/47, session 31/31, calculator 18/18, manager-estimate 12/12, store 6/6. All pass.
- Browser (`/tmp/audit-tools/paper-check.mjs`, evidence in `docs/audit/paper-press-evidence/`): 16/16 PASS, 0 console issues.
  - Buyer, manager, printer and admin at 1366px desktop and 360px mobile: no horizontal overflow; `.app-surface` computes to `rgb(253,251,244)` with 16px radius.
- Screenshots reviewed: buyer desktop (cards, stamped chips, pressed nav tab), manager 360px (cards, primary button).

## Known issues (not fixed here)
- On the 360px manager view, the role selector shows "Manag" truncated. Likely pre-existing; not changed.
- Reduced-motion behaviour was verified by CSS rules only, not by a browser run.
- Touch-target sizes were not measured for every control.
- Contrast was not measured with a tool; the new text colours follow the brief's tokens.
