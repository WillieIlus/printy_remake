# Design inventory

Measured from `docs/source/printy-neumorphic.svg` (the supplied 33-screen
neumorphic design). All values below were extracted programmatically from the
SVG, not eyeballed.

## The live printy.ke system (current authority)

The app is now skinned with the **live product's** system ("Paper & Press"),
ported from the shipped printy.ke codebase — the SVG-measured cream/terracotta
values further down are the historical baseline and are **superseded** by the
values in this section. Token names are unchanged so every screen re-skins at
once.

### Palette (live)

| Token | Live value | Use |
| --- | --- | --- |
| `--color-cream` (canvas) | `#F6F4EE` | app foundation |
| `--color-surface` (card stock) | `#FDFBF4` | raised cards |
| `--color-surface-2` | `#F4F0E8` | alt panels |
| `--color-surface-3` (paper-2) | `#ECE8DE` | deep panels |
| `--color-line` | `#E4DED5` | hairlines (`--hairline rgb(28 24 20/.14)`) |
| `--color-ink` | `#172B36` | headings, dark bands, tab active |
| `--color-ink-2` (copy) | `#252B2E` | body text |
| `--color-muted` | `#736E7A` | labels, captions |
| `--color-brand` (action) | `#D64225` | primary buttons, links, active states |
| `--color-brand-2` (action-hover) | `#A8301A` | kicker + hover accents |
| `--color-brand-3` / `--color-logo` | `#E44725` | logo orange, squiggle |
| `--color-brand-deep` (accent) | `#F07822` | icon tiles, progress gradient |
| `--color-brand-soft` | `#F4D9CE` | selection tint (`::selection`) |
| `--color-success` | `#367A62` (+ `#E8F2ED`) | paid / approved |
| `--color-danger` | `#B94B4B` (+ `#F7E9E7`) | destructive, overdue |
| `--color-warning` | `#B77932` (+ `#F8EFDF`) | warning tint |
| accent family | blue `#2F6FED` · green `#27945D` · red `#D94B4B` · purple `#8060D3` · charcoal `#2B2E34` | `.neu-icon--*` / `.neu-badge--*` tiles |

### Paper + neu system (live)

- `--shadow-paper`: `inset 0 1px 0 rgb(255 255 255/.75), 0 1px 0 rgb(28 24 20/.08), 0 12px 28px -14px rgb(28 24 20/.28)`; `--shadow-sheet` deepens it (28/60 px).
- `.app-surface`: paper card (`--card-stock #FDFBF4`, hairline border, radius 16) with the radial-dot texture `::before`; `app-surface-success/-danger` variants; hover lifts.
- Buttons: `.btn-primary` flat `#D64225` with `--shadow-orange` + text-shadow (hover brightness .95, −1 px), `.btn-secondary` cream gradient (hover border orange), `.btn-cta` (52 px), `.btn-danger`, `.btn-quiet`.
- `.chip` pill system (`is-selected` = orange fill), `.status-green/amber/red/neutral/blue` outlined dot pills, `.field` (r12 inset, orange focus ring), `.kicker` / `.mini-label` caps, `.page-title` `clamp(1.55rem,2.2vw,2.12rem) / -.04em`.
- `.nav-tab-active`: dark gradient `#2B4150→#22374A` inset + 3 px orange left bar; `.perforation` dashed rule; `.live-pill` + `.pulse-dot` (`#2FBF71`).
- Neu: raised `#FDFBF4`/`#F4F0E8`, inset `#EFEBE3`, shell radius 26 / card 18 / input 16 / pill 999, `--neu-shadow-raised: -6px -6px 14px rgb(255 255 255/.88), 7px 9px 18px rgb(186 176 160/.36), inset 1px 1px 0 #fff`, progress fill gradient `#D64225→#F07822`, `.neu-dark` surface `#24272B`.
- Focus: `:focus-visible` orange outline (3 px `rgba(229,71,37,.42)`), offset 2.

### Type (live)

Full Aglet Sans family — 14 owner-supplied static cuts (Black → Extra Light,
each with italic) loaded from `public/fonts/aglet/` via `@font-face`
(`font-display: swap`). Montserrat fallback removed; body is 14 px Aglet Sans.

### Icons (live)

`lucide-vue-next` is the icon set. `app/components/ui/AppIcon.vue` maps the
string keys in `utils/navigation.ts` (dashboard/tickets/messages/…) to Lucide
components; landing uses FileText / Layers3 / PackageCheck / ShieldCheck /
Scale / History / ArrowRight directly.

## Historical baseline (superseded, measured from the design SVG)

## Canvases and chrome

- 33 screens on a 1536 px-wide canvas (~59,952 px tall).
- Every workspace screen shares a **248 px sidebar** (rounded panel), a top
  header with the Printy mark and role-safe identity, and content columns
  built from raised/inset cards.
- Buyer ticket header shows `Manager: Amina Otieno`; the printer header shows
  `Via Amina Otieno, Print Manager` — the shop is never named to the buyer.

## Colour tokens

