/**
 * Automated test suite verifying the redesigned September Invoices Page:
 * - Color palette: Royal Violet brand styling (#6F2794 / #6B21A8)
 * - Compact & narrow responsive stats cards
 * - Header/subtext removed; starts directly with stats cards
 * - September-only dummy data with agreed amount & separated driver expenses (toll, parking, other)
 * - Reconciled trips pop-up modal
 * - Download Tax Invoice with HireD logo at the top
 * - Monthly invoice total at the bottom
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const portalRoot = path.resolve(__dirname, '..');

const cssPath = path.join(portalRoot, 'src/components/invoices/invoices.css');
const dataPath = path.join(portalRoot, 'src/components/invoices/invoicesData.ts');
const viewPath = path.join(portalRoot, 'src/components/invoices/InvoicesView.tsx');
const kpiPath = path.join(portalRoot, 'src/components/invoices/InvoicesKpiCards.tsx');
const modalPath = path.join(portalRoot, 'src/components/invoices/StatementTripsModal.tsx');
const downloaderPath = path.join(portalRoot, 'src/components/invoices/invoiceDownloader.ts');
const cardPath = path.join(portalRoot, 'src/components/invoices/InvoiceStatementCard.tsx');

test('Invoices Page Redesign Verification', async (t) => {
  const css = fs.readFileSync(cssPath, 'utf8');
  const data = fs.readFileSync(dataPath, 'utf8');
  const view = fs.readFileSync(viewPath, 'utf8');
  const kpi = fs.readFileSync(kpiPath, 'utf8');
  const modal = fs.readFileSync(modalPath, 'utf8');
  const downloader = fs.readFileSync(downloaderPath, 'utf8');
  const card = fs.readFileSync(cardPath, 'utf8');

  await t.test('starts directly with the stats card and removes cluttering top header & subtext', () => {
    // Protocol banner should be removed from view
    assert.ok(!view.includes('inv-protocol-banner'), 'Top protocol banner should be removed');
    assert.ok(!view.includes('inv-header-row'), 'Top header row with long paragraph should be removed');
    assert.ok(!view.includes('inv-main-title'), 'Top main title should be removed from view');
    // First element in .inv-page should be InvoicesKpiCards
    const pageIndex = view.indexOf('<div className="inv-page">');
    const kpiIndex = view.indexOf('<InvoicesKpiCards');
    assert.ok(kpiIndex > pageIndex, 'InvoicesKpiCards should be the primary top element in inv-page');
  });

  await t.test('uses the royal violet brand color palette (#6F2794 / #6B21A8)', () => {
    assert.ok(css.includes('#6f2794') || css.includes('#6F2794'), 'CSS should include brand violet #6F2794');
    assert.ok(css.includes('#faf5ff') || css.includes('#ede9fe'), 'CSS should include violet background tints');
    assert.ok(downloader.includes('#6F2794'), 'Downloader tax invoice should use #6F2794');
    assert.ok(card.includes('inv-btn-download-tax'), 'Statement card should have download tax button');
  });

  await t.test('defines compact, narrow responsive stats cards for mobile screens', () => {
    assert.ok(css.includes('.inv-kpi-grid'), 'CSS must define .inv-kpi-grid');
    assert.ok(css.includes('@media (max-width: 640px)'), 'CSS must include mobile breakpoint for KPI grid');
    assert.ok(css.includes('@media (max-width: 420px)'), 'CSS must include extra narrow breakpoint');
    assert.ok(kpi.includes('inv-kpi-card'), 'KPI component must render .inv-kpi-card');
  });

  await t.test('data is strictly scoped to September month with completed trips and driver expenses', () => {
    assert.ok(data.includes('SEPTEMBER_COMPLETED_TRIPS'), 'Data must define SEPTEMBER_COMPLETED_TRIPS');
    assert.ok(data.includes('SEPTEMBER_STATEMENT'), 'Data must define SEPTEMBER_STATEMENT');
    assert.ok(!data.includes('#STM-2026-08'), 'Previous months like August should not be in the mock statements');
    assert.ok(!data.includes('#STM-2026-07'), 'Previous months like July should not be in the mock statements');

    // Check itemized fields
    assert.ok(data.includes('agreedBaseAmount'), 'Trips must have agreedBaseAmount');
    assert.ok(data.includes('toll:'), 'Expenses must separate toll');
    assert.ok(data.includes('parking:'), 'Expenses must separate parking');
    assert.ok(data.includes('totalExpenses'), 'Trips must calculate totalExpenses');
    assert.ok(data.includes('tripTotal'), 'Trips must calculate tripTotal');
  });

  await t.test('pop-up modal displays number of trips, agreed amounts, separated expenses, and monthly total at bottom without GST', () => {
    assert.ok(modal.includes('StatementTripsModal'), 'Modal component exists');
    assert.ok(modal.includes('Agreed Amount') || modal.includes('agreedBaseAmount'), 'Modal displays agreed amount');
    assert.ok(modal.includes('Toll') && modal.includes('Parking'), 'Modal displays separated driver expenses');
    assert.ok(modal.includes('Monthly Invoice Total') || modal.includes('Monthly Total'), 'Modal displays monthly invoice total at bottom');
    assert.ok(modal.includes('statement.breakdown.tollsParking'), 'Modal displays total driver expenses');
    assert.ok(!modal.includes('gstTax'), 'Modal should not include gstTax');
    assert.ok(!modal.includes('IGST'), 'Modal should not include IGST row');
    assert.ok(!data.includes('gstTaxAmount'), 'Data should not calculate gstTaxAmount');
  });

  await t.test('download tax invoice feature includes HireD logo at the very top and full itemized expenses', () => {
    assert.ok(downloader.includes('/logo.svg'), 'Downloader must include /logo.svg at the top');
    assert.ok(downloader.includes('HireD') || downloader.includes('H-I-R-E-D'), 'Downloader must include HireD brand text');
    assert.ok(!downloader.includes('Enterprise Corporate Fleet'), 'Subtitle text next to logo should be removed');
    assert.ok(downloader.includes('TAX INVOICE'), 'Downloader must render TAX INVOICE');
    assert.ok(downloader.includes('Agreed Fare') || downloader.includes('Agreed Base Total'), 'Downloader must include agreed fare');
    assert.ok(downloader.includes('Tolls') && downloader.includes('Parking'), 'Downloader must include separated expenses');
    assert.ok(downloader.includes('MONTHLY INVOICE TOTAL AMOUNT'), 'Downloader must include monthly invoice total amount at bottom');
  });

  await t.test('removes requested audit, billing cycle, tier badge, GSTIN, IGST, wire transfer CTAs, and compliance notice from cards and view', () => {
    // 1. Dual Admin audit box removed from statement card
    assert.ok(!card.includes('DUAL-ADMIN AUDIT VERIFIED'), 'Card should not contain DUAL-ADMIN AUDIT VERIFIED');
    assert.ok(!card.includes('inv-col-audit'), 'Card should not contain inv-col-audit column');
    assert.ok(!card.includes('Two-Person Protocol'), 'Card should not contain Two-Person Protocol text');

    // 2. Billing cycle removed from statement card
    assert.ok(!card.includes('billingCycle'), 'Card should not render statement.billingCycle');

    // 3. Tier badge removed from statement card
    assert.ok(!card.includes('tierBadge'), 'Card should not render statement.tierBadge');

    // 4. GSTIN removed from statement card
    assert.ok(!card.includes('GSTIN:'), 'Card should not render GSTIN: item');

    // 5 & 6. GST / IGST references removed from statement card
    assert.ok(!card.includes('18.0% IGST'), 'Card should not render 18.0% IGST');
    assert.ok(!card.includes('IGST'), 'Card should not render IGST');

    // 7. View Bank Wire Transfer Details / NEFT / RTGS removed from statement card
    assert.ok(!card.includes('View Bank Wire Transfer Details'), 'Card should not render View Bank Wire Transfer Details button');
    assert.ok(!card.includes('NEFT / RTGS'), 'Card should not render NEFT / RTGS tag');

    // 8. Tax Invoicing & TDS Compliance notice section removed from view
    assert.ok(!view.includes('inv-compliance-banner'), 'View should not render inv-compliance-banner');
    assert.ok(!view.includes('Tax Invoicing & TDS Compliance') && !view.includes('Tax Invoicing &amp; TDS Compliance'), 'View should not render Tax Invoicing & TDS Compliance');

    // 9. Completed Corporate Trips removed from statement card meta list
    assert.ok(!card.includes('Completed Corporate Trips'), 'Card should not contain Completed Corporate Trips');
  });
});

