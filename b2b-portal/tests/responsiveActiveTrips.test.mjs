/**
 * Responsive Active Trips Verification Test Suite
 * Verifies mobile layout rules for the Active Trips page, toolbar, and cards (Galaxy A55 360px, <= 640px)
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';

describe('Active Trips Page Responsive Toolbar & Cards Verification', () => {
  const cssPath = fs.existsSync(path.join(process.cwd(), 'src/components/active-trips/activeTrips.css'))
    ? path.join(process.cwd(), 'src/components/active-trips/activeTrips.css')
    : path.join(process.cwd(), 'b2b-portal/src/components/active-trips/activeTrips.css');
  const cssContent = fs.readFileSync(cssPath, 'utf8');

  const pagePath = fs.existsSync(path.join(process.cwd(), 'src/pages/ActiveTripsPage.tsx'))
    ? path.join(process.cwd(), 'src/pages/ActiveTripsPage.tsx')
    : path.join(process.cwd(), 'b2b-portal/src/pages/ActiveTripsPage.tsx');
  const pageContent = fs.readFileSync(pagePath, 'utf8');

  const dataPath = fs.existsSync(path.join(process.cwd(), 'src/components/active-trips/activeTripsData.ts'))
    ? path.join(process.cwd(), 'src/components/active-trips/activeTripsData.ts')
    : path.join(process.cwd(), 'b2b-portal/src/components/active-trips/activeTripsData.ts');
  const dataContent = fs.readFileSync(dataPath, 'utf8');

  it('eliminates dummy fallback data and shows proper loading skeletons', () => {
    // Zero dummy data in initial active trips
    assert.ok(
      dataContent.includes('INITIAL_ACTIVE_TRIPS: ActiveTripItem[] = []'),
      'INITIAL_ACTIVE_TRIPS is an empty array with zero mock records'
    );
    assert.ok(
      !dataContent.includes('trp-ord-0002') && !dataContent.includes('Tech Park Executive Transit'),
      'Eliminates mock trp-ord-0002 fallback record'
    );

    // ActiveTripsPage renders loading skeletons during activeTripsQuery.isLoading
    assert.ok(
      pageContent.includes('isLoading ?') && pageContent.includes('animate-pulse'),
      'ActiveTripsPage renders animate-pulse loading skeletons during API fetching'
    );
    assert.ok(
      pageContent.includes('Loading active trips...'),
      'ActiveTripsPage displays loading text in header during data loading'
    );
  });

  it('defines 2-row toolbar structure on mobile: Row 1 = search + filter, Row 2 = book a driver', () => {
    assert.ok(
      pageContent.includes('className="active-trips-toolbar-main-row"'),
      'ActiveTripsPage has active-trips-toolbar-main-row wrapper'
    );
    assert.ok(
      cssContent.includes('.active-trips-toolbar-main-row {') &&
        cssContent.includes('flex-direction: row !important;'),
      'Toolbar main row displays search and filter in a horizontal row on mobile'
    );
    assert.ok(
      cssContent.includes('.active-trips-toolbar .toolbar-search-box {') &&
        cssContent.includes('flex: 1 1 auto !important;'),
      'Search box expands with higher width on mobile'
    );
    assert.ok(
      cssContent.includes('.toolbar-filter-btn {') &&
        cssContent.includes('width: 38px !important;'),
      'Filter button renders as compact small icon button on mobile'
    );
    assert.ok(
      cssContent.includes('.toolbar-filter-btn-text {') &&
        cssContent.includes('display: none !important;'),
      'Filter button hides text label on mobile leaving only the small icon'
    );
    assert.ok(
      cssContent.includes('.btn-book-driver-primary {') &&
        cssContent.includes('width: 100% !important;'),
      'Book a driver button sits below the search/filter row taking full width'
    );
  });

  it('compresses active trip card and removes unnecessary text on mobile <= 640px', () => {
    assert.ok(
      cssContent.includes('.active-trip-card {') &&
        cssContent.includes('padding: 10px 12px !important;'),
      'Compresses active trip card padding on mobile'
    );
    assert.ok(
      cssContent.includes('.trip-type-pill {') &&
        cssContent.includes('display: none !important;'),
      'Hides unnecessary/redundant long trip type pills on mobile'
    );
    assert.ok(
      cssContent.includes('.vehicle-badge {') &&
        cssContent.includes('display: none !important;'),
      'Hides redundant 3rd vehicle badge on mobile'
    );
    assert.ok(
      cssContent.includes('.route-location-type {') &&
        cssContent.includes('display: none !important;'),
      'Hides unnecessary uppercase pickup/destination labels on mobile'
    );
  });

  it('stacks route pickup and destination vertically on mobile to prevent squeezing', () => {
    assert.ok(
      cssContent.includes('.trip-card-route-row {') &&
        cssContent.includes('flex-direction: column !important;'),
      'Stacks route row vertically on mobile'
    );
    assert.ok(
      cssContent.includes('.route-arrow {') &&
        cssContent.includes('display: none !important;'),
      'Hides horizontal route arrow on mobile'
    );
  });

  it('removes milestone subtexts and makes tags like assigned driver, arriving, EST time visible on mobile', () => {
    assert.ok(
      cssContent.includes('.stepper-circle {') &&
        cssContent.includes('width: 22px !important;'),
      'Scales down stepper circle size on mobile'
    );
    assert.ok(
      cssContent.includes('.stepper-label {') &&
        cssContent.includes('display: none !important;'),
      'Hides subtexts (trip confirmed, driver assigned, en route to pickup) on mobile'
    );
    assert.ok(
      cssContent.includes('.stepper-time {') &&
        cssContent.includes('white-space: normal !important;'),
      'Allows milestone tags to wrap cleanly so they are fully visible without truncation'
    );
    assert.ok(
      dataContent.includes('Assigned Driver') &&
        (dataContent.includes('Arriving') || dataContent.includes('En Route')) &&
        dataContent.includes('EST Time'),
      'Data defines milestone tags Assigned Driver, Arriving/En Route, and EST Time'
    );
  });
});

