# Design-to-component map

How each element of the supplied design maps to tokens, CSS and Vue
components. Paths are relative to `printy_nuxt/app/`.

## Tokens

| Design element | Implementation |
| --- | --- |
| Cream foundation `#ECE9E0` | `assets/styles/design-tokens.css` → `--color-cream`; Tailwind `bg-cream` |
| Raised card surfaces | `assets/styles/neumorphism.css` `.neu-raised(-sm/-lg)` on `components/ui/RaisedSurface.vue` |
| Inset fields/tracks | `.neu-inset(-sm)` on `components/ui/InsetSurface.vue`, inputs, progress tracks |
| Buttons | `components/ui/BaseButton.vue` — variants `brand` (`.neu-btn-brand`), `ghost` (`.neu-btn`), `danger`; sizes; `block` |
| Radii 14/12/10/8/3 | `--radius-*` tokens → `rounded-card`, `rounded-panel`, `rounded-control`, `rounded-chip` |
| 10.5 px caps labels | `.label-caps` / `.eyebrow` in `assets/styles/main.css` |
| Aglet Sans + Montserrat fallback | `@font-face` in `assets/styles/main.css` from `public/fonts/`, `--font-sans` |
| Terracotta gradient `#DE7A4E→#C25A36` | `--gradient-brand` token used by brand CTAs and the landing hero |
| Status colours | `components/shared/StatusBadge.vue` (per-status tone map), `BaseBadge` tones `neutral|brand|success|danger|warning|ink` |

## UI primitives (`components/ui/`)

`BaseAvatar`, `BaseBadge`, `BaseButton`, `BaseCard`, `BaseDialog`→`BaseModal`,
`BaseDropdown` (window-level outside-click listener), `BaseEmptyState`,
`BaseErrorState`, `BaseInput`, `BaseSelect`, `BaseSkeleton`, `BaseToastHost`,
`BaseTooltip`, `InsetSurface`, `RaisedSurface`, `SectionTitle`, `StatTile`,
`ToggleSwitch`, `SearchInput`… — all Composition API `<script setup lang="ts">`,
all neumorphic by default.

## Job Ticket anatomy → components

| Design element | Component | Notes |
| --- | --- | --- |
| Sidebar per role | `components/shared/AppSidebar.vue` + `utils/navigation.ts` | buyer 5 / manager 6 / printer 6 / admin 8 items, badge counts |
| Top header | `components/shared/AppHeader.vue` | mark + role-safe identity |
| `JT-0000-0012` reference block | `components/job-ticket/JobTicketHeader.vue` | `context="buyer|manager|printer|admin"` changes the counterparty line (`Manager: Amina Otieno` vs `Via …, Print Manager`) |
| Five-stage stepper + progress panel | `components/job-ticket/JobTicketStageRail.vue` | renders `ticket.stages` from the server; states `not_started/in_progress/complete/blocked` |
| Stage activities | `components/job-ticket/JobTicketActivity.vue` | finishing + QC live inside Production |
| CURRENT ACTION panel | `components/job-ticket/JobTicketAction.vue` | server label, actor, disabled `none` state, reassurance |
| Ticket conversation | `components/messaging/MessageThread.vue`, `MessageComposer.vue` | federated thread items (message/stage event/file/payment/note) |
| History list | `components/job-ticket/JobTicketTimeline.vue` | timeline rows with actor + stage |
| Ticket card (dashboards) | `components/job-ticket/JobTicketCard.vue` | reference, title, stage chip, next action |
| Quote panel | `components/shared/PriceBreakdown.vue` | `revealInternal` gates shop cost / markup / Printy fee to manager+admin only |
| Artwork versions | `components/artwork/ArtworkVersionHistory.vue`, `ArtworkUploader.vue`, `FileAttachment.vue` | append-only versions, download links |
| Delivery | `components/artwork/DeliveryTracker.vue` | dispatched → delivered; handover code entry is buyer-only and never displayed |
| Payment | `pages/buyer/jobs/[ref]` panel | STK push + status; copy states a prompt ≠ payment |
| Data tables | `components/shared/DataTable.vue`, `Pagination.vue`, `SearchBar.vue` | admin/manager lists |
| Destructive confirmations | `components/shared/ConfirmationDialog.vue` | `require-reason` for audited admin actions |
| User/shop cards | `components/shared/UserCard.vue`, `ManagerCard.vue`, `PrinterCard.vue` | identity-safe summaries |
| Notifications | `components/shared/NotificationList.vue` | server-rendered title/body/action |

## Route → screen coverage

See the table at the end of `docs/design-inventory.md` — all 33 design screens
map 1:1 to routes, plus the admin detail pages implied by the ops desk
(`/admin/users/[id]`, `/admin/tickets/[ref]`) and legal/support stubs
(`/about`, `/contact`) present in the landing design.

## Layouts

| Layout | Screens |
| --- | --- |
| `layouts/default.vue` | landing, calculator, about/contact, share, q, track |
| `layouts/auth.vue` | sign-in, register, forgot/reset, role-selection |
| `layouts/app.vue` | every workspace page (sidebar + header shell) |

## Behaviours pinned by the design's copy

- "One action at a time" — only the server's current action is actionable.
- "A declaration is not an upload" — artwork declaration never creates a file.
- "An STK prompt is not a payment" — payment copy until `paid` arrives.
- "The handover code is shown only at handover and never printed on the label" —
  the code is typed by the buyer and never rendered from the API.
- Manager pricing copy states shop identity/prices are manager-only.
