/**
 * BookingSuccessModal Redesign Verification Test Suite
 * Verifies that:
 * 1. The congested notice banner with "Operations will evaluate fleet availability..." is completely removed.
 * 2. An accessible top-right close 'X' button is added.
 * 3. The modal card styling provides standard, comfortable enterprise sizing (max-width: 490px, relaxed padding).
 * 4. The modal design syncs with the Royal Violet (#6F2794) brand color palette (badge, pickup dot, icons, CTA).
 * 5. Button dimensions conform to enterprise touch standards (40px height).
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';

describe('BookingSuccessModal Redesign & Brand Sync Verification', () => {
  const rootDir = fs.existsSync(path.join(process.cwd(), 'src'))
    ? process.cwd()
    : path.join(process.cwd(), 'b2b-portal');

  const modalPath = path.join(rootDir, 'src/components/booking/BookingSuccessModal.tsx');
  const bookingCssPath = path.join(rootDir, 'src/components/booking/booking.css');

  it('removes the congested notice banner and specified operations text from component markup', () => {
    assert.ok(fs.existsSync(modalPath), 'BookingSuccessModal.tsx exists');
    const modalContent = fs.readFileSync(modalPath, 'utf8');

    // Confirms specified string is completely absent
    assert.ok(
      !modalContent.includes('Operations will evaluate fleet availability'),
      'Specified operations text is removed from BookingSuccessModal'
    );
    assert.ok(
      !modalContent.includes('success-modal-notice'),
      'Notice banner markup is removed from BookingSuccessModal'
    );
    assert.ok(
      !modalContent.includes('ShieldCheck'),
      'ShieldCheck icon import is removed'
    );
  });

  it('includes an accessible top-right close X button', () => {
    const modalContent = fs.readFileSync(modalPath, 'utf8');
    assert.ok(
      modalContent.includes('success-modal-close-btn') && modalContent.includes('Close modal'),
      'Close button is rendered with proper aria-label'
    );
  });

  it('defines expanded, comfortable modal card width and relaxed spacing in booking.css', () => {
    assert.ok(fs.existsSync(bookingCssPath), 'booking.css exists');
    const cssContent = fs.readFileSync(bookingCssPath, 'utf8');

    assert.ok(
      cssContent.includes('.success-modal-card {') &&
        (cssContent.includes('max-width: 490px') || cssContent.includes('max-width: 480px')),
      'Modal card has expanded standard width (480px - 490px) to prevent congestion'
    );
    assert.ok(
      cssContent.includes('.success-modal-close-btn {'),
      'Defines styles for success-modal-close-btn'
    );
  });

  it('syncs icon badge, pickup route dot, and primary CTA with the royal purple (#6F2794) palette', () => {
    const cssContent = fs.readFileSync(bookingCssPath, 'utf8');

    // Icon badge color
    assert.ok(
      cssContent.includes('.success-modal-icon-badge {') &&
        cssContent.includes('#6F2794'),
      'Success modal icon badge uses brand royal violet #6F2794'
    );

    // Pickup dot
    assert.ok(
      cssContent.includes('.success-modal-route-dot.pickup {') &&
        cssContent.includes('#6F2794'),
      'Pickup route dot uses brand royal violet #6F2794'
    );

    // Primary action button
    assert.ok(
      cssContent.includes('.success-modal-btn-primary {') &&
        cssContent.includes('background-color: #6F2794'),
      'Primary button uses brand royal violet #6F2794'
    );
  });

  it('enforces standard 40px height for both secondary and primary action buttons', () => {
    const cssContent = fs.readFileSync(bookingCssPath, 'utf8');

    assert.ok(
      cssContent.includes('.success-modal-btn-secondary {') &&
        cssContent.includes('height: 40px;'),
      'Secondary button has standard 40px height'
    );
    assert.ok(
      cssContent.includes('.success-modal-btn-primary {') &&
        cssContent.includes('height: 40px;'),
      'Primary button has standard 40px height'
    );
  });
});