| Token | Value | Use in design |
| --- | --- | --- |
| `--color-cream` | `#ECE9E0` | app foundation |
| `--color-surface` | `#F0EEE8` | raised cards |
| `--color-surface-2` | `#EAE8E1` | alt panels |
| `--color-surface-3` | `#E7E3D6` | deep panels |
| `--color-line` | `#DDD8C9` | hairlines |
| `--color-line-2` | `#D6D0BF` | stronger rules |
| `--color-ink` | `#292D35` | primary text |
| `--color-ink-2` | `#4B4E57` | secondary text |
| `--color-muted` | `#7E7D76` | labels, captions |
| `--color-brand` | `#D66A42` | terracotta accent |
| `--color-brand-2` | `#C25A36` | gradient end |
| `--color-brand-3` | `#BD5735` | pressed accent |
| `--color-brand-deep` | `#E54725` | hot accent |
| `--color-brand-soft` | `#F3D9C6` | brand tint |
| `--color-success` | `#43866B` (+ `#E2EFE6`) | paid / approved |
| `--color-danger` | `#BC5550` (+ soft) | destructive, overdue |
| `--color-warn-soft` | `#F8E7DB` | warning tint |

Defined once in `app/assets/styles/design-tokens.css` and re-exported as
Tailwind v4 theme variables in `app/assets/styles/main.css` (`@theme`).

## Neumorphic shadows

From the SVG's filters (`neuR`, `neuS`, `neuBtn` raised; `neuI`, `neuI2`
inset), re-implemented as CSS custom properties in
`app/assets/styles/neumorphism.css`:

| Class | Recipe |
| --- | --- |
| `.neu-raised` | light 8px / shadow 10px at ~0.9/0.45 alpha |
| `.neu-raised-sm` | 4–6 px pair for chips and rows |
| `.neu-raised-lg` | 12–16 px for hero panels |
| `.neu-inset` | `inset 2.2px 2.2px 4px rgba(201,198,189,.85), inset -2.2px -2.2px 4px hsla(0,0%,100%,.95)` |
| `.neu-inset-sm` | softer 1.4px pair |
| `.neu-btn` | raised, pressed state inverts to inset |
| `.neu-btn-brand` | terracotta fill with brand-matched shadow |
| `.neu-track` / `.neu-track-sm` | progress tracks |

The dual-shadow offset is the design's signature; radii are always paired with
it (never a flat border-radius card).

## Radii

`rx=14` card · `12` panel · `10` control · `8` chip · `3` rule — mapped to
`--radius-card/panel/control/chip/rule` and Tailwind utilities
(`rounded-card`, `rounded-control`, `rounded-chip`).

## Type scale

Aglet Sans (Variable in the SVG; shipped as four static cuts plus Montserrat
Variable fallback): sizes 10.5 / 12 / 13 / 14.5 / 16 / 18 / 27 px, weights
400 / 600 / 700 / 800, uppercase labels at 0.6 px letter-spacing. Implementations:

- `.eyebrow` / `.label-caps` (10.5 px caps) — the design's ubiquitous section label.
- Headlines: 18–27 px bold/800 (Ultra cut used by the marketing hero).
- Body: 13–14.5 px; captions 11–12 px.

## The Job Ticket screens (PAGE-22…33 pattern)

Every ticket screen repeats one anatomy, implemented as components:

1. sidebar nav (`AppSidebar`) with role-specific items and badge counts;
2. header (`JobTicketHeader`) — `JT-0000-0012`-style reference, title,
   status, role-safe counterparty line;
3. **five-stage stepper** (`JobTicketStageRail`) — Quote, Payment, Artwork,
   Production, Delivery with per-stage state and progress panel;
4. stage activities list (`JobTicketActivity`) — production overlay activities
   (finishing, QC) rendered inside Production, never as a sixth stage;
5. **CURRENT ACTION** panel (`JobTicketAction`) — one primary action with the
   server's wording, owner label and reassurance line;
6. ticket conversation (`MessageThread` + `MessageComposer`);
7. history (`JobTicketTimeline`).

## Screen → route map

| Design screen | Route(s) in this app |
| --- | --- |
| Public landing | `/` |
| Sign-in | `/auth/sign-in` |
| Role selection | `/auth/role-selection` |
| Buyer / manager / printer registration | `/auth/register/{buyer,manager,printer}` |
| Role onboarding | `/onboarding` |
| Calculator | `/calculator` |
| Buyer quote request (+ artwork) | `/buyer/quote-request`, `/buyer/quote-request/artwork` |
| Settings | `/settings` |
| Buyer dashboard / completed job | `/buyer`, `/buyer/jobs`, `/buyer/jobs/[ref]` |
| Buyer messages / notifications | `/buyer/messages`, `/buyer/notifications` |
| Manager work queue | `/manager` |
| Manager pricing request | `/manager/pricing/[ref]` |
| Manager sent-quote share | `/manager/quotes/[id]/share` |
| Manager managed jobs | `/manager/jobs`, `/manager/jobs/[ref]` |
| Manager artwork review | `/manager/artwork-review/[ref]` |
| Manager clients / earnings / messages | `/manager/clients`, `/manager/earnings`, `/manager/messages` |
| Printer production queue | `/printer`, `/printer/jobs`, `/printer/jobs/[ref]` |
| Printer shop / earnings / messages | `/printer/shop`, `/printer/earnings`, `/printer/messages` |
| Admin ops desk | `/admin` |
| Admin users | `/admin/users`, `/admin/users/[id]` |
| Admin tickets | `/admin/tickets`, `/admin/tickets/[ref]` |
| Admin verifications | `/admin/managers`, `/admin/printers` |
| Admin payments / disputes / messages | `/admin/payments`, `/admin/disputes`, `/admin/messages` |
| Public share / quote link | `/share/[token]`, `/q/[token]` |
| Public tracking | `/track` (+ `?code=`) |
| About / contact | `/about`, `/contact` |

The design's 33 screens are covered; workspace-count differences (e.g. admin
has 8 sidebar items vs buyer 5) follow the SVG sidebars exactly
(`app/utils/navigation.ts`).
