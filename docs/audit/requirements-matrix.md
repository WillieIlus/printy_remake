# Requirements matrix

Status key: **Met** (verified in browser or code as described), **Partially met**, **Not met**, **Not verifiable** (brief wording needed), **Not applicable**.

| # | Requirement (paraphrased from audit prompt) | Status | Evidence | Findings |
|---|---|---|---|---|
| R1 | Six canonical stages: Quote → Artwork → Payment → Production → Quality Check → Delivery | Met | Stage indicator shows "n of 6" consistently across buyer, manager, admin (A, B, C, D runs). Model in `app/utils/lifecycle.ts` | — |
| R2 | Stage transitions follow the business rules | Partially met | Browser: happy path and failed payment, QC failure, failed delivery behave correctly. Service: S1–S15, 9 mismatches | F-01, F-02, F-03, F-09, F-10 |
| R3 | Quote request from buyer: product, quantity, delivery location, notes, manager | Met | Browser A–D created requests | F-19 (no auth) |
| R4 | Quote request form validation: quantity 1–100000, location 3–160 chars, notes ≤600 | Partially met | UI attributes present (`min`, `max`, `maxlength`). Store checks quantity ≥1 and non-empty location, not upper bound | — |
| R5 | Manager prepares and sends a quote | Met | B–G flows: "Revised quotation sent" | F-04, F-11, F-12 |
| R6 | Price calculated from specification (calculator) | **Not met** | No calculator exists. Totals are typed | F-04, F-13 |
| R7 | Buyer accepts or declines a quote | Met | "Accepted" in A–D | F-07 |
| R8 | Artwork upload, versioning, manager review, correction loop | Partially met | Versioning, correction and resubmission work (C). Approval without a new version is allowed. File name not preserved | F-02, F-15 |
| R9 | Simulated payment: initiate, confirm, fail, retry, timeout | Met | B: fail, retry, confirm; production blocked while failed | F-03, F-05 |
| R10 | Payment outcome must be provider-confirmed before production | Met (simulated) | Assignment blocked until confirmed (B). Simulation labelled "No transaction occurred" | F-28 |
| R11 | Manager assigns a production partner; partner accepts or declines | Met | A, D | F-09 |
| R12 | Production progress updates and delays | Met | A, E | F-10 |
| R13 | Quality check pass, fail, rework, reinspection | Met | F | F-20 |
| R14 | Delivery: dispatch, handover, failed handover, reschedule, receipt | Partially met | A, G met. Completion without dispatch allowed | F-01 |
| R15 | Buyer sees no printer or shop identity | Met for shop and printer names | H, D | F-06, F-08, F-14 |
| R16 | Buyer sees no internal economics | Met in UI | H: buyer view has no cost split | F-14 |
| R17 | Printer does not see buyer contact or internal pricing | Partially met | H: no pricing, no buyer phone. Buyer name not shown, but uploader name and delivery area are | F-08 |
| R18 | Buyer copy is customer-facing (no internal next-action text) | Not met | "Select another production partner" shown to buyer | F-06 |
| R19 | Public product page offers quotation request | Met | "Request a quotation" links | F-04 |
| R20 | Honest demo labelling (no real transactions, fictional records) | Met | "Independent prototype · All records are fictional"; "No transaction occurred" | — |
| R21 | Consistent currency display | Partially met | "KES" and "Ksh" both used | F-25 |
| R22 | Buyer registration with a Kenyan mobile number | Not met for valid numbers | Sign-up rejects `+254 712 345 678` | F-05 |
| R23 | Build and type safety | Met | `yarn typecheck` exit 0; `yarn build` exit 0 | F-16, F-27 |
| R24 | Data integrity across seed fixture | Partially met | No duplicate IDs or dangling references. Contradictory job states and future-dated records | F-17, F-18 |
| R25 | Six-stage model vs backend five-stage model | Not applicable | Product-brief choice; backend uses five canonical stages | — |
