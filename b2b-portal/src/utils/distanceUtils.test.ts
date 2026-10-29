import {
  calculateDistanceAndEta,
  formatEtaMinutes,
  DEFAULT_DISTANCE_KM,
  DEFAULT_ETA_MINUTES,
} from './distanceUtils';

export function runDistanceUtilsTests(): { passed: boolean; total: number; passedCount: number } {
  let passedCount = 0;
  const tests: Array<{ name: string; run: () => void }> = [
    {
      name: 'Formats minutes correctly',
      run: () => {
        if (formatEtaMinutes(0) !== '0 mins') throw new Error('formatEtaMinutes(0) failed');
        if (formatEtaMinutes(45) !== '45 mins') throw new Error('formatEtaMinutes(45) failed');
        if (formatEtaMinutes(60) !== '1 hr') throw new Error('formatEtaMinutes(60) failed');
        if (formatEtaMinutes(120) !== '2 hrs') throw new Error('formatEtaMinutes(120) failed');
        if (formatEtaMinutes(75) !== '1 hr 15 mins') throw new Error('formatEtaMinutes(75) failed');
      },
    },
    {
      name: 'Handles missing coordinates with defaults',
      run: () => {
        const res1 = calculateDistanceAndEta(null, null);
        if (res1.distanceKm !== DEFAULT_DISTANCE_KM || res1.etaMinutes !== DEFAULT_ETA_MINUTES) {
          throw new Error('Default fallback failed for null coordinates');
        }

        const res2 = calculateDistanceAndEta({ lat: 12.9716, lng: 77.5946 }, null);
        if (res2.distanceKm !== DEFAULT_DISTANCE_KM) {
          throw new Error('Default fallback failed for missing drop coordinates');
        }
      },
    },
    {
      name: 'Handles identical coordinates as 0 km and 0 mins',
      run: () => {
        const res = calculateDistanceAndEta(
          { lat: 12.9716, lng: 77.5946 },
          { lat: 12.9716, lng: 77.5946 }
        );
        if (res.distanceKm !== 0 || res.etaMinutes !== 0) {
          throw new Error(`Expected 0 km & 0 mins, received ${res.distanceKm} km & ${res.etaMinutes} mins`);
        }
      },
    },
    {
      name: 'Calculates reasonable distance and ETA for Bengaluru coordinates',
      run: () => {
        // Bangalore MG Road to Airport
        const res = calculateDistanceAndEta(
          { lat: 12.9716, lng: 77.5946 },
          { lat: 13.1986, lng: 77.7066 }
        );
        // Expect distance between 30 and 40 km, and ETA >= 60 mins
        if (res.distanceKm < 30 || res.distanceKm > 40) {
          throw new Error(`Expected distance between 30 and 40 km, got ${res.distanceKm}`);
        }
        if (res.etaMinutes < 60) {
          throw new Error(`Expected ETA >= 60 mins, got ${res.etaMinutes}`);
        }
        if (!res.formattedEta.includes('hr')) {
          throw new Error(`Expected formattedEta to include 'hr', got ${res.formattedEta}`);
        }
      },
    },
  ];

  for (const t of tests) {
    t.run();
    passedCount++;
  }

  return { passed: true, total: tests.length, passedCount };
}

// Self-executing validation on load
runDistanceUtilsTests();
