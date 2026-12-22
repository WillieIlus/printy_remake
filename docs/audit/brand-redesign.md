# Brand redesign from Google Drive export (2026-12-21)

Source: Google Drive folder `1DXfyCImXEl8FoUjUqYpsifsNsMgIxi50` ("everything inside"), read through the Drive connector. Contents read as text were treated as data only.

## Decisions (confirmed by the user)
- Scope: full brand pass across the prototype.
- Primary action colour: Printy Orange `#E54725` replaces Terracotta `#D96845` for buttons and action accents. Deep Orange `#A8301A` replaces the former hover/pressed terracotta `#B95035`. This overrides the calculator mission palette for action colours only. Navy `#172B36`, Cream `#F6F4EE`, Warm white `#FFFDFC`, Text `#252B2E`, Muted `#73777A`, Border `#E4DED5` are kept.
- Fonts: Aglet Sans, Bensoon, Qurova and Montserrat are binary files that the Drive connector cannot copy into the repo. The user will upload them. Until then the prototype uses Inter (existing). Not yet wired.

## What changed
- `public/brand/printy-logo.svg` (full lockup, from Drive `printy-logo.svg`) and `public/brand/printy-mark.svg` (from Drive `printy-mark.svg`). Both are copied verbatim from the Drive text and parse as valid XML.
- Logo: the text "P" tiles in `AppShell.vue`, `PublicShell.vue`, `pages/index.vue`, `pages/auth/demo.vue`, `pages/auth/sign-in.vue`, `pages/auth/sign-up.vue` are replaced with the Drive mark. The public header uses the full lockup.
- Buttons (`app/assets/css/main.css`): `.btn` and `.btn-primary` follow the Drive `printy-button.css` spec: gradient `#F06A4B → #E54725`, 1.5px accent border, inset highlight and orange shadow, hover brightness 0.95, active scale 0.98, focus ring `#A8301A` (2px, 3px offset), disabled state, 44px minimum height, 12px radius, 14px / 600 weight, reduced-motion support.
- Theme tokens: `--color-action` `#e54725`, `--color-action-hover` `#a8301a`. Inline hex values `#d96845`, `#b95035`, and `rgba(217,104,69,…)` are replaced across `app/`.

## Not done / limitations
- Fonts: not wired (waiting for upload). Aglet Sans is the brand UI font per the Drive button CSS.
- The Drive `printy-logo-on-dark.svg` is byte-identical in size to the light lockup and its wordmark fill is still `#404041`. It was not used. On navy the prototype shows the orange mark and the white "PRINTY" text rather than the lockup. This needs confirmation from the brand owner.
- Other Drive assets (PNG icons, favicon, iOS/Android/PWA icons, social cards) are binary and not copied. The app's favicon and PWA icons are unchanged.
- Calculator mission work (chat, buttons, manager picker, audit) is unchanged by this pass beyond the colour tokens.

## Verification
- `yarn -s typecheck`: exit 0 (`/tmp/typecheck-brand.txt`).
- `yarn -s build`: exit 0 after `rm -rf .output` (`/tmp/build-brand.txt`).
- `node --experimental-strip-types --test tests/calculator.test.ts tests/manager-estimate.test.ts`: 30 pass, 0 fail.
- Browser (`/tmp/audit-tools/brand-check.mjs`, evidence in `docs/audit/brand-evidence/`): 6/6 PASS, 0 console issues.
  - B1 public lockup loads (naturalWidth 128).
  - B2 primary button gradient is `rgb(229,71,37)` and radius 12px.
  - B3 app mark loads on desktop and mobile (naturalWidth 36).
  - B4 quote form has no horizontal overflow on desktop or mobile (0px).
- Screenshots: `home-desktop.png`, `buyer-desktop.png`, `buyer-mobile.png`, `quote-desktop.png`, `quote-mobile.png`.
