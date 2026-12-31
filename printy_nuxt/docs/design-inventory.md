# Design inventory

Measured from `docs/source/printy-neumorphic.svg` (the supplied 33-screen
neumorphic design). All values below were extracted programmatically from the
SVG, not eyeballed.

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
