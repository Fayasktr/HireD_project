import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';

describe('Active Trips Enhancements Verification', () => {
  const root = process.cwd().endsWith('b2b-portal')
    ? process.cwd()
    : path.join(process.cwd(), 'b2b-portal');

  const cardPath = path.resolve(root, 'src/components/active-trips/ActiveTripCard.tsx');
  const cardContent = fs.readFileSync(cardPath, 'utf8');

  const dataPath = path.resolve(root, 'src/components/active-trips/activeTripsData.ts');
  const dataContent = fs.readFileSync(dataPath, 'utf8');

  const hookPath = path.resolve(root, 'src/hooks/useTripRequests.ts');
  const hookContent = fs.readFileSync(hookPath, 'utf8');

  const pagePath = path.resolve(root, 'src/pages/ActiveTripsPage.tsx');
  const pageContent = fs.readFileSync(pagePath, 'utf8');

  it('1. removes driver rating from ActiveTripCard', () => {
    assert.ok(
      !cardContent.includes('driver-rating'),
      'driver-rating class must be removed'
    );
    assert.ok(
      !cardContent.includes('trip.driver.rating'),
      'trip.driver.rating must not be rendered in card'
    );
  });

  it('2. displays only distance and eta without ~ and left suffix', () => {
    assert.ok(
      !dataContent.includes('~${distanceKm} km left'),
      'mapApiToActiveTripItem must not format distance with ~ and left'
    );
    assert.ok(
      dataContent.includes('distanceDisplay: `${distanceKm} km`'),
      'distanceDisplay must format as `${distanceKm} km`'
    );
  });

  it('3. displays driver phone number and click-to-call instead of chauffeur completed trips', () => {
    assert.ok(
      !cardContent.includes('Completed Trips'),
      'Completed Trips text must not be rendered in driver row'
    );
    assert.ok(
      cardContent.includes('driver-phone-link'),
      'Driver phone link must be rendered'
    );
    assert.ok(
      cardContent.includes('href={`tel:${trip.driver.phone}`}'),
      'Driver phone must have click-to-call tel: link'
    );
  });

  it('4. styles additional notes with small div and character truncation', () => {
    assert.ok(
      cardContent.includes('trip-notes-pill'),
      'Notes pill class must exist in card'
    );
    assert.ok(
      cardContent.includes('trip-notes-text'),
      'Notes text wrapper must exist in card'
    );
  });

  it('5. removes ASSIGNED & EN ROUTE status tag from card top row', () => {
    assert.ok(
      !cardContent.includes('trip-status-pill'),
      'trip-status-pill must be removed from ActiveTripCard'
    );
  });

  it('6. disables active trips interval polling and only fetches on mount/refresh', () => {
    assert.ok(
      !pageContent.includes('refetchInterval: 12000'),
      'ActiveTripsPage must not poll with 12000ms interval'
    );
    assert.ok(
      hookContent.includes('refetchInterval = false'),
      'useActiveTrips must default refetchInterval to false'
    );
  });

  it('7. maps and renders accepted trip amount from API response', () => {
    assert.ok(
      dataContent.includes('rawTripAmount') || dataContent.includes('item.tripAmount'),
      'mapApiToActiveTripItem must extract tripAmount from API item'
    );
    assert.ok(
      cardContent.includes('trip-amount-pill'),
      'trip-amount-pill must be rendered in ActiveTripCard'
    );
    assert.ok(
      cardContent.includes('Accepted:'),
      'Accepted amount label must be displayed'
    );
  });

  it('8. removes filter button and drawer from ActiveTripsPage and keeps only pagination', () => {
    assert.ok(
      !pageContent.includes('toolbar-filter-btn'),
      'toolbar-filter-btn must be removed from ActiveTripsPage'
    );
    assert.ok(
      !pageContent.includes('<ActiveTripsFilterDrawer'),
      'ActiveTripsFilterDrawer must be removed from ActiveTripsPage'
    );
    assert.ok(
      pageContent.includes('<Pagination'),
      'Pagination must be rendered at bottom'
    );
  });
});
