/**
 * Empty Fleet State & Inline Booking Flow Verification Test Suite
 * Verifies that when a company has 0 registered vehicles, the booking form is replaced
 * with an inline empty fleet state card on the page (not a modal popup) prompting the user
 * to add their first vehicle with redirect to /vehicles.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';

describe('Empty Fleet State & Inline Page Verification', () => {
  const rootDir = fs.existsSync(path.join(process.cwd(), 'src'))
    ? process.cwd()
    : path.join(process.cwd(), 'b2b-portal');

  const emptyStatePath = path.join(rootDir, 'src/components/booking/EmptyFleetState.tsx');
  const modalPath = path.join(rootDir, 'src/components/booking/EmptyFleetModal.tsx');
  const bookDriverPagePath = path.join(rootDir, 'src/pages/BookDriverPage.tsx');
  const fleetSectionPath = path.join(rootDir, 'src/components/dashboard/FleetManagementSection.tsx');
  const bookingCssPath = path.join(rootDir, 'src/components/booking/booking.css');

  it('EmptyFleetState component exists and renders an inline page state with title, description and CTA buttons', () => {
    assert.ok(fs.existsSync(emptyStatePath), 'EmptyFleetState.tsx exists');
    const stateContent = fs.readFileSync(emptyStatePath, 'utf8');

    // Title requirement from user
    assert.ok(
      stateContent.includes('Add your first vehicle to request for a driver'),
      'Contains exact heading requested by user'
    );

    // Primary action button
    assert.ok(
      stateContent.includes('Add Your First Vehicle'),
      'Contains primary button to add first vehicle'
    );

    // Secondary action button
    assert.ok(
      stateContent.includes('Back to Dashboard'),
      'Contains secondary button to return to dashboard'
    );

    // Redirection with query parameter openAdd=true
    assert.ok(
      stateContent.includes('openAdd=true'),
      'Redirects to vehicles page with openAdd=true parameter'
    );

    // Uses inline page wrapper class
    assert.ok(
      stateContent.includes('empty-fleet-page-wrapper'),
      'Renders inline page wrapper instead of modal overlay'
    );

    // Removed feature pills as requested by user
    assert.ok(
      !stateContent.includes('Verified Chauffeurs'),
      'Removed "Verified Chauffeurs" pill'
    );
    assert.ok(
      !stateContent.includes('Instant Dispatch'),
      'Removed "Instant Dispatch" pill'
    );
    assert.ok(
      !stateContent.includes('Live Telemetry'),
      'Removed "Live Telemetry" pill'
    );
  });

  it('EmptyFleetModal re-exports EmptyFleetState for full backward compatibility', () => {
    assert.ok(fs.existsSync(modalPath), 'EmptyFleetModal.tsx exists');
    const modalContent = fs.readFileSync(modalPath, 'utf8');
    assert.ok(
      modalContent.includes('EmptyFleetState'),
      'Re-exports EmptyFleetState'
    );
  });

  it('BookDriverPage conditionally renders EmptyFleetState inline when vehicles list is empty and form when vehicles exist', () => {
    assert.ok(fs.existsSync(bookDriverPagePath), 'BookDriverPage.tsx exists');
    const pageContent = fs.readFileSync(bookDriverPagePath, 'utf8');

    // Imports EmptyFleetState
    assert.ok(
      pageContent.includes("import { EmptyFleetState } from '../components/booking/EmptyFleetState'"),
      'Imports EmptyFleetState'
    );

    // Logic to determine empty fleet state
    assert.ok(
      pageContent.includes('hasNoVehicles') && pageContent.includes('vehicles.length === 0'),
      'Computes hasNoVehicles when vehicles list has 0 length and query is done loading'
    );

    // Replaces booking-main-grid with EmptyFleetState inline on the page
    assert.ok(
      pageContent.includes('hasNoVehicles ? (') && pageContent.includes('<EmptyFleetState />'),
      'Renders EmptyFleetState inline instead of the standard booking-main-grid'
    );

    // When vehicles exist, renders booking-main-grid with the booking form
    assert.ok(
      pageContent.includes('<div className="booking-main-grid">'),
      'Renders standard booking form when vehicles exist'
    );
  });

  it('FleetManagementSection listens to openAdd=true query parameter to auto-launch Add Vehicle modal', () => {
    assert.ok(fs.existsSync(fleetSectionPath), 'FleetManagementSection.tsx exists');
    const fleetContent = fs.readFileSync(fleetSectionPath, 'utf8');

    // Checks for useSearchParams
    assert.ok(
      fleetContent.includes('useSearchParams'),
      'Uses useSearchParams from react-router-dom'
    );

    // Listens for openAdd=true
    assert.ok(
      fleetContent.includes("searchParams.get('openAdd') === 'true'"),
      'Checks searchParams for openAdd=true'
    );

    // Opens modal and cleans search params
    assert.ok(
      fleetContent.includes('setIsModalOpen(true)'),
      'Opens Add Vehicle modal when openAdd is true'
    );
    assert.ok(
      fleetContent.includes("nextParams.delete('openAdd')"),
      'Cleans up query parameter from URL after opening modal'
    );
  });

  it('booking.css provides Royal Violet palette and responsive inline styling without fixed modal overlay', () => {
    assert.ok(fs.existsSync(bookingCssPath), 'booking.css exists');
    const cssContent = fs.readFileSync(bookingCssPath, 'utf8');

    // Inline wrapper and card
    assert.ok(cssContent.includes('.empty-fleet-page-wrapper'), 'Has .empty-fleet-page-wrapper');
    assert.ok(cssContent.includes('.empty-fleet-card'), 'Has .empty-fleet-card');

    // Does NOT use position: fixed on empty-fleet-page-wrapper
    assert.ok(
      !cssContent.includes('.empty-fleet-page-wrapper {\n  position: fixed;'),
      'Empty fleet page wrapper is inline and not a fixed overlay'
    );

    // Buttons
    assert.ok(cssContent.includes('.btn-empty-fleet-primary'), 'Has .btn-empty-fleet-primary');
    assert.ok(cssContent.includes('.btn-empty-fleet-secondary'), 'Has .btn-empty-fleet-secondary');

    // Brand color palette (#6F2794)
    assert.ok(cssContent.includes('#6F2794'), 'Uses Royal Violet brand color #6F2794');

    // Responsive media query
    assert.ok(
      cssContent.includes('@media (max-width: 480px)') && cssContent.includes('.empty-fleet-card'),
      'Has mobile responsive styling for empty fleet card'
    );
  });
});
