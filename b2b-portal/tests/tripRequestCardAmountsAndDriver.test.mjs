/**
 * Trip Request Card Amounts & Driver Details Verification Test Suite
 * Verifies that:
 * 1. For ACCEPTED trips: shows accepted amount in trip cards.
 * 2. For DRIVER_ASSIGNED trips: shows accepted amount AND driver details (fullName, phone, call action).
 * 3. For COMPLETED trips: shows driver details AND total trip amount (tripAmount + expenses) with breakdown.
 * 4. Responsive CSS styles exist for both desktop and mobile viewports.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';

describe('Trip Request Card Amounts & Driver Details Verification', () => {
  const rootDir = fs.existsSync(path.join(process.cwd(), 'src'))
    ? process.cwd()
    : path.join(process.cwd(), 'b2b-portal');

  const requestCardPath = path.join(rootDir, 'src/components/my-requests/RequestCard.tsx');
  const myRequestsDataPath = path.join(rootDir, 'src/components/my-requests/myRequestsData.ts');
  const myRequestsCssPath = path.join(rootDir, 'src/components/my-requests/myRequests.css');
  const tripRequestServicePath = path.join(rootDir, 'src/services/tripRequestService.ts');

  it('defines tripAmount, driver, and expenses in TripRequestData service types', () => {
    assert.ok(fs.existsSync(tripRequestServicePath), 'tripRequestService.ts exists');
    const serviceContent = fs.readFileSync(tripRequestServicePath, 'utf8');

    assert.ok(serviceContent.includes('tripAmount?: number'), 'TripRequestData defines tripAmount');
    assert.ok(
      serviceContent.includes('fullName?: string') && serviceContent.includes('phone?: string'),
      'TripRequestData defines driver with fullName and phone'
    );
    assert.ok(serviceContent.includes('expenses?: Array<'), 'TripRequestData defines expenses array');
  });

  it('correctly maps tripAmount, driver details, and computes totalExpenses in myRequestsData.ts', () => {
    assert.ok(fs.existsSync(myRequestsDataPath), 'myRequestsData.ts exists');
    const dataContent = fs.readFileSync(myRequestsDataPath, 'utf8');

    assert.ok(
      dataContent.includes('item.driver || item.assignment?.driver'),
      'Resolves driver from top-level item.driver or item.assignment.driver'
    );
    assert.ok(
      dataContent.includes('totalExpenses') && dataContent.includes('tripAmount + totalExpenses'),
      'Calculates totalExpenses and totalAmount = tripAmount + totalExpenses'
    );
  });

  it('renders accepted amount for ACCEPTED and DRIVER_ASSIGNED, and total trip amount for COMPLETED in RequestCard.tsx', () => {
    assert.ok(fs.existsSync(requestCardPath), 'RequestCard.tsx exists');
    const cardContent = fs.readFileSync(requestCardPath, 'utf8');

    // Amount pill in top row
    assert.ok(
      cardContent.includes('card-amount-pill') && cardContent.includes('Total: {formatINR(totalAmount ?? tripAmount)}'),
      'Renders total amount pill for COMPLETED in header'
    );
    assert.ok(
      cardContent.includes('card-amount-pill') && cardContent.includes('{formatINR(tripAmount)}'),
      'Renders accepted amount pill in header'
    );

    // Fare badge box in side column
    assert.ok(
      cardContent.includes('card-fare-badge completed') && cardContent.includes('Total Trip Amount'),
      'Renders Total Trip Amount badge for COMPLETED'
    );
    assert.ok(
      cardContent.includes('card-fare-breakdown') &&
        cardContent.includes('Fare: {formatINR(tripAmount)}') &&
        cardContent.includes('Expenses: {formatINR(totalExpenses)}'),
      'Renders Fare + Expenses breakdown for COMPLETED when expenses exist'
    );
    assert.ok(
      cardContent.includes('Accepted Amount') && cardContent.includes('formatINR(tripAmount)'),
      'Renders Accepted Amount badge for ACCEPTED and DRIVER_ASSIGNED'
    );
  });

  it('renders driver details (name, phone, call button) whenever assignedDriver is present', () => {
    const cardContent = fs.readFileSync(requestCardPath, 'utf8');

    assert.ok(
      cardContent.includes('assignedDriver.name') &&
        cardContent.includes('driver-role-tag') &&
        cardContent.includes('Chauffeur'),
      'Renders driver name with Chauffeur role tag'
    );
    assert.ok(
      cardContent.includes('assignedDriver.phone') && cardContent.includes('driver-call-btn'),
      'Renders driver phone and call action button'
    );
  });

  it('styles fare badges, amount pills, and driver tags in myRequests.css', () => {
    assert.ok(fs.existsSync(myRequestsCssPath), 'myRequests.css exists');
    const cssContent = fs.readFileSync(myRequestsCssPath, 'utf8');

    assert.ok(cssContent.includes('.card-amount-pill {'), 'Defines .card-amount-pill');
    assert.ok(cssContent.includes('.card-fare-badge {'), 'Defines .card-fare-badge');
    assert.ok(cssContent.includes('.card-fare-badge.blue {'), 'Defines .card-fare-badge.blue for ACCEPTED');
    assert.ok(cssContent.includes('.card-fare-badge.purple {'), 'Defines .card-fare-badge.purple for DRIVER_ASSIGNED');
    assert.ok(cssContent.includes('.card-fare-badge.completed {'), 'Defines .card-fare-badge.completed for COMPLETED');
    assert.ok(cssContent.includes('.card-fare-breakdown {'), 'Defines .card-fare-breakdown');
    assert.ok(cssContent.includes('.driver-role-tag {'), 'Defines .driver-role-tag');
  });

  it('includes responsive mobile overrides for fare badges and amount pills in max-width: 640px', () => {
    const cssContent = fs.readFileSync(myRequestsCssPath, 'utf8');
    const mobileSection = cssContent.slice(cssContent.indexOf('@media (max-width: 640px)'));

    assert.ok(
      mobileSection.includes('.card-amount-pill {') && mobileSection.includes('font-size: 10px !important;'),
      'Mobile styles reduce .card-amount-pill size'
    );
    assert.ok(
      mobileSection.includes('.card-fare-badge {') && mobileSection.includes('padding: 6px 10px !important;'),
      'Mobile styles scale .card-fare-badge padding'
    );
  });
});

