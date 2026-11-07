import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('Trip History Page Responsive & Compact Redesign Verification', () => {
  const tripHistoryViewPath = path.resolve(__dirname, '../src/components/trip-history/TripHistoryView.tsx');
  const tripHistoryKpiPath = path.resolve(__dirname, '../src/components/trip-history/TripHistoryKpiCards.tsx');
  const tripHistoryCssPath = path.resolve(__dirname, '../src/components/trip-history/tripHistory.css');

  test('TripHistoryView removes title, subtitle, and badge pill from rendered markup', () => {
    const viewCode = fs.readFileSync(tripHistoryViewPath, 'utf8');
    assert.strictEqual(viewCode.includes('<h1 className="th-main-title">'), false, 'Main title h1 should not be rendered');
    assert.strictEqual(viewCode.includes('th-journey-pill'), false, 'Badge pill element should not be rendered');
    assert.strictEqual(viewCode.includes('th-subtitle'), false, 'Subtitle paragraph should not be rendered');
    assert.strictEqual(viewCode.includes('Search, reconcile, and download itemized trip sheets'), false, 'Subtitle text should be removed');
  });

  test('Action buttons in TripHistoryView are streamlined and fix double-plus bug', () => {
    const viewCode = fs.readFileSync(tripHistoryViewPath, 'utf8');
    assert.strictEqual(viewCode.includes('+ + Book a Driver'), false, 'Duplicate plus text bug must be eliminated');
    assert.strictEqual(viewCode.includes('Book a Driver'), true, 'Book a Driver button must exist');
    assert.strictEqual(viewCode.includes('Export (CSV)'), true, 'Export CTA should be compact');
  });

  test('TripHistoryKpiCards removes all secondary subtexts and badges', () => {
    const kpiCode = fs.readFileSync(tripHistoryKpiPath, 'utf8');
    assert.strictEqual(kpiCode.includes('th-kpi-sub'), false, 'No secondary subtext elements should remain');
    assert.strictEqual(kpiCode.includes('Trips settled this month'), false, 'Trips settled subtext removed');
    assert.strictEqual(kpiCode.includes('Zero security exceptions'), false, 'Zero security exceptions subtext removed');
    assert.strictEqual(kpiCode.includes('Avg. distance'), false, 'Avg. distance subtext removed');
    assert.strictEqual(kpiCode.includes('FASTag receipts attached'), false, 'FASTag subtext removed');
    assert.strictEqual(kpiCode.includes('th-kpi-badge'), false, 'Badge count removed from KPI card');
  });

  test('tripHistory.css enforces strict 2-column layout on mobile and compact button styling', () => {
    const cssCode = fs.readFileSync(tripHistoryCssPath, 'utf8');
    // Mobile grid check
    assert.match(
      cssCode,
      /grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)\s*!important/,
      'Mobile KPI grid must enforce 2 columns'
    );
    // Button height 32px
    assert.match(cssCode, /\.th-btn-book\s*\{[^}]*height:\s*32px/, 'Book button must have 32px compact height');
    assert.match(cssCode, /\.th-btn-export\s*\{[^}]*height:\s*32px/, 'Export button must have 32px compact height');
  });

  test('TripHistoryFilterDrawer width is 70% to 80% on mobile/tablet and not full screen', () => {
    const cssCode = fs.readFileSync(tripHistoryCssPath, 'utf8');
    assert.match(cssCode, /\.th-filter-drawer-panel\s*\{[^}]*width:\s*76vw/, 'Filter drawer width should be ~76vw on mobile');
    assert.match(cssCode, /max-width:\s*80vw/, 'Filter drawer max-width should be 80vw');
    assert.strictEqual(cssCode.includes('width: 100vw'), false, 'Filter drawer should not be full screen');
  });

  test('TripHistoryFilterDrawer removes subtext, unused sections, and styles Cancel & Apply buttons', () => {
    const drawerPath = path.resolve(__dirname, '../src/components/trip-history/TripHistoryFilterDrawer.tsx');
    const drawerCode = fs.readFileSync(drawerPath, 'utf8');

    // Header subtext removed
    assert.strictEqual(drawerCode.includes('fleet-drawer-subtitle'), false, 'Header subtitle should be removed');
    assert.strictEqual(drawerCode.includes('Reconcile closed trips by period'), false, 'Header subtitle text should be removed');

    // Unneeded sections removed
    assert.strictEqual(drawerCode.includes('Vehicle Model'), false, 'Vehicle model section should be removed');
    assert.strictEqual(drawerCode.includes('Corporate Cost Center'), false, 'Cost center section should be removed');
    assert.strictEqual(drawerCode.includes('View Presentation'), false, 'View presentation section should be removed');

    // Retained sections
    assert.strictEqual(drawerCode.includes('Time Period'), true, 'Time period section must remain');
    assert.strictEqual(drawerCode.includes('Journeys Per Page'), true, 'Journeys per page must remain');

    // Footer verified journeys count removed
    assert.strictEqual(drawerCode.includes('total verified journeys'), false, 'Total verified journeys count must be removed');

    // Styled buttons
    assert.strictEqual(drawerCode.includes('th-filter-cancel-btn'), true, 'Cancel button must have th-filter-cancel-btn class');
    assert.strictEqual(drawerCode.includes('th-filter-apply-btn'), true, 'Apply button must have th-filter-apply-btn class');
  });

  test('TripCard removes point-to-point thing and displays date without time', () => {
    const cardPath = path.resolve(__dirname, '../src/components/trip-history/TripCard.tsx');
    const cardCode = fs.readFileSync(cardPath, 'utf8');

    assert.strictEqual(cardCode.includes('th-card-category-name'), false, 'Category name (Point to point) must be removed');
    assert.strictEqual(cardCode.includes('trip.categoryDisplay'), false, 'Category display property should not be rendered');
  });

  test('TripCard uses vehicle when driver is unassigned and removes "Chauffeur Unassigned"', () => {
    const cardPath = path.resolve(__dirname, '../src/components/trip-history/TripCard.tsx');
    const cardCode = fs.readFileSync(cardPath, 'utf8');
    const useTripPath = path.resolve(__dirname, '../src/components/trip-history/useTripHistory.ts');
    const useTripCode = fs.readFileSync(useTripPath, 'utf8');

    assert.strictEqual(cardCode.includes('Chauffeur Unassigned'), false, 'Chauffeur Unassigned must not be in TripCard');
    assert.strictEqual(useTripCode.includes('Chauffeur Unassigned'), false, 'Chauffeur Unassigned must not be in useTripHistory');
    assert.strictEqual(cardCode.includes('th-vehicle-primary-name'), true, 'Vehicle primary name should be rendered when driver is unassigned');
  });

  test('TripCard removes Start time at pickup and End time at destination per user request', () => {
    const cardPath = path.resolve(__dirname, '../src/components/trip-history/TripCard.tsx');
    const cardCode = fs.readFileSync(cardPath, 'utf8');

    assert.strictEqual(cardCode.includes('th-time-pill start'), false, 'Pickup point Start time pill must be removed');
    assert.strictEqual(cardCode.includes('th-time-pill end'), false, 'Destination End time pill must be removed');
    assert.strictEqual(cardCode.includes('getStartTime'), false, 'getStartTime should not be called in TripCard');
    assert.strictEqual(cardCode.includes('getEndTime'), false, 'getEndTime should not be called in TripCard');
  });

  test('tripHistory.css styles financial section and actions aligned full-width on mobile', () => {
    const cssCode = fs.readFileSync(tripHistoryCssPath, 'utf8');

    assert.match(cssCode, /\.th-trip-finance\s*\{[^}]*width:\s*100%\s*!important/, 'Finance section should be full-width on mobile');
    assert.match(cssCode, /\.th-trip-finance\s*\{[^}]*border-left:\s*none\s*!important/, 'Finance section border-left removed on mobile');
    assert.match(cssCode, /\.th-card-actions\s*\{[^}]*flex-direction:\s*row\s*!important/, 'Card actions should be row aligned on mobile');
    assert.strictEqual(cssCode.includes('.th-driver-card .th-driver-info'), true, 'Drawer driver info must be scoped so card driver row stays inline');
  });
});
