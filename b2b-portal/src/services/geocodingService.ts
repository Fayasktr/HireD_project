/**
 * Source: Google Maps Platform Code Assist
 * Geocoding & Places Service for HireD B2B Portal
 * Powered exclusively by Google Maps Platform (Places API New & Geocoder)
 */

export interface GeocodingResult {
  placeId: string;
  displayName: string;
  shortName: string;
  lat: number;
  lng: number;
  type?: string;
}

/**
 * Common corporate hubs in Bengaluru for instant autocomplete bootstrapping & offline fallback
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
 * Search locations and collect coordinates via Google Maps Platform Places API (New) & Geocoder
 */
export async function searchLocationsApi(
  query: string,
  _signal?: AbortSignal
): Promise<GeocodingResult[]> {
  const trimmed = query.trim();
  if (!trimmed || trimmed.length < 2) {
    return POPULAR_CORPORATE_HUBS;
  }

  // Check if Google Maps JS SDK is loaded
  if (typeof window !== 'undefined' && window.google?.maps) {
    // 1. Places API (New) - AutocompleteSuggestion (Standard replacement for post-March 2025 projects)
    const placesLib = window.google.maps.places as Record<string, unknown> | undefined;
    const AutocompleteSuggestion = placesLib?.AutocompleteSuggestion as
      | {
          fetchAutocompleteSuggestions: (req: { input: string }) => Promise<{
            suggestions: Array<{
              placePrediction?: {
                placeId?: string;
                text?: { text: string };
                mainText?: { text: string };
                toPlace: () => {
                  id?: string;
                  displayName?: string;
                  formattedAddress?: string;
                  location?: { lat: () => number; lng: () => number };
                  fetchFields: (opts: { fields: string[] }) => Promise<void>;
                };
              };
            }>;
          }>;
        }
      | undefined;

    if (AutocompleteSuggestion?.fetchAutocompleteSuggestions) {
      try {
        const response = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: trimmed,
        });

        if (response?.suggestions && response.suggestions.length > 0) {
          const topSuggestions = response.suggestions.slice(0, 5);
          const resolvedItems: GeocodingResult[] = [];

          for (const item of topSuggestions) {
            const pred = item.placePrediction;
            if (!pred) continue;
            try {
              const place = pred.toPlace();
              await place.fetchFields({
                fields: ['location', 'displayName', 'formattedAddress'],
              });
              if (place.location) {
                resolvedItems.push({
                  placeId: pred.placeId || place.id || `${place.location.lat()},${place.location.lng()}`,
                  shortName: pred.mainText?.text || place.displayName || pred.text?.text || trimmed,
                  displayName: place.formattedAddress || pred.text?.text || trimmed,
                  lat: place.location.lat(),
                  lng: place.location.lng(),
                  type: 'location',
                });
              }
            } catch {
              // Ignore single place resolution failure
            }
          }

          if (resolvedItems.length > 0) {
            return deduplicateLocations(resolvedItems);
          }
        }
      } catch {
        // Fallback to Geocoder below
      }
    }

    // 2. Direct Google Maps Geocoder by address string
    if (window.google.maps.Geocoder) {
      try {
        const googleResults = await new Promise<GeocodingResult[]>((resolve) => {
          const geocoder = new window.google.maps.Geocoder();
          geocoder.geocode({ address: trimmed }, (results, status) => {
            if (
              status === window.google.maps.GeocoderStatus.OK &&
              results &&
              results.length > 0
            ) {
              const mapped: GeocodingResult[] = results.map((r: google.maps.GeocoderResult) => {
                const lat = r.geometry.location.lat();
                const lng = r.geometry.location.lng();
                const parts = r.formatted_address.split(',').map((p) => p.trim());
                const shortName = parts[0] || r.formatted_address;
                return {
                  placeId: r.place_id || `${lat},${lng}`,
                  shortName,
                  displayName: r.formatted_address,
                  lat,
                  lng,
                  type: r.types?.[0] || 'location',
                };
              });
              resolve(deduplicateLocations(mapped));
            } else {
              resolve([]);
            }
          });
        });

        if (googleResults.length > 0) {
          return googleResults;
        }
      } catch {
        // Fallback to corporate hubs below
      }
    }
  }

  // Graceful fallback to corporate hubs if SDK is loading or billing pending
  return filterLocalHubs(trimmed);
}

/**
 * Reverse geocode latitude and longitude into human-readable address via Google Maps Geocoder
 */
export async function reverseGeocodeApi(
  lat: number,
  lng: number,
  _signal?: AbortSignal
): Promise<string> {
  if (typeof window !== 'undefined' && window.google?.maps?.Geocoder) {
    try {
      const googleAddress = await new Promise<string | null>((resolve) => {
        const geocoder = new window.google.maps.Geocoder();
        geocoder.geocode({ location: { lat, lng } }, (results, status) => {
          if (
            status === window.google.maps.GeocoderStatus.OK &&
            results &&
            results[0]
          ) {
            resolve(results[0].formatted_address);
          } else {
            resolve(null);
          }
        });
      });

      if (googleAddress) {
        return googleAddress;
      }
    } catch {
      return 'Selected Location on Map';
    }
  }

  return 'Selected Location on Map';
}

function filterLocalHubs(query: string): GeocodingResult[] {
  const q = query.toLowerCase();
  const matched = POPULAR_CORPORATE_HUBS.filter(
    (h) => h.shortName.toLowerCase().includes(q) || h.displayName.toLowerCase().includes(q)
  );
  return matched.length > 0 ? matched : POPULAR_CORPORATE_HUBS.slice(0, 4);
}
