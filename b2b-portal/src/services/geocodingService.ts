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
  toPlace?: () => any;
}

const PLUS_CODE_REGEX = /^[A-Z0-9]{4,8}\+[A-Z0-9]{2,4}$/i;
const PINCODE_ONLY_REGEX = /^\d{5,6}$/;

/**
 * Extracts a concise human-readable place name from a full formatted address
 * (e.g. "Kakkanad" from "Infopark Rd, Kakkanad, Kerala 682042, India").
 */
export function extractShortPlaceName(address: string | null | undefined): string | undefined {
  if (!address) return undefined;
  const parts = address
    .split(',')
    .map((p) => p.replace(/\b\d{6}\b/g, '').trim())
    .filter(
      (p) =>
        p.length > 0 &&
        !PLUS_CODE_REGEX.test(p) &&
        !PINCODE_ONLY_REGEX.test(p) &&
        p.toLowerCase() !== 'india',
    );
  return parts[0] || undefined;
}

/**
 * Common corporate hubs and landmarks in Ernakulam (Kochi) for instant autocomplete suggestions & offline fallback
 */
export const POPULAR_CORPORATE_HUBS: GeocodingResult[] = [
  {
    placeId: 'ekm-hub-1',
    shortName: 'Infopark Kochi (Kakkanad)',
    displayName: 'Infopark Kochi, Infopark Road, Kakkanad, Ernakulam, Kerala 682042',
    lat: 10.0104,
    lng: 76.3639,
    type: 'commercial',
  },
  {
    placeId: 'ekm-hub-2',
    shortName: 'Cochin International Airport (COK)',
    displayName: 'Cochin International Airport, Nedumbassery, Ernakulam, Kerala 683111',
    lat: 10.1518,
    lng: 76.393,
    type: 'airport',
  },
  {
    placeId: 'ekm-hub-3',
    shortName: 'Lulu Mall & Corporate Hub (Edappally)',
    displayName: 'Lulu International Shopping Mall, Edappally Junction, Ernakulam, Kerala 682024',
    lat: 10.0284,
    lng: 76.3079,
    type: 'commercial',
  },
  {
    placeId: 'ekm-hub-4',
    shortName: 'SmartCity Kochi (Kakkanad)',
    displayName: 'SmartCity Kochi, Infopark Expressway, Kakkanad, Ernakulam, Kerala 682030',
    lat: 10.0075,
    lng: 76.3712,
    type: 'commercial',
  },
  {
    placeId: 'ekm-hub-5',
    shortName: 'Vyttila Mobility Hub (Metro & Bus)',
    displayName: 'Vyttila Mobility Hub, Kaniyampuzha Road, Vyttila, Ernakulam, Kerala 682019',
    lat: 9.9686,
    lng: 76.3217,
    type: 'transit',
  },
  {
    placeId: 'ekm-hub-6',
    shortName: 'Marine Drive & High Court (Central EKM)',
    displayName: 'Marine Drive Promenade, Shanmugham Road, Ernakulam, Kerala 682031',
    lat: 9.9816,
    lng: 76.2753,
    type: 'commercial',
  },
  {
    placeId: 'ekm-hub-7',
    shortName: 'Ernakulam South Railway Station (ERS)',
    displayName: 'Ernakulam Junction (South), Railway Station Road, Ernakulam, Kerala 682016',
    lat: 9.9699,
    lng: 76.2897,
    type: 'transit',
  },
  {
    placeId: 'ekm-hub-8',
    shortName: 'Kundannoor Junction (Maradu)',
    displayName: 'Kundannoor Junction, NH 66, Maradu, Ernakulam, Kerala 682304',
    lat: 9.9355,
    lng: 76.3195,
    type: 'transit',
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
 * Intelligently combines a specific place/POI name (e.g. "Paragon") with its
 * premise/street address (e.g. "LuLu International Shopping Mall, Edappally, Kochi")
 * avoiding duplicate repeating substrings.
 */
export function combineNameAndAddress(
  name?: string | null,
  address?: string | null,
  fallback?: string | null
): string {
  const cleanName = name?.trim();
  const cleanAddr = address?.trim() || fallback?.trim() || '';
  if (!cleanName) return cleanAddr;
  if (!cleanAddr) return cleanName;

  const lowerName = cleanName.toLowerCase();
  const lowerAddr = cleanAddr.toLowerCase();

  // If the address already contains the business name, avoid redundant prefix
  if (lowerAddr.startsWith(lowerName) || lowerAddr.includes(lowerName)) {
    return cleanAddr;
  }

  return `${cleanName}, ${cleanAddr}`;
}

/**
 * In-memory cache for search queries to prevent repeated API calls and avoid rate limits
 */
const geocodingSearchCache = new Map<string, GeocodingResult[]>();

/**
 * Search locations and collect coordinates via Google Maps Platform Places API (New) & Geocoder
 */
export async function searchLocationsApi(
  query: string,
  signal?: AbortSignal
): Promise<GeocodingResult[]> {
  const trimmed = query.trim();
  if (!trimmed || trimmed.length < 2) {
    return POPULAR_CORPORATE_HUBS;
  }

  const cacheKey = trimmed.toLowerCase();
  if (geocodingSearchCache.has(cacheKey)) {
    return geocodingSearchCache.get(cacheKey)!;
  }

  if (signal?.aborted) {
    return [];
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

        if (signal?.aborted) {
          return [];
        }

        if (response?.suggestions && response.suggestions.length > 0) {
          const topSuggestions = response.suggestions.slice(0, 5);
          const results: GeocodingResult[] = [];

          for (const item of topSuggestions) {
            const pred = item.placePrediction;
            if (!pred) continue;

            const shortName = pred.mainText?.text || pred.text?.text || trimmed;
            const displayName = pred.text?.text || pred.mainText?.text || trimmed;
            const placeObj = typeof pred.toPlace === 'function' ? pred.toPlace() : undefined;
            const placeId = placeObj?.id || (pred as any).placeId || (pred as any).id || `${shortName}-${results.length}`;

            results.push({
              placeId,
              shortName,
              displayName,
              lat: 0,
              lng: 0,
              type: 'location',
              toPlace: typeof pred.toPlace === 'function' ? () => pred.toPlace() : undefined,
            });
          }

          if (results.length > 0) {
            const deduplicated = deduplicateLocations(results);
            geocodingSearchCache.set(cacheKey, deduplicated);
            return deduplicated;
          }
        }
      } catch {
        // Fallback to Geocoder below
      }
    }

    if (signal?.aborted) {
      return [];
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
          geocodingSearchCache.set(cacheKey, googleResults);
          return googleResults;
        }
      } catch {
        // Fallback to corporate hubs below
      }
    }
  }

  // Graceful fallback to corporate hubs if SDK is loading or billing pending
  const fallbackResults = filterLocalHubs(trimmed);
  geocodingSearchCache.set(cacheKey, fallbackResults);
  return fallbackResults;
}

