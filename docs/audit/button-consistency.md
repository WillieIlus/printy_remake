# Button consistency: rounded, shadowed, hover (2026-12-21)

## Why some buttons were square
1. **Root cause:** `.btn` used `border-radius: var(--radius-btn)`, but `--radius-btn` was never defined in the app stylesheet (it only existed in the Drive CSS, which was not copied). Every `.btn` therefore had a radius of 0. Buttons with an explicit radius (for example the 14px CTA) looked round, and the rest looked square.
2. **Other square buttons:** plain `<button>` elements without a shared class: the sidebar Sign out, the dismiss and close icons, the demo-controls close, and the notification rows. Icon buttons used `rounded-md` (6px), which is not the shared radius.
3. **Flat variants:** `.btn-quiet` and `.btn-danger` had no shadow, and the home page's dark "Explore the prototype" button had no shadow.

## Fixes
- `--radius-btn: 0.75rem` defined in `:root` (`main.css`). Global `button, [role="button"]` radius fallback.
- `.btn-quiet` and `.btn-danger` now use raised paper shadows, with hover lift and pressed states.
- `.btn-icon`: 44px square raised icon button (replaces `rounded-md` icon buttons in `AppShell.vue`).
- `.raised-row`: raised full-width row used as a button (notification list in `ActivityPage.vue`).
- Sign out is now `.btn btn-secondary`. The dismiss, close and demo controls use the shared button classes.
- Home "Explore the prototype": raised shadow (`[box-shadow:var(--shadow-raised)]`).
- Responsive display: `.btn` sets `display`, which had overridden Tailwind's `hidden`, `lg:hidden` and `sm:inline-flex`. Explicit rules now restore them (`.btn.hidden`, `.btn.lg\:hidden`, `.btn.sm\:inline-flex`).

## Verification
- `yarn -s typecheck`: exit 0. `yarn -s build`: exit 0.
- Test suites: lifecycle 48/48, access 47/47, session 31/31, calculator 18/18, manager-estimate 12/12, store 6/6.
- Browser `round-check.mjs` (evidence `docs/audit/button-consistency-evidence/`): every visible enabled button has radius ≥ 11px and a box-shadow, on the public home, buyer overview, quote form, messages and notifications, at 1366px and 360px. 10/10 PASS, 0 console issues.
- Browser `display-check.mjs`: mobile menu button shows only below 1024px; home "Sign in" hidden on mobile. 4/4 PASS.

## Known limits
- Form controls (selects, inputs) are not buttons and keep their `.field` styling (12px radius, inset shadow).
- Sidebar navigation items are links, not buttons, and keep their existing flat style.
