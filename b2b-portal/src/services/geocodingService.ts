export interface GeocodingResult {
  placeId: string;
  displayName: string;
  shortName: string;
  lat: number;
  lng: number;
  type?: string;
}

/**
 * Common corporate hubs in Bengaluru for instant fallback or autocomplete bootstrapping
 */
export const POPULAR_CORPORATE_HUBS: GeocodingResult[] = [
  {
    placeId: 'hub-1',
    shortName: 'Kempegowda International Airport (BLR)',
    displayName: 'Kempegowda International Airport, Terminal 1 & 2, Devanahalli, Bengaluru, Karnataka 560300',
    lat: 13.1986,
    lng: 77.7066,
    type: 'airport',
  },
  {
    placeId: 'hub-2',
    shortName: 'Manyata Embassy Business Park',
    displayName: 'Manyata Embassy Business Park, Outer Ring Road, Nagavara, Bengaluru, Karnataka 560045',
    lat: 13.0475,
    lng: 77.6212,
    type: 'commercial',
  },
  {
    placeId: 'hub-3',
    shortName: 'International Tech Park Bangalore (ITPL)',
    displayName: 'ITPL, Whitefield Main Road, Pattandur Agrahara, Whitefield, Bengaluru, Karnataka 560066',
    lat: 12.9863,
    lng: 77.7314,
    type: 'commercial',
  },
  {
    placeId: 'hub-4',
    shortName: 'Electronic City Phase 1 (Infosys/Wipro Hub)',
    displayName: 'Electronic City Phase 1, Hosur Road, Bengaluru, Karnataka 560100',
    lat: 12.8452,
    lng: 77.6602,
    type: 'commercial',
  },
  {
    placeId: 'hub-5',
    shortName: 'RMZ Ecoworld / EcoSpace Technology Park',
    displayName: 'RMZ Ecoworld, Bellandur, Outer Ring Road, Bengaluru, Karnataka 560103',
    lat: 12.9248,
    lng: 77.6836,
    type: 'commercial',
  },
  {
    placeId: 'hub-6',
    shortName: 'Indiranagar 100ft Road (Executive Transit Hub)',
    displayName: 'Indiranagar 100 Feet Road, HAL 2nd Stage, Bengaluru, Karnataka 560038',
    lat: 12.9719,
    lng: 77.6412,
    type: 'transit',
  },
  {
    placeId: 'hub-7',
    shortName: 'MG Road Metro & Corporate Center',
    displayName: 'Mahatma Gandhi Road, Ashok Nagar, Bengaluru, Karnataka 560001',
    lat: 12.9756,
    lng: 77.6066,
    type: 'commercial',
  },
];

/**
 * Deduplicate results by placeId, exact coordinate proximity, and normalized name
 */
export function deduplicateLocations(locations: GeocodingResult[]): GeocodingResult[] {
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();
  const uniqueList: GeocodingResult[] = [];

  for (const item of locations) {
    if (seenIds.has(item.placeId)) continue;
    seenIds.add(item.placeId);

    // Coordinate hash rounded to ~100 meters (0.001 deg)
    const coordKey = `${item.lat.toFixed(3)},${item.lng.toFixed(3)}`;
    const nameKey = item.shortName.toLowerCase().replace(/[^a-z0-9]/g, '');

    const combinedKey = `${nameKey}-${coordKey}`;
    if (seenKeys.has(combinedKey)) continue;
    seenKeys.add(combinedKey);

    uniqueList.push(item);
  }

  return uniqueList;
}

/**
 * Search locations via OpenStreetMap Nominatim with deduplication
 */
export async function searchLocationsApi(
  query: string,
  signal?: AbortSignal
): Promise<GeocodingResult[]> {
  const trimmed = query.trim();
  if (!trimmed || trimmed.length < 2) {
    return POPULAR_CORPORATE_HUBS;
  }

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
      trimmed
    )}&addressdetails=1&limit=10`;

    const res = await fetch(url, {
      signal,
      headers: {
        'Accept-Language': 'en',
      },
    });

    if (!res.ok) {
      // If API fails or throttles, fallback to matching popular hubs
      return filterLocalHubs(trimmed);
    }

    interface NominatimItem {
      place_id: number | string;
      display_name: string;
      lat: string;
      lon: string;
      type?: string;
      name?: string;
      address?: Record<string, string>;
    }

    const data: NominatimItem[] = await res.json();
    if (!Array.isArray(data) || data.length === 0) {
      return filterLocalHubs(trimmed);
    }

    const mapped: GeocodingResult[] = data.map((d) => {
      const parts = d.display_name.split(',').map((p) => p.trim());
      const shortName = d.name || parts[0] || d.display_name;
      const cleanParts = parts.filter((_, idx) => idx < 4).join(', ');

      return {
        placeId: String(d.place_id),
        shortName: shortName,
        displayName: cleanParts || d.display_name,
        lat: parseFloat(d.lat),
        lng: parseFloat(d.lon),
        type: d.type || 'location',
      };
    });

    return deduplicateLocations(mapped);
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw err;
    }
    return filterLocalHubs(trimmed);
  }
}

/**
 * Reverse geocode latitude and longitude into human-readable address
 */
export async function reverseGeocodeApi(
  lat: number,
  lng: number,
  signal?: AbortSignal
): Promise<string> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`;
    const res = await fetch(url, {
      signal,
      headers: {
        'Accept-Language': 'en',
      },
    });

    if (!res.ok) {
      return 'Pinned Point on Map';
    }

    const data = await res.json();
    if (data && data.display_name) {
      const parts: string[] = data.display_name.split(',').map((s: string) => s.trim());
      // Return first 3-4 segments to avoid gigantic strings
      return parts.slice(0, 4).join(', ');
    }

    return 'Selected Location on Map';
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw err;
    }
    return 'Selected Location on Map';
  }
}

function filterLocalHubs(query: string): GeocodingResult[] {
  const q = query.toLowerCase();
  const matched = POPULAR_CORPORATE_HUBS.filter(
    (h) => h.shortName.toLowerCase().includes(q) || h.displayName.toLowerCase().includes(q)
  );
  return matched.length > 0 ? matched : POPULAR_CORPORATE_HUBS.slice(0, 4);
}
