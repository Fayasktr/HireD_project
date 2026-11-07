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
    // Check that AddVehicleModal updates in-memory query cache directly
    assert.ok(
      addModalContent.includes("queryKey: ['companyVehicles']"),
      'Expected AddVehicleModal to update companyVehicles cache directly'
    );

    // Check invalidation includes QUERY_KEYS.vehicles.all without active-only restriction
    assert.ok(
      addModalContent.includes('queryKey: QUERY_KEYS.vehicles.all'),
      'Expected AddVehicleModal to invalidate QUERY_KEYS.vehicles.all'
    );
    assert.ok(
      !addModalContent.includes("refetchType: 'active'"),
      'AddVehicleModal must NOT use refetchType: active which prevents updating inactive screens'
    );

    // Check sidebar counts invalidation
    assert.ok(
      addModalContent.includes('DASHBOARD_COUNTS_QUERY_KEY'),
      'Expected AddVehicleModal to invalidate DASHBOARD_COUNTS_QUERY_KEY'
    );
  });

  it('BookDriverPage has zero staleTime, refetchOnMount always, and handles background fetching gracefully', () => {
    // Check staleTime: 0 and refetchOnMount: 'always'
    assert.ok(
      bookDriverContent.includes("queryKey: ['companyVehicles', accessToken]") &&
      bookDriverContent.includes('staleTime: 0') &&
      bookDriverContent.includes("refetchOnMount: 'always'"),
      'BookDriverPage vehiclesQuery must have staleTime: 0 and refetchOnMount: "always"'
    );

    // Check that hasNoVehicles only evaluates to true when not loading or refetching
    assert.ok(
      bookDriverContent.includes('isFleetLoading = vehiclesQuery.isLoading || (vehiclesQuery.isFetching && vehicles.length === 0)'),
      'BookDriverPage must protect against flashing EmptyFleetState while query is fetching'
    );

    // Check that AddVehicleModal is integrated for in-place vehicle onboarding
    assert.ok(
      bookDriverContent.includes('<AddVehicleModal'),
      'BookDriverPage must render AddVehicleModal for in-place vehicle registration'
    );
    assert.ok(
      bookDriverContent.includes('onAddVehicle={() => setIsAddVehicleModalOpen(true)}'),
      'EmptyFleetState on BookDriverPage must trigger in-place AddVehicleModal'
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
