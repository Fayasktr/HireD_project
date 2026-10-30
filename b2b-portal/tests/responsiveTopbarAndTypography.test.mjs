/**
 * Automated Verification Suite for Responsive Topbar & Scaled Mobile Typography
 * Verifies non-overflowing header and mobile typography compatibility across B2B Portal.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';

describe('B2B Portal Header Overflow & Mobile Typography Verification', () => {
  const dashboardCssPath = path.join(process.cwd(), 'src/components/dashboard/dashboard.css');
  const indexCssPath = path.join(process.cwd(), 'src/index.css');
  const myRequestsCssPath = path.join(process.cwd(), 'src/components/my-requests/myRequests.css');
  const activeTripsCssPath = path.join(process.cwd(), 'src/components/active-trips/activeTrips.css');
  const tripHistoryCssPath = path.join(process.cwd(), 'src/components/trip-history/tripHistory.css');

  const dashboardCss = fs.readFileSync(dashboardCssPath, 'utf8');
  const indexCss = fs.readFileSync(indexCssPath, 'utf8');
  const myRequestsCss = fs.readFileSync(myRequestsCssPath, 'utf8');
  const activeTripsCss = fs.readFileSync(activeTripsCssPath, 'utf8');
  const tripHistoryCss = fs.readFileSync(tripHistoryCssPath, 'utf8');

  it('ensures .dashboard-topbar does not overflow on mobile viewports (max-width: 767px)', () => {
    assert.ok(
      dashboardCss.includes('.dashboard-topbar {') && dashboardCss.includes('max-width: 100vw;'),
      'Topbar enforces max-width: 100vw to prevent horizontal viewport bleed'
    );
    assert.ok(
      dashboardCss.includes('overflow: hidden;'),
      'Topbar enforces overflow: hidden on mobile'
    );
    assert.ok(
      dashboardCss.includes('padding: 0 12px;'),
      'Topbar uses compact 12px horizontal padding on mobile'
    );
  });

  it('ensures topbar left container and titles truncate cleanly without pushing layout', () => {
    assert.ok(
      dashboardCss.includes('.topbar-page-title') && dashboardCss.includes('font-size: 13px !important;'),
      'Page title is reduced to 13px on mobile'
    );
    assert.ok(
      indexCss.includes('.topbar-page-title') && indexCss.includes('font-size: 13px !important;'),
      'Index.css specifically enforces reduced font-size on mobile so generic h1 rules do not inflate it'
    );
    assert.ok(
      dashboardCss.includes('.topbar-page-date {') && dashboardCss.includes('font-size: 10px;'),
      'Date subtext is reduced to 10px on mobile'
    );
    assert.ok(
      dashboardCss.includes('text-overflow: ellipsis;'),
      'Title and date enforce text ellipsis truncation'
    );
  });

  it('ensures compact action buttons and avatar pill sizing on mobile', () => {
    assert.ok(
      dashboardCss.includes('.btn-icon-topbar {') && dashboardCss.includes('width: 32px;'),
      'Icon buttons scaled down to 32px on mobile'
    );
    assert.ok(
      dashboardCss.includes('.profile-avatar-circle {') && dashboardCss.includes('width: 28px;'),
      'Profile avatar circle scaled down to 28px on mobile'
    );
    assert.ok(
      dashboardCss.includes('.profile-pill-trigger {') && dashboardCss.includes('padding: 2px 6px 2px 2px;'),
      'Profile pill trigger uses compact mobile padding'
    );
  });

  it('ensures global mobile typography scaling is configured in index.css for mobile screens', () => {
    assert.ok(
      indexCss.includes('@media (max-width: 640px)'),
      'Defines global mobile typography query in index.css'
    );
    assert.ok(
      indexCss.includes('font-size: 14.5px;'),
      'Scales base html font-size to 14.5px on mobile'
    );
    assert.ok(
      indexCss.includes('h1, .text-3xl, .text-2xl {'),
      'Reduces large display headings on mobile'
    );
    assert.ok(
      indexCss.includes('h2, .text-xl {'),
      'Reduces secondary section headings on mobile'
    );
  });

  it('ensures dashboard welcome banner typography and padding are compact on mobile', () => {
    assert.ok(
      dashboardCss.includes('.welcome-banner-heading {') && dashboardCss.includes('font-size: 15px !important;'),
      'Welcome banner heading scaled down to 15px on mobile'
    );
    assert.ok(
      dashboardCss.includes('.welcome-banner-card {') && dashboardCss.includes('padding: 14px 16px;'),
      'Welcome banner card uses compact 14px 16px padding on mobile'
    );
  });

  it('ensures domain-specific stylesheets include mobile typography reductions', () => {
    assert.ok(
      myRequestsCss.includes('.requests-header-title {') && myRequestsCss.includes('font-size: 15px !important;'),
      'Requests header scaled down on mobile'
    );
    assert.ok(
      activeTripsCss.includes('.active-trips-list-count {') && activeTripsCss.includes('font-size: 14px !important;'),
      'Active trips counter scaled down on mobile'
    );
    assert.ok(
      tripHistoryCss.includes('.th-title {') && tripHistoryCss.includes('font-size: 15px !important;'),
      'Trip history title scaled down on mobile'
    );
  });
});
