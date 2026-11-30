import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('Vehicle Cache Invalidation & Seamless State Synchronization', () => {
  const addModalPath = path.resolve(__dirname, '../src/components/dashboard/AddVehicleModal.tsx');
  const bookDriverPagePath = path.resolve(__dirname, '../src/pages/BookDriverPage.tsx');
  const fleetPagePath = path.resolve(__dirname, '../src/pages/FleetVehiclesPage.tsx');
  const useVehiclesPath = path.resolve(__dirname, '../src/hooks/useVehicles.ts');

  const addModalContent = fs.readFileSync(addModalPath, 'utf8');
  const bookDriverContent = fs.readFileSync(bookDriverPagePath, 'utf8');
  const fleetPageContent = fs.readFileSync(fleetPagePath, 'utf8');
  const useVehiclesContent = fs.readFileSync(useVehiclesPath, 'utf8');

  it('AddVehicleModal invalidates all vehicle queries and updates in-memory cache directly on add and update', () => {
    assert.ok(
      addModalContent.includes("queryKey: ['companyVehicles']"),
      'Expected AddVehicleModal to update companyVehicles cache directly'
    );
    assert.ok(
      addModalContent.includes('queryKey: QUERY_KEYS.vehicles.all'),
      'Expected AddVehicleModal to invalidate QUERY_KEYS.vehicles.all'
    );
    assert.ok(
      !addModalContent.includes("refetchType: 'active'"),
      'AddVehicleModal must NOT use refetchType: active which prevents updating inactive screens'
    );
    assert.ok(
      addModalContent.includes('DASHBOARD_COUNTS_QUERY_KEY'),
      'Expected AddVehicleModal to invalidate DASHBOARD_COUNTS_QUERY_KEY'
    );
  });

  it('BookDriverPage syncs fleet and dashboard count caches when inline vehicles are created during booking', () => {
    assert.ok(
      bookDriverContent.includes("queryKey: ['companyVehicles', accessToken]") &&
        bookDriverContent.includes('staleTime: 0') &&
        bookDriverContent.includes("refetchOnMount: 'always'"),
      'BookDriverPage vehiclesQuery must have staleTime: 0 and refetchOnMount: "always"'
    );

    assert.ok(
      bookDriverContent.includes('QUERY_KEYS.vehicles.all') &&
        bookDriverContent.includes('QUERY_KEYS.vehicles.searchRoot') &&
        bookDriverContent.includes('invalidateCounts()'),
      'BookDriverPage invalidates fleet queries and sidebar counts after submitting inline vehicles'
    );
  });

  it('FleetVehiclesPage synchronizes cache and invalidates all vehicle queries on add, edit, and delete', () => {
    assert.ok(
      fleetPageContent.includes('queryKey: QUERY_KEYS.vehicles.all'),
      'FleetVehiclesPage must invalidate QUERY_KEYS.vehicles.all'
    );
    assert.ok(
      fleetPageContent.includes('DASHBOARD_COUNTS_QUERY_KEY'),
      'FleetVehiclesPage must invalidate DASHBOARD_COUNTS_QUERY_KEY'
    );
    assert.ok(
      fleetPageContent.includes("queryKey: ['companyVehicles']"),
      'FleetVehiclesPage must update companyVehicles cache directly'
    );
  });

  it('useCompanyVehicles hook uses staleTime: 0 and refetchOnMount: always', () => {
    assert.ok(
      useVehiclesContent.includes('staleTime: 0') &&
        useVehiclesContent.includes("refetchOnMount: 'always'"),
      'useCompanyVehicles must have staleTime: 0 and refetchOnMount: "always"'
    );
  });
});