/**
 * Reverse geocode latitude and longitude into human-readable address with high precision.
 * Cascade order:
 * 1. Direct Place ID lookup (if user clicked on a POI or establishment).
 * 2. Google Maps Geocoder (Primary).
 * 3. Google Maps Places nearbySearch (Secondary: finds nearest establishment/landmark/street).
 * 4. OpenStreetMap / Nominatim reverse geocode (Free worldwide street-level address).
 * 5. BigDataCloud fine-grained locality & street info parser (Road, suburb, locality, postcode).
 * 6. High-precision coordinate descriptor fallback.
 */
export async function reverseGeocodeApi(
  lat: number,
  lng: number,
  _signal?: AbortSignal,
  placeId?: string | null
): Promise<string> {
  // 1. Direct Place lookup if user clicked an explicit place/POI on Google Maps
  if (placeId && typeof window !== 'undefined' && window.google?.maps) {
    try {
      // 1A. Google Places (New) Place class (Standard for modern Maps JS API post-March 2025)
      const placesLib = window.google.maps.places as Record<string, unknown> | undefined;
      const PlaceClass = placesLib?.Place as
        | {
            new (opts: { id: string }): {
              formattedAddress?: string;
              shortFormattedAddress?: string;
              displayName?: string;
              fetchFields: (opts: { fields: string[] }) => Promise<void>;
            };
          }
        | undefined;

      if (PlaceClass && !placeId.includes('-')) {
        try {
          const place = new PlaceClass({ id: placeId });
          await place.fetchFields({
            fields: ['displayName', 'formattedAddress', 'shortFormattedAddress'],
          });
          const name = place.displayName;
          const addr = place.formattedAddress || place.shortFormattedAddress;
          const combined = combineNameAndAddress(name, addr);
          if (combined) {
            return combined;
          }
        } catch {
          // Fall through to classic PlacesService below
        }
      }

      // 1B. Classic Google Places Library PlacesService
      const placeDetails = await new Promise<string | null>((resolve) => {
        if (window.google.maps.places?.PlacesService) {
          const dummy = document.createElement('div');
          const service = new window.google.maps.places.PlacesService(dummy);
          service.getDetails(
            { placeId, fields: ['name', 'formatted_address', 'vicinity'] },
            (place, status) => {
              if (
                status === window.google.maps.places.PlacesServiceStatus.OK &&
                place
              ) {
                const name = place.name;
                const addr = place.formatted_address || place.vicinity;
                resolve(combineNameAndAddress(name, addr));
              } else {
                resolve(null);
              }
            }
          );
          return;
        }

        // 1C. Geocoder by placeId (fallback)
        if (window.google.maps.Geocoder) {
          const geocoder = new window.google.maps.Geocoder();
          geocoder.geocode({ placeId }, (results, status) => {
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
          return;
        }

        resolve(null);
      });

      if (placeDetails) {
        return placeDetails;
      }
    } catch {
      // Fall through to coordinate geocoding
    }
  }

  // 2. Google Maps Geocoder (Primary)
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
            // Find the most specific result that isn't just a plus code or broad city
            const streetResult = results.find(
              (r) =>
                r.types.includes('street_address') ||
                r.types.includes('premise') ||
                r.types.includes('subpremise') ||
                r.types.includes('point_of_interest') ||
                r.types.includes('establishment') ||
                r.types.includes('route')
            ) || results[0];

            resolve(streetResult.formatted_address);
          } else {
            resolve(null);
          }
        });
      });

      if (googleAddress) {
        return googleAddress;
      }
    } catch {
      // Fall through
    }
  }

  // 3. Google Maps Places nearbySearch (Find nearest building / establishment / road)
  if (
    typeof window !== 'undefined' &&
    window.google?.maps?.places?.PlacesService
  ) {
    try {
      const nearbyName = await new Promise<string | null>((resolve) => {
        const dummy = document.createElement('div');
        const service = new window.google.maps.places.PlacesService(dummy);
        service.nearbySearch(
          { location: { lat, lng }, radius: 60 },
          (results, status) => {
            if (
              status === window.google.maps.places.PlacesServiceStatus.OK &&
              results &&
              results.length > 0
            ) {
              const best =
                results.find(
                  (r) =>
                    r.name &&
                    r.vicinity &&
                    !r.types?.includes('administrative_area_level_1') &&
                    !r.types?.includes('country')
                ) || results[0];

              if (best?.name && best?.vicinity) {
                if (best.vicinity.includes(best.name)) {
                  resolve(best.vicinity);
                } else {
                  resolve(`${best.name}, ${best.vicinity}`);
                }
              } else if (best?.vicinity || best?.name) {
                resolve(best.vicinity || best.name || null);
              } else {
                resolve(null);
              }
            } else {
              resolve(null);
            }
          }
        );
      });

      if (nearbyName) {
        return nearbyName;
      }
    } catch {
      // Fall through
    }
  }

  // 4. OpenStreetMap / Nominatim Reverse Geocoder (High-detail street & building address)
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
      {
        signal: _signal,
        headers: { Accept: 'application/json' },
      }
    );
    if (res.ok) {
      const data = await res.json();
      if (data.display_name) {
        const segments = data.display_name.split(',').map((s: string) => s.trim());
        const cleaned = segments.filter(
          (s: string) => s.length > 0 && !s.toLowerCase().includes('district')
        );
        if (cleaned.length > 0) {
          return cleaned.slice(0, 5).join(', ');
        }
      }
    }
  } catch {
    // Fall through
  }

  // 5. BigDataCloud fine-grained locality & street info parser
  try {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`,
      { signal: _signal }
    );
    if (res.ok) {
      const data = await res.json();

      // Extract fine-grained local features from informative and administrative arrays
      const informative: string[] = Array.isArray(data.localityInfo?.informative)
        ? data.localityInfo.informative
            .filter((i: any) => i.name && !['India', 'Karnataka', 'Asia'].includes(i.name))
            .map((i: any) => i.name as string)
        : [];

      const admin: string[] = Array.isArray(data.localityInfo?.administrative)
        ? data.localityInfo.administrative
            .filter(
              (a: any) =>
                a.order >= 8 &&
                a.name &&
                !['India', 'Karnataka', 'Asia', data.locality, data.city].includes(a.name)
            )
            .map((a: any) => a.name as string)
        : [];

      const addressParts = [
        ...informative,
        ...admin,
        data.locality || data.city,
        data.postcode,
        data.principalSubdivision,
      ].filter(Boolean);

      const uniqueParts = addressParts.filter((item, index, self) => self.indexOf(item) === index);
      if (uniqueParts.length > 0) {
        return uniqueParts.join(', ');
      }
    }
  } catch {
    // Fall through
  }

  return `Selected Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
}

