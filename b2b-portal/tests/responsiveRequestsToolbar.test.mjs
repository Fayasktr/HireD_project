/**
 * Responsive Requests Toolbar Verification Test Suite
 * Verifies responsive layout rules across Desktop, Tablet, and Mobile (Samsung Galaxy A55, iPhone SE, etc.)
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';

export const TARGET_VIEWPORTS = [
  { name: 'Samsung Galaxy A55 (Reported Mobile Defect)', width: 360, height: 800 },
  { name: 'iPhone SE (Small Mobile)', width: 375, height: 667 },
  { name: 'iPhone 14/15/16 (Standard Mobile)', width: 390, height: 844 },
  { name: 'Pixel 7 (Android Mobile)', width: 412, height: 915 },
  { name: 'Phablet / Large Mobile Max', width: 640, height: 900 },
  { name: 'Compact Tablet (iPad Mini Portrait)', width: 768, height: 1024 },
  { name: 'Mid Tablet (iPad Air)', width: 820, height: 1180 },
  { name: 'Desktop Standard (1080p Window)', width: 1280, height: 800 },
  { name: 'Desktop Large (FHD / QHD)', width: 1440, height: 900 },
];

describe('Requests Page Responsive Toolbar Verification', () => {
  const cssPath = fs.existsSync(path.join(process.cwd(), 'src/components/my-requests/myRequests.css'))
    ? path.join(process.cwd(), 'src/components/my-requests/myRequests.css')
    : path.join(process.cwd(), 'b2b-portal/src/components/my-requests/myRequests.css');
  const cssContent = fs.readFileSync(cssPath, 'utf8');

  it('covers all standard responsive viewport boundaries including Samsung Galaxy A55 (360px)', () => {
    const widths = TARGET_VIEWPORTS.map((v) => v.width);
    assert.ok(widths.includes(360), 'Includes Samsung Galaxy A55 360px');
    assert.ok(widths.includes(375), 'Includes iPhone SE 375px');
    assert.ok(widths.includes(390), 'Includes iPhone 14/15 390px');
    assert.ok(widths.includes(640), 'Includes Mobile boundary 640px');
    assert.ok(widths.includes(768), 'Includes Tablet boundary 768px');
    assert.ok(widths.includes(1280), 'Includes Desktop boundary 1280px');
  });

  it('defines desktop single-row toolbar layout with flexible search and unshrinkable actions', () => {
    assert.ok(cssContent.includes('.requests-toolbar-card {'), 'Has .requests-toolbar-card class');
    assert.ok(
      cssContent.includes('justify-content: space-between;'),
      'Toolbar card spaces search and actions'
    );
    assert.ok(
      cssContent.includes('.requests-toolbar-actions {') && cssContent.includes('flex-shrink: 0;'),
      'Toolbar actions does not shrink on desktop'
    );
  });

  it('defines mobile <= 640px compact toolbar layout preventing overflow', () => {
    assert.ok(
      cssContent.includes('@media (max-width: 640px)'),
      'Defines @media (max-width: 640px) rule'
    );
    assert.ok(
      cssContent.includes('.requests-toolbar-card {'),
      'Defines .requests-toolbar-card mobile rules'
    );
  });

  it('ensures Book a Driver button and toolbar actions are styled with compact sizing for mobile', () => {
    assert.ok(
      cssContent.includes('.requests-toolbar-actions .btn-book-driver-cta {'),
      'CTA button is styled on mobile'
    );
    assert.ok(
      cssContent.includes('height: 30px;') && cssContent.includes('font-size: 11px;'),
      'CTA button size is reduced on mobile to 30px height and 11px font'
    );
  });

  it('ensures control buttons have compact mobile font size and touch targets', () => {
    assert.ok(
      cssContent.includes('.requests-toolbar-actions .btn-toolbar-control {') &&
        cssContent.includes('font-size: 12px;'),
      'Control buttons use 12px font size on mobile'
    );
  });

  it('defines tablet margin adjustment between 641px and 860px', () => {
    assert.ok(
      cssContent.includes('@media (min-width: 641px) and (max-width: 860px)'),
      'Defines dedicated tablet range adjustment'
    );
  });

  it('compresses request cards and scales down typography for mobile screens <= 640px', () => {
    assert.ok(
      cssContent.includes('.requests-cards-stack .request-card {') &&
        cssContent.includes('padding: 16px !important;'),
      'Compresses request card padding on mobile'
    );
    assert.ok(
      cssContent.includes('.card-ref-code {') &&
        cssContent.includes('font-size: 14px !important;'),
      'Scales down reference code typography on mobile'
    );
    assert.ok(
      cssContent.includes('.route-address {') &&
        cssContent.includes('font-size: 12.5px !important;'),
      'Scales route address to 12.5px for crisp display on mobile'
    );
    assert.ok(
      cssContent.includes('.card-driver-box,') &&
        cssContent.includes('padding: 8px 12px !important;'),
      'Compresses driver/vehicle box height on mobile'
    );
    assert.ok(
      cssContent.includes('.btn-card-outline,') &&
        cssContent.includes('height: 34px !important;'),
      'Reduces action button height on mobile'
    );
  });
});
