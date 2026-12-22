# Calculator controls: mapping to the reference

Reference: `/tmp/arena-coding-uploads/printy-calculator.html`. The calculator screenshot named in the brief was not in the uploads, so the product grid follows the written description (three rectangular cards per row on desktop, orange border and warm background when selected). Re-check it against the screenshot if you send it.

| Control | Design | Implementation |
|---|---|---|
| Product | Rectangular card (not a pill) | `.product-card` in `main.css`, real `<button aria-pressed>`, 3 columns on desktop, 2 on mobile |
| Size | `.chip` | `.chip`, `aria-pressed`, one selected at a time |
| Preferred paper | `.chip` | same |
| Printing sides | `.chip` | same |
| Quantity presets | `.chip` | 100, 250, 500, 1,000; selected when they match the quantity |
| Quantity step | `.qty-key` and `.quantity-field` | +/− step by 50, minimum 1, maximum 100,000 |
| Colour | Not applicable | Fixed to full colour in the data; shown as text, not a control |
| Finishing | Not applicable | The app has no finishing options; not invented |
| Turnaround | `.speed-card` | Not applied: the app has no turnaround choice (the calculator lists "faster turnaround" only as an excluded item) |
| Main action | `.btn.primary` | `.btn-primary` (values match the reference; the calculator CTA is 52px via `.btn-cta`) |
| Secondary action | `.btn.outline` | `.btn-secondary` (same values) |

Disabled chips, product cards and stepper keys use the same appearance and are disabled while the form is busy.

Verification: `docs/audit/calculator-controls-evidence/verify-calc-controls.mjs` ran against the production build with 24 checks, all passing, and no console errors. Screenshots are in the same folder: desktop and mobile renders, and the reference chip row for comparison.

Not covered: the rendered text in the reference uses a fallback font, so the chip labels differ slightly in face (both use the app's font stack). The old `/tmp/audit-tools/calc-buttons.mjs` checks the previous `border-action` styling and is out of date.