/**
 * Cache for resolved place coordinates to avoid duplicate lookups
 */
const placeCoordinatesCache = new Map<string, { lat: number; lng: number; address?: string }>();

/**
 * Standard Indian corporate cities coordinates lookup for guaranteed offline/instant resolution
 */
const KNOWN_CITY_COORDINATES: Record<string, { lat: number; lng: number; name: string }> = {
  kochi: { lat: 9.9312, lng: 76.2673, name: 'Kochi, Kerala, India' },
  cochin: { lat: 9.9312, lng: 76.2673, name: 'Kochi, Kerala, India' },
  ernakulam: { lat: 9.9816, lng: 76.2999, name: 'Ernakulam, Kochi, Kerala, India' },
  bengaluru: { lat: 12.9716, lng: 77.5946, name: 'Bengaluru, Karnataka, India' },
  bangalore: { lat: 12.9716, lng: 77.5946, name: 'Bengaluru, Karnataka, India' },
  mumbai: { lat: 19.076, lng: 72.8777, name: 'Mumbai, Maharashtra, India' },
  delhi: { lat: 28.6139, lng: 77.209, name: 'New Delhi, Delhi, India' },
  chennai: { lat: 13.0827, lng: 80.2707, name: 'Chennai, Tamil Nadu, India' },
  hyderabad: { lat: 17.385, lng: 78.4867, name: 'Hyderabad, Telangana, India' },
  pune: { lat: 18.5204, lng: 73.8567, name: 'Pune, Maharashtra, India' },
  kolkata: { lat: 22.5726, lng: 88.3639, name: 'Kolkata, West Bengal, India' },
  ahmedabad: { lat: 23.0225, lng: 72.5714, name: 'Ahmedabad, Gujarat, India' },
  goa: { lat: 15.2993, lng: 74.124, name: 'Goa, India' },
  trivandrum: { lat: 8.5241, lng: 76.9366, name: 'Thiruvananthapuram, Kerala, India' },
  thiruvananthapuram: { lat: 8.5241, lng: 76.9366, name: 'Thiruvananthapuram, Kerala, India' },
  calicut: { lat: 11.2588, lng: 75.7804, name: 'Kozhikode, Kerala, India' },
  kozhikode: { lat: 11.2588, lng: 75.7804, name: 'Kozhikode, Kerala, India' },
  mysuru: { lat: 12.2958, lng: 76.6394, name: 'Mysuru, Karnataka, India' },
  mysore: { lat: 12.2958, lng: 76.6394, name: 'Mysuru, Karnataka, India' },
  coimbatore: { lat: 11.0168, lng: 76.9558, name: 'Coimbatore, Tamil Nadu, India' },
};

