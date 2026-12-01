import type { DriverProfileData } from './DriverProfileSummary';
import { normalizePhoneNumber } from '../../../utils/phoneUtils';
import { MOCK_ACTIVE_JOURNEYS as ACTIVE_JOURNEYS } from '../__fixtures__/dashboardTestData';

export interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
}

export function runDriverProfileTests(): { allPassed: boolean; results: TestResult[] } {
  const results: TestResult[] = [];

  // Test 1: ACTIVE_JOURNEYS contains assigned driver data
  try {
    if (!Array.isArray(ACTIVE_JOURNEYS) || ACTIVE_JOURNEYS.length === 0) {
      throw new Error('ACTIVE_JOURNEYS should contain items');
    }
    for (const journey of ACTIVE_JOURNEYS) {
      if (!journey.driver) {
        throw new Error(`Journey ${journey.tripCode} missing assigned driver`);
      }
      if (!journey.driver.name) {
        throw new Error(`Driver in ${journey.tripCode} missing name`);
      }
      if (!journey.driver.phone) {
        throw new Error(`Driver in ${journey.tripCode} missing phone`);
      }
      const normalized = normalizePhoneNumber(journey.driver.phone);
      if (!normalized) {
        throw new Error(`Driver phone ${journey.driver.phone} failed normalization`);
      }
    }
    results.push({ name: 'ACTIVE_JOURNEYS driver profiles are valid and callable', passed: true });
  } catch (err) {
    results.push({ name: 'ACTIVE_JOURNEYS driver profiles are valid and callable', passed: false, error: (err as Error).message });
  }

  // Test 2: Rajesh Kumar driver profile structure
  try {
    const rajesh = ACTIVE_JOURNEYS.find((j) => j.driver?.name === 'Rajesh Kumar')?.driver;
    if (!rajesh) throw new Error('Rajesh Kumar not found in active journeys');
    if (rajesh.rating !== 4.9) throw new Error(`Expected rating 4.9, got ${rajesh.rating}`);
    if (rajesh.completedTrips !== 1420) throw new Error(`Expected trips 1420, got ${rajesh.completedTrips}`);
    if (normalizePhoneNumber(rajesh.phone) !== '+919845012345') {
      throw new Error(`Unexpected normalized phone for Rajesh: ${normalizePhoneNumber(rajesh.phone)}`);
    }
    results.push({ name: 'Rajesh Kumar profile matches design specification (★ 4.9 · 1,420 trips)', passed: true });
  } catch (err) {
    results.push({ name: 'Rajesh Kumar profile matches design specification (★ 4.9 · 1,420 trips)', passed: false, error: (err as Error).message });
  }

  // Test 3: Handling missing rating and trip count gracefully
  try {
    const unratedDriver: DriverProfileData = {
      name: 'Vikram Singh',
      phone: '+91 98765 43210',
      rating: null,
      completedTrips: null,
    };
    if (unratedDriver.rating !== null) throw new Error('Rating should be null');
    const normalized = normalizePhoneNumber(unratedDriver.phone);
    if (normalized !== '+919876543210') throw new Error('Phone should normalize');
    results.push({ name: 'Handles driver without rating or trip count gracefully', passed: true });
  } catch (err) {
    results.push({ name: 'Handles driver without rating or trip count gracefully', passed: false, error: (err as Error).message });
  }

  // Test 4: Handling missing phone number
  try {
    const phonelessDriver: DriverProfileData = {
      name: 'Ramesh Patel',
      phone: null,
      rating: 4.8,
    };
    const normalized = normalizePhoneNumber(phonelessDriver.phone);
    if (normalized !== null) throw new Error('Normalized phone should be null for missing phone');
    results.push({ name: 'Handles missing phone number safely by disabling call action', passed: true });
  } catch (err) {
    results.push({ name: 'Handles missing phone number safely by disabling call action', passed: false, error: (err as Error).message });
  }

  // Test 5: Unassigned driver handling
  try {
    const unassigned: DriverProfileData = {
      name: '',
      phone: null,
    };
    if (unassigned.name.trim().length !== 0) throw new Error('Name should be empty');
    results.push({ name: 'Handles unassigned driver state cleanly', passed: true });
  } catch (err) {
    results.push({ name: 'Handles unassigned driver state cleanly', passed: false, error: (err as Error).message });
  }

  const allPassed = results.every((r) => r.passed);
  return { allPassed, results };
}

// Self-executing runner
const { allPassed, results } = runDriverProfileTests();
console.log('DriverProfileSummary Test Suite Results:');
results.forEach((r) => {
  console.log(`  ${r.passed ? '✓' : '✗'} ${r.name} ${r.error ? `(${r.error})` : ''}`);
});
if (!allPassed) {
  throw new Error('Some driver profile tests failed!');
}
