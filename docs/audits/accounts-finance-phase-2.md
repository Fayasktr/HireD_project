# Accounts & Finance Phase 2

Scope reviewed from [agent.md](../../agent.md), sections 4.1, 4.2, 4.5–4.7 and 4.10–4.12. The PRD is Draft v2 and requires business sign-off on its proposed decisions.

| PRD | Existing workflow | Implementation in this change |
| --- | --- | --- |
| FR-102–104, FR-1102 | Staff role guards, approval requests for controlled chart and credit edits, and audited client trip amount edits | Statement approval records follow the finance role and partner-region scope. |
| FR-201–205 | Staff region assignments and partner region assignments | Draft generation, statement details, line items, exports, verification and payment recording enforce partner-region access. Monthly statements continue to consolidate partner trips across regions. |
| FR-501–706 | Driver payout charts, payout snapshots, wallet and driver settlement workflows | Statement changes use the existing company ledger posting and preserve the separation between client billing and driver payout. |
| FR-1001–1010 | Client charts, company credit limits and history, and a company-level adjustments workflow for partial payments, credit notes and refunds | Published statements post the company charge through either verification entry point. |
| FR-805, FR-1106, FR-1201 | Separate B2B statement and B2C trip billing screens | Monthly statements select B2B trips. B2C invoices require trip closure and approval of back-dated trips. Repeat invoice requests retain the original issue timestamp. |
| FR-1202–1204 | Statement sign-off, independent verification, publication and portal sharing | The Invoices and Approvals desks use the same verifier. A creator or first signer cannot act as checker. Publication, approval and ledger posting commit together. |

## Initial follow-up plan

1. Reconcile the amount displayed to partners with the amount accepted for UTR settlement. The statement presentation can include expenses in the displayed total while settlement and the company ledger currently use the trip subtotal. Confirm which expense statuses are billable and how company-level adjustments should apply to individual statements.
2. Confirm pricing history rules before changing issued B2C invoices or B2B fallback pricing. B2C invoice views still calculate from the current package, and B2B fallback pricing uses the active chart when a trip lacks a saved fare. Define how to handle older records whose original pricing inputs are unavailable, and confirm whether individual B2C invoices also require a checker.
3. Review already-published statements for missing charges from the former Approvals Desk path before authorizing ledger reconciliation.
4. Verify FR-102 and FR-104 across the remaining Finance routes. Staff chart and credit read routes still accept the general staff role group. Confirm the intended chart, credit and approval visibility for each role and enforce it at the API.
5. Obtain Accounts, Operations and HR sign-off on the remaining PRD decisions, including settlement cadence and method, the 15 km and above band, discrepancy and outsourced approval thresholds, and B2C package and waiting values.

## Settlement follow-up

New B2B statements store their invoice total at draft creation. The total uses trip charges and approved expenses. Each bank receipt has a distinct UTR and posts its own company-ledger credit. The statement stays published until receipts cover the total. Existing published and paid statements keep the freight subtotal as their settlement basis for compatibility with existing ledger entries. Reconcile discrepancies with previously shared PDFs or emails before correcting older statements.

New B2C invoices store the values shown at first issue. Older invoices retain their issue timestamp and can still use current pricing when the original values are unavailable.

The read-only ledger audit on the configured database found 159 missing charges across 164 positive-value published or paid statements. Run `node --import tsx scripts/audit-statement-ledger.ts` from `backend` to refresh the count. Review those statements before approving any backfill.

## Statement adjustments and financial access

Accounts can record a credit note or a completed bank refund from the statement detail drawer. A credit note reduces the outstanding balance and restores company credit for the unpaid freight portion. A refund records the outgoing bank transfer and a matching invoice reduction. It is capped at receipts minus prior refunds, so it neither reopens the balance nor restores freight credit twice. Both operations use a required reference and post to the immutable company ledger. This flow records a refund after it was transferred.

Company credit data is Finance-only and requires a region shared with the partner, with Super Admin access across regions. HR can read charts and propose permitted changes. Operations can read charts with an explicit price grant. Related company approvals respect those role and region checks.