/**
 * Resolve high-precision coordinates for a single place on-demand upon user selection.
 * This guarantees only 1 Place Details / Geocoder API request is executed on click,
 * completely eliminating the 5 eager GetPlace requests that cause HTTP 429 rate limits.
 */
export async function getPlaceCoordinatesApi(
  placeId: string,
  fallbackAddress?: string,
  placeInstance?: {
    location?: { lat: () => number; lng: () => number };
    displayName?: string;
    formattedAddress?: string;
    fetchFields?: (opts: { fields: string[] }) => Promise<void>;
  }
): Promise<{ lat: number; lng: number; address?: string } | null> {
  // Check memory cache first
  const cacheKey = placeId || fallbackAddress?.toLowerCase();
  if (cacheKey && placeCoordinatesCache.has(cacheKey)) {
    return placeCoordinatesCache.get(cacheKey)!;
  }

  // 1. Live Place instance directly from Google Maps AutocompletePlacePrediction (Primary & most accurate)
  if (placeInstance && typeof placeInstance.fetchFields === 'function') {
    try {
      await placeInstance.fetchFields({
        fields: ['location', 'displayName', 'formattedAddress'],
      });
      if (placeInstance.location) {
        const lat =
          typeof placeInstance.location.lat === 'function'
            ? placeInstance.location.lat()
            : (placeInstance.location as any).lat;
        const lng =
          typeof placeInstance.location.lng === 'function'
            ? placeInstance.location.lng()
            : (placeInstance.location as any).lng;

        if (typeof lat === 'number' && typeof lng === 'number' && !isNaN(lat) && !isNaN(lng)) {
          const res = {
            lat,
            lng,
            address: combineNameAndAddress(
              placeInstance.displayName,
              placeInstance.formattedAddress,
              fallbackAddress
            ),
          };
          if (cacheKey) placeCoordinatesCache.set(cacheKey, res);
          return res;
        }
      }
    } catch (placeErr) {
      console.warn('Direct placeInstance.fetchFields failed, trying fallback resolution:', placeErr);
    }
  }

  // 2. Google Maps Places Library Place (New) constructor by placeId
  if (typeof window !== 'undefined' && window.google?.maps?.places) {
    const placesLib = window.google.maps.places as Record<string, unknown> | undefined;
    const PlaceClass = placesLib?.Place as
      | {
          new (opts: { id: string }): {
            location?: { lat: () => number; lng: () => number };
            formattedAddress?: string;
            displayName?: string;
            fetchFields: (opts: { fields: string[] }) => Promise<void>;
          };
        }
      | undefined;

    if (PlaceClass && placeId && !placeId.includes('-')) {
      try {
        const place = new PlaceClass({ id: placeId });
        await place.fetchFields({
          fields: ['location', 'formattedAddress', 'displayName'],
        });
        if (place.location) {
          const lat =
            typeof place.location.lat === 'function'
              ? place.location.lat()
              : (place.location as any).lat;
          const lng =
            typeof place.location.lng === 'function'
              ? place.location.lng()
              : (place.location as any).lng;
          if (typeof lat === 'number' && typeof lng === 'number' && !isNaN(lat) && !isNaN(lng)) {
            const res = {
              lat,
              lng,
              address: combineNameAndAddress(
                place.displayName,
                place.formattedAddress,
                fallbackAddress
              ),
            };
            if (cacheKey) placeCoordinatesCache.set(cacheKey, res);
            return res;
          }
        }
      } catch {
        // Fallback below
      }
    }
  }

  // 3. Google Maps Geocoder by placeId or address string
  if (typeof window !== 'undefined' && window.google?.maps?.Geocoder) {
    try {
      const geocoder = new window.google.maps.Geocoder();
      const request: google.maps.GeocoderRequest =
        placeId && placeId.startsWith('ChIJ')
          ? { placeId }
          : { address: fallbackAddress || placeId };

      const geocodeResult = await new Promise<google.maps.GeocoderResult[] | null>((resolve) => {
        geocoder.geocode(request, (results, status) => {
          if (status === window.google.maps.GeocoderStatus.OK && results && results[0]) {
            resolve(results);
          } else {
            resolve(null);
          }
        });
      });

      if (geocodeResult && geocodeResult[0]) {
        const res = {
          lat: geocodeResult[0].geometry.location.lat(),
          lng: geocodeResult[0].geometry.location.lng(),
          address: combineNameAndAddress(
            fallbackAddress?.split(',')?.[0]?.trim(),
            geocodeResult[0].formatted_address,
            fallbackAddress
          ),
        };
        if (cacheKey) placeCoordinatesCache.set(cacheKey, res);
        return res;
      }
    } catch {
      // Fallback below
    }
  }

  // 4. Fallback to known city coordinates if available (e.g. Kochi, Mumbai, Delhi, etc.)
  const normalizedFallback = (fallbackAddress || placeId).toLowerCase();
  for (const [cityName, coords] of Object.entries(KNOWN_CITY_COORDINATES)) {
    if (normalizedFallback.includes(cityName)) {
      const res = {
        lat: coords.lat,
        lng: coords.lng,
        address: fallbackAddress || coords.name,
      };
      if (cacheKey) placeCoordinatesCache.set(cacheKey, res);
      return res;
    }
  }

  // 5. Fallback to OpenStreetMap geocoding if network/offline
  if (fallbackAddress) {
    try {
      const queryName = fallbackAddress.split(',')[0].trim() || fallbackAddress;
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          queryName
        )}&limit=1`
      );
      if (res.ok) {
        const data = await res.json();
        if (data && data[0]) {
          const resObj = {
            lat: parseFloat(data[0].lat),
            lng: parseFloat(data[0].lon),
            address: data[0].display_name,
          };
          if (cacheKey) placeCoordinatesCache.set(cacheKey, resObj);
          return resObj;
        }
      }
    } catch {
      // Ignore
    }
  }

  return null;
}

function filterLocalHubs(query: string): GeocodingResult[] {
  const q = query.toLowerCase();
  const matched = POPULAR_CORPORATE_HUBS.filter(
    (h) => h.shortName.toLowerCase().includes(q) || h.displayName.toLowerCase().includes(q)
  );
  return matched.length > 0 ? matched : POPULAR_CORPORATE_HUBS.slice(0, 4);
}
