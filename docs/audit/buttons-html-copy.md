# Buttons copied from printy-calculator.html (2026-12-21)

Source: `/tmp/arena-coding-uploads/printy-calculator.html` (button rules at its `.btn`, `.btn.primary`, `.btn.outline`, `.cta`).

## Copied
- `.btn-primary` (was `.btn.primary`): orange gradient `#F06A4B → #E54725`, 1.5px accent border, `--shadow-orange`, white label with the HTML's text shadow. Hover: brightness 0.95 and 1px lift. Active: 1px down, scale 0.99, `--shadow-orange-pressed`.
- `.btn-secondary` (was `.btn.outline`): paper gradient `#FFFDF8 → #F1EADB`, strong hairline, raised shadow. Hover: orange border and deep-orange label, 1px lift. Active: `--shadow-pressed`.
- `.btn-cta` (new, was `.cta`): 52px minimum height, 15px label, 14px radius. Applied to the calculator's "Send quote request" button.
- Shadow tokens (`--shadow-raised`, `--shadow-raised-strong`, `--shadow-inset`, `--shadow-pressed`, `--shadow-orange`, `--shadow-orange-pressed`) added in `main.css`, exactly as in the brief.
- Focus-visible: 2px Deep Orange outline, 3px offset (unchanged).

## Deliberate differences
- Base `.btn` keeps `min-height: 44px` (touch target rule). The HTML's `.btn.outline` used 40px.
- Not copied: `width: 100%` on `.btn`. Full width is applied only where a layout needs it (the CTA and manager card buttons).
- Removed the old 640px rule that forced `.btn` to 44px, because it overrode the 52px CTA height on mobile.

## Scope
- Only buttons were copied, as requested. The chips, quantity keys, speed cards, upload button and price panel from the brief were not changed in this turn.

## Verification
- `yarn -s typecheck`: exit 0.
- `yarn -s build`: exit 0.
- Test suites: lifecycle 48/48, access 47/47, session 31/31, calculator 18/18, manager-estimate 12/12, store 6/6.
- Browser (`/tmp/audit-tools/btn-check.mjs`, evidence `docs/audit/buttons-html-evidence/`): 6/6 PASS, 0 console issues.
  - CTA: orange shadow, gradient, 52px tall, 14px radius at desktop and 360px.
  - Secondary button: raised paper gradient with inset highlight.
  - No horizontal overflow at 1366px or 360px.
