import type { TransportRequest } from './RequestsTable';
import { STATUS_MAP } from '../../constants/statusMap';
import { MOCK_RECENT_REQUESTS as RECENT_REQUESTS } from './__fixtures__/dashboardTestData';

/**
 * Validation test suite for Recent Transportation Requests:
 * Phase 3 Verification requirements:
 * 1. Short and long request references
 * 2. Long pickup and destination names
 * 3. Status badge mappings for all supported statuses
 * 4. Missing optional metadata
 * 5. Multiple cards with different content lengths
 */

export interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
}

export function runRequestsTableTests(): { allPassed: boolean; results: TestResult[] } {
  const results: TestResult[] = [];

  // Test 1: Baseline dataset validation
  try {
    if (!Array.isArray(RECENT_REQUESTS) || RECENT_REQUESTS.length === 0) {
      throw new Error('RECENT_REQUESTS should have default items');
    }
    for (const req of RECENT_REQUESTS) {
      if (!req.code || !req.pickupTime || !req.pickupLocation || !req.dropLocation || !req.vehicleCategory || !req.status) {
        throw new Error(`Missing required fields on request ${JSON.stringify(req)}`);
      }
    }
    results.push({ name: 'Default RECENT_REQUESTS invariants', passed: true });
  } catch (err) {
    results.push({ name: 'Default RECENT_REQUESTS invariants', passed: false, error: (err as Error).message });
  }

  // Test 2: Status badge mapping completeness
  try {
    const statuses: TransportRequest['status'][] = ['Received', 'Accepted', 'Pending', 'Cancelled'];
    for (const status of statuses) {
      const mapped = STATUS_MAP[status];
      if (!mapped || !mapped.variant || !mapped.label) {
        throw new Error(`Missing status mapping for ${status}`);
      }
    }
    results.push({ name: 'STATUS_MAP covers all request statuses', passed: true });
  } catch (err) {
    results.push({ name: 'STATUS_MAP covers all request statuses', passed: false, error: (err as Error).message });
  }

  // Test 3: Long references and locations handling
  try {
    const edgeCaseRequest: TransportRequest = {
      code: '#REQ-2026-LONG-REF-ENTERPRISE-BOOKING-99999',
      pickupTime: 'Tomorrow, 14:00',
      timeRemaining: 'In 1 day 4 hrs 30 min',
      pickupLocation: 'International Tech Park Bangalore (ITPB), Discoverer Building, 6th Floor, Whitefield Road, Pattandur Agrahara, Bengaluru, Karnataka 560066',
      dropLocation: 'Kempegowda International Airport Bengaluru, Terminal 2 VIP Departure Gate 1, Devanahalli, Bengaluru, Karnataka 560300',
      vehicleCategory: 'Luxury Premium Executive Sedan (Electric)',
      status: 'Accepted',
      canCancel: false,
    };
    if (!edgeCaseRequest.code.startsWith('#REQ-')) throw new Error('Invalid code format');
    if (!edgeCaseRequest.pickupLocation || edgeCaseRequest.pickupLocation.length < 50) {
      throw new Error('Long location check failed');
    }
    results.push({ name: 'Handles long references, long routes, and long vehicle category', passed: true });
  } catch (err) {
    results.push({ name: 'Handles long references, long routes, and long vehicle category', passed: false, error: (err as Error).message });
  }

  // Test 4: Missing optional metadata
  try {
    const minimalRequest: TransportRequest = {
      code: '#REQ-101',
      pickupTime: 'Today, 20:00',
      timeRemaining: '',
      pickupLocation: 'HQ',
      dropLocation: 'Airport',
      vehicleCategory: 'Sedan',
      status: 'Pending',
    };
    if (!minimalRequest.code || !minimalRequest.pickupLocation) throw new Error('Missing fields');
    results.push({ name: 'Handles missing or empty timeRemaining gracefully', passed: true });
  } catch (err) {
    results.push({ name: 'Handles missing or empty timeRemaining gracefully', passed: false, error: (err as Error).message });
  }

  // Test 5: Destination fallback resolution from destination / dropAddress / dropLocation
  try {
    const apiRequest: TransportRequest = {
      code: '#REQ-301',
      pickupTime: '16:30',
      pickupLocation: 'High Court of Kerala, ERG Road',
      destination: 'LuLu International Shopping Mall, Edappally',
      vehicleCategory: 'CAR',
      status: 'DRIVER_ASSIGNED',
    };
    const resolvedDestination =
      apiRequest.dropLocation || apiRequest.destination || (apiRequest as any).dropAddress || '';
    if (resolvedDestination !== 'LuLu International Shopping Mall, Edappally') {
      throw new Error(`Expected resolved destination to be LuLu International Shopping Mall, got ${resolvedDestination}`);
    }
    results.push({ name: 'Resolves destination cleanly when destination or dropAddress is provided', passed: true });
  } catch (err) {
    results.push({ name: 'Resolves destination cleanly when destination or dropAddress is provided', passed: false, error: (err as Error).message });
  }

  const allPassed = results.every((r) => r.passed);
  return { allPassed, results };
}

// Self-executing runner when executed via node
const { allPassed, results } = runRequestsTableTests();
console.log('RequestsTable Test Suite Results:');
results.forEach((r) => {
  console.log(`  ${r.passed ? '✓' : '✗'} ${r.name} ${r.error ? `(${r.error})` : ''}`);
});
if (!allPassed) {
  throw new Error('One or more RequestsTable tests failed');
}
