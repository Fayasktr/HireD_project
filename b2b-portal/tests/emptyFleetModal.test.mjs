/**
 * Inline Vehicle Entry in Request a Driver Flow Verification Suite
 * Verifies that companies with 0 vehicles land directly on the booking form with
 * mandatory inline vehicle inputs (without EmptyFleetState / AddVehicleModal blockers),
 * and companies with existing vehicles get the Saved-vs-New toggle.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';

describe('Inline Vehicle Booking Flow Verification', () => {
  const rootDir = fs.existsSync(path.join(process.cwd(), 'src'))
    ? process.cwd()
    : path.join(process.cwd(), 'b2b-portal');

  const emptyStatePath = path.join(rootDir, 'src/components/booking/EmptyFleetState.tsx');
  const modalPath = path.join(rootDir, 'src/components/booking/EmptyFleetModal.tsx');
  const bookDriverPagePath = path.join(rootDir, 'src/pages/BookDriverPage.tsx');
  const transitSectionPath = path.join(rootDir, 'src/components/booking/BookingTransitModeSection.tsx');
  const inlineFieldsPath = path.join(rootDir, 'src/components/booking/InlineVehicleFields.tsx');

  it('removes blocking EmptyFleetState and EmptyFleetModal overlays', () => {
    assert.ok(!fs.existsSync(emptyStatePath), 'EmptyFleetState.tsx is removed');
    assert.ok(!fs.existsSync(modalPath), 'EmptyFleetModal.tsx is removed');
  });

  it('BookDriverPage renders the booking form directly even when fleet has 0 vehicles', () => {
    const pageContent = fs.readFileSync(bookDriverPagePath, 'utf8');
    assert.ok(!pageContent.includes('EmptyFleetState'), 'Does not gate behind EmptyFleetState');
    assert.ok(!pageContent.includes('<AddVehicleModal'), 'Does not block behind AddVehicleModal');
    assert.ok(
      pageContent.includes('<div className="booking-main-grid">'),
      'Always renders booking-main-grid'
    );
    assert.ok(
      pageContent.includes("effectiveVehicleMode: 'select' | 'new'"),
      'Computes effectiveVehicleMode cleanly'
    );
  });

  it('BookingTransitModeSection supports direct inline entry and Select Saved vs Enter New tabs', () => {
    const sectionContent = fs.readFileSync(transitSectionPath, 'utf8');
    const inlineContent = fs.readFileSync(inlineFieldsPath, 'utf8');
    assert.ok(sectionContent.includes('Select Saved Vehicle'), 'Has Select Saved Vehicle tab');
    assert.ok(sectionContent.includes('Enter New Vehicle'), 'Has Enter New Vehicle tab');
    assert.ok(sectionContent.includes('<InlineVehicleFields'), 'Renders InlineVehicleFields');
    assert.ok(inlineContent.includes('formatVehicleRegistration'), 'Auto-formats plate hyphens');
  });
});
