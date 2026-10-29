/**
 * Geocoding & Places Service for HireD Admin Panel
 * Powered by Google Maps Platform (Places API New & Geocoder)
 */

export interface GeocodingResult {
  placeId: string
  displayName: string
  shortName: string
  lat: number
  lng: number
  type?: string
  toPlace?: () => unknown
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
    displayName: 'Cochin International Airport Cargo Terminal, Nedumbassery, Ernakulam, Kerala 683111',
    lat: 10.1518,
    lng: 76.4019,
    type: 'airport',
  },
  {
    placeId: 'ekm-hub-3',
    shortName: 'Lulu International Shopping Mall',
    displayName: 'Lulu International Shopping Mall, Edappally, Kochi, Kerala 682024',
    lat: 10.0278,
    lng: 76.3081,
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
    shortName: 'Vyttila Mobility Hub',
    displayName: 'Vyttila Mobility Hub & Inter-State Bus Terminal, Kochi, Kerala 682019',
    lat: 9.9696,
    lng: 76.3204,
    type: 'transit',
  },
  {
    placeId: 'ekm-hub-6',
    shortName: 'Marine Drive & High Court',
    displayName: 'Marine Drive Walkway, High Court Junction, Kochi, Kerala 682031',
    lat: 9.9816,
    lng: 76.2755,
    type: 'commercial',
  },
  {
    placeId: 'ekm-hub-7',
    shortName: 'Ernakulam South Railway Station (ERS)',
    displayName: 'Ernakulam Junction South Railway Station (ERS), Kochi, Kerala 682011',
    lat: 9.9687,
    lng: 76.2897,
    type: 'transit',
  },
  {
    placeId: 'ekm-hub-8',
    shortName: 'Willingdon Island Port Wharf 4',
    displayName: 'Willingdon Island Wharf 4, Kochi Port, Kochi, Kerala 682003',
    lat: 9.9658,
    lng: 76.2731,
    type: 'commercial',
  },
]

/**
 * Deduplicate results by placeId, exact coordinate proximity, and normalized name
 */
export function deduplicateLocations(locations: GeocodingResult[]): GeocodingResult[] {
  const seenIds = new Set<string>()
  const seenKeys = new Set<string>()
  const uniqueList: GeocodingResult[] = []

  for (const item of locations) {
    if (seenIds.has(item.placeId)) continue
    seenIds.add(item.placeId)

    const coordKey = `${item.lat.toFixed(3)},${item.lng.toFixed(3)}`
    const nameKey = item.shortName.toLowerCase().replace(/[^a-z0-9]/g, '')
    const combinedKey = `${nameKey}-${coordKey}`

    if (seenKeys.has(combinedKey)) continue
    seenKeys.add(combinedKey)

    uniqueList.push(item)
  }

  return uniqueList
}

/**
 * Intelligently combines a specific place/POI name with its premise/street address avoiding duplicate substrings.
 */
export function combineNameAndAddress(
  name?: string | null,
  address?: string | null,
  fallback?: string | null
): string {
  const cleanName = name?.trim()
  const cleanAddr = address?.trim() || fallback?.trim() || ''
  if (!cleanName) return cleanAddr
  if (!cleanAddr) return cleanName

  const lowerName = cleanName.toLowerCase()
  const lowerAddr = cleanAddr.toLowerCase()

  if (lowerAddr.startsWith(lowerName) || lowerAddr.includes(lowerName)) {
    return cleanAddr
  }

  return `${cleanName}, ${cleanAddr}`
}

const geocodingSearchCache = new Map<string, GeocodingResult[]>()

function filterLocalHubs(query: string): GeocodingResult[] {
  const q = query.toLowerCase()
  const matched = POPULAR_CORPORATE_HUBS.filter(
    (h) => h.shortName.toLowerCase().includes(q) || h.displayName.toLowerCase().includes(q)
  )
  return matched.length > 0 ? matched : POPULAR_CORPORATE_HUBS.slice(0, 4)
}

/**
 * Search locations and collect coordinates via Google Maps Platform Places API (New) & Geocoder
 */
export async function searchLocationsApi(
  query: string,
  signal?: AbortSignal
): Promise<GeocodingResult[]> {
  const trimmed = query.trim()
  if (!trimmed || trimmed.length < 2) {
    return POPULAR_CORPORATE_HUBS
  }

  const cacheKey = trimmed.toLowerCase()
  if (geocodingSearchCache.has(cacheKey)) {
    return geocodingSearchCache.get(cacheKey)!
  }

  if (signal?.aborted) {
    return []
  }

  // 1. Google Maps JS SDK (Places API New or Geocoder)
  if (typeof window !== 'undefined' && window.google?.maps) {
    const placesLib = window.google.maps.places as Record<string, unknown> | undefined
    const AutocompleteSuggestion = placesLib?.AutocompleteSuggestion as
      | {
          fetchAutocompleteSuggestions: (req: { input: string }) => Promise<{
            suggestions: Array<{
              placePrediction?: {
                placeId?: string
                text?: { text: string }
                mainText?: { text: string }
                toPlace: () => {
                  id?: string
                  displayName?: string
                  formattedAddress?: string
                  location?: { lat: () => number; lng: () => number }
                  fetchFields: (opts: { fields: string[] }) => Promise<void>
                }
              }
            }>
          }>
        }
      | undefined

    if (AutocompleteSuggestion?.fetchAutocompleteSuggestions) {
      try {
        const response = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: trimmed,
        })

        if (signal?.aborted) return []

        if (response?.suggestions && response.suggestions.length > 0) {
          const topSuggestions = response.suggestions.slice(0, 5)
          const results: GeocodingResult[] = []

          for (const item of topSuggestions) {
            const pred = item.placePrediction
            if (!pred) continue

            const shortName = pred.mainText?.text || pred.text?.text || trimmed
            const displayName = pred.text?.text || pred.mainText?.text || trimmed
            const placeObj = typeof pred.toPlace === 'function' ? pred.toPlace() : undefined
            const predAny = pred as { placeId?: string; id?: string }
            const placeId = placeObj?.id || predAny.placeId || predAny.id || `${shortName}-${results.length}`

            results.push({
              placeId,
              shortName,
              displayName,
              lat: 0,
              lng: 0,
              type: 'location',
              toPlace: typeof pred.toPlace === 'function' ? () => pred.toPlace() : undefined,
            })
          }

          if (results.length > 0) {
            const deduplicated = deduplicateLocations(results)
            geocodingSearchCache.set(cacheKey, deduplicated)
            return deduplicated
          }
        }
      } catch {
        // Fallback to Geocoder below
      }
    }

    if (signal?.aborted) return []

    // 2. Direct Google Maps Geocoder by address string
    if (window.google.maps.Geocoder) {
      try {
        const googleResults = await new Promise<GeocodingResult[]>((resolve) => {
          const geocoder = new window.google.maps.Geocoder()
          geocoder.geocode({ address: trimmed }, (results, status) => {
            if (status === window.google.maps.GeocoderStatus.OK && results && results.length > 0) {
              const mapped: GeocodingResult[] = results.map((r: google.maps.GeocoderResult) => {
                const lat = r.geometry.location.lat()
                const lng = r.geometry.location.lng()
                const parts = r.formatted_address.split(',').map((p) => p.trim())
                const shortName = parts[0] || r.formatted_address
                return {
                  placeId: r.place_id || `${lat},${lng}`,
                  shortName,
                  displayName: r.formatted_address,
                  lat,
                  lng,
                  type: r.types?.[0] || 'location',
                }
              })
              resolve(deduplicateLocations(mapped))
            } else {
              resolve([])
            }
          })
        })

        if (googleResults.length > 0) {
          geocodingSearchCache.set(cacheKey, googleResults)
          return googleResults
        }
      } catch {
        // Fallback
      }
    }
  }

  // 3. Fallback matching local hubs or OpenStreetMap
  const localMatches = filterLocalHubs(trimmed)
  if (localMatches.length > 0 && localMatches[0].shortName.toLowerCase().includes(trimmed.toLowerCase())) {
    geocodingSearchCache.set(cacheKey, localMatches)
    return localMatches
  }

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(trimmed)}&limit=5`,
      { signal }
    )
    if (res.ok) {
      const data = await res.json()
      if (Array.isArray(data) && data.length > 0) {
        const mapped: GeocodingResult[] = data.map((item, idx: number) => {
          const parts = (item.display_name || '').split(',').map((p: string) => p.trim())
          const shortName = parts[0] || item.display_name || trimmed
          return {
            placeId: item.place_id ? String(item.place_id) : `osm-${idx}`,
            shortName,
            displayName: item.display_name || trimmed,
            lat: parseFloat(item.lat),
            lng: parseFloat(item.lon),
            type: item.type || 'location',
          }
        })
        const deduplicated = deduplicateLocations([...mapped, ...localMatches])
        geocodingSearchCache.set(cacheKey, deduplicated)
        return deduplicated
      }
    }
  } catch {
    // Fallback to local corporate hubs
  }

  geocodingSearchCache.set(cacheKey, localMatches)
  return localMatches
}

/**
 * Reverse geocode latitude and longitude into human-readable address with high precision.
 */
export async function reverseGeocodeApi(
  lat: number,
  lng: number,
  signal?: AbortSignal,
  placeId?: string | null
): Promise<string> {
  // 1. Direct Place lookup if user clicked an explicit place/POI on Google Maps
  if (placeId && typeof window !== 'undefined' && window.google?.maps) {
    try {
      const placesLib = window.google.maps.places as Record<string, unknown> | undefined
      const PlaceClass = placesLib?.Place as
        | {
            new (opts: { id: string }): {
              formattedAddress?: string
              shortFormattedAddress?: string
              displayName?: string
              fetchFields: (opts: { fields: string[] }) => Promise<void>
            }
          }
        | undefined

      if (PlaceClass && !placeId.includes('-')) {
        try {
          const place = new PlaceClass({ id: placeId })
          await place.fetchFields({
            fields: ['displayName', 'formattedAddress', 'shortFormattedAddress'],
          })
          const name = place.displayName
          const addr = place.formattedAddress || place.shortFormattedAddress
          const combined = combineNameAndAddress(name, addr)
          if (combined) return combined
        } catch {
          // Fall through
        }
      }

      if (window.google.maps.places?.PlacesService) {
        const dummy = document.createElement('div')
        const service = new window.google.maps.places.PlacesService(dummy)
        const placeDetails = await new Promise<string | null>((resolve) => {
          service.getDetails({ placeId, fields: ['name', 'formatted_address', 'vicinity'] }, (place, status) => {
            if (status === window.google.maps.places.PlacesServiceStatus.OK && place) {
              resolve(combineNameAndAddress(place.name, place.formatted_address || place.vicinity))
            } else {
              resolve(null)
            }
          })
        })
        if (placeDetails) return placeDetails
      }
    } catch {
      // Fall through
    }
  }

  // 2. Google Maps Geocoder (Primary)
  if (typeof window !== 'undefined' && window.google?.maps?.Geocoder) {
    try {
      const googleAddress = await new Promise<string | null>((resolve) => {
        const geocoder = new window.google.maps.Geocoder()
        geocoder.geocode({ location: { lat, lng } }, (results, status) => {
          if (status === window.google.maps.GeocoderStatus.OK && results && results[0]) {
            const streetResult =
              results.find(
                (r) =>
                  r.types.includes('street_address') ||
                  r.types.includes('premise') ||
                  r.types.includes('subpremise') ||
                  r.types.includes('point_of_interest') ||
                  r.types.includes('establishment') ||
                  r.types.includes('route')
              ) || results[0]
            resolve(streetResult.formatted_address)
          } else {
            resolve(null)
          }
        })
      })

      if (googleAddress) return googleAddress
    } catch {
      // Fall through
    }
  }

  // 3. OpenStreetMap / Nominatim Reverse Geocoder
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
      {
        signal,
        headers: { Accept: 'application/json' },
      }
    )
    if (res.ok) {
      const data = await res.json()
      if (data.display_name) {
        const segments = data.display_name.split(',').map((s: string) => s.trim())
        const cleaned = segments.filter(
          (s: string) => s.length > 0 && !s.toLowerCase().includes('district')
        )
        if (cleaned.length > 0) {
          return cleaned.slice(0, 5).join(', ')
        }
      }
    }
  } catch {
    // Fall through
  }

  return `Selected Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`
}

const placeCoordinatesCache = new Map<string, { lat: number; lng: number; address?: string }>()

const KNOWN_CITY_COORDINATES: Record<string, { lat: number; lng: number; name: string }> = {
  kochi: { lat: 9.9312, lng: 76.2673, name: 'Kochi, Kerala, India' },
  cochin: { lat: 9.9312, lng: 76.2673, name: 'Kochi, Kerala, India' },
  ernakulam: { lat: 9.9816, lng: 76.2999, name: 'Ernakulam, Kochi, Kerala, India' },
  bengaluru: { lat: 12.9716, lng: 77.5946, name: 'Bengaluru, Karnataka, India' },
  bangalore: { lat: 12.9716, lng: 77.5946, name: 'Bengaluru, Karnataka, India' },
  mumbai: { lat: 19.076, lng: 72.8777, name: 'Mumbai, Maharashtra, India' },
  delhi: { lat: 28.6139, lng: 77.209, name: 'New Delhi, Delhi, India' },
  chennai: { lat: 13.0827, lng: 80.2707, name: 'Chennai, Tamil Nadu, India' },
}

/**
 * Resolve high-precision coordinates for a single place on-demand upon user selection.
 */
export async function getPlaceCoordinatesApi(
  placeId: string,
  fallbackAddress?: string,
  placeInstance?: {
    location?: { lat: () => number; lng: () => number }
    displayName?: string
    formattedAddress?: string
    fetchFields?: (opts: { fields: string[] }) => Promise<void>
  }
): Promise<{ lat: number; lng: number; address?: string } | null> {
  const cacheKey = placeId || fallbackAddress?.toLowerCase()
  if (cacheKey && placeCoordinatesCache.has(cacheKey)) {
    return placeCoordinatesCache.get(cacheKey)!
  }

  // 1. Live Place instance directly from Google Maps AutocompletePlacePrediction
  if (placeInstance && typeof placeInstance.fetchFields === 'function') {
    try {
      await placeInstance.fetchFields({
        fields: ['location', 'displayName', 'formattedAddress'],
      })
      if (placeInstance.location) {
        const latLoc = placeInstance.location as { lat: () => number; lng: () => number }
        const lat = typeof latLoc.lat === 'function' ? latLoc.lat() : Number(latLoc.lat)
        const lng = typeof latLoc.lng === 'function' ? latLoc.lng() : Number(latLoc.lng)

        if (typeof lat === 'number' && typeof lng === 'number' && !isNaN(lat) && !isNaN(lng)) {
          const res = {
            lat,
            lng,
            address: combineNameAndAddress(
              placeInstance.displayName,
              placeInstance.formattedAddress,
              fallbackAddress
            ),
          }
          if (cacheKey) placeCoordinatesCache.set(cacheKey, res)
          return res
        }
      }
    } catch {
      // Fallback
    }
  }

  // 2. Google Maps Geocoder by placeId or address string
  if (typeof window !== 'undefined' && window.google?.maps?.Geocoder) {
    try {
      const geocoder = new window.google.maps.Geocoder()
      const request: google.maps.GeocoderRequest =
        placeId && placeId.startsWith('ChIJ')
          ? { placeId }
          : { address: fallbackAddress || placeId }

      const geocodeResult = await new Promise<google.maps.GeocoderResult[] | null>((resolve) => {
        geocoder.geocode(request, (results, status) => {
          if (status === window.google.maps.GeocoderStatus.OK && results && results[0]) {
            resolve(results)
          } else {
            resolve(null)
          }
        })
      })

      if (geocodeResult && geocodeResult[0]) {
        const res = {
          lat: geocodeResult[0].geometry.location.lat(),
          lng: geocodeResult[0].geometry.location.lng(),
          address: combineNameAndAddress(
            fallbackAddress?.split(',')?.[0]?.trim(),
            geocodeResult[0].formatted_address,
            fallbackAddress
          ),
        }
        if (cacheKey) placeCoordinatesCache.set(cacheKey, res)
        return res
      }
    } catch {
      // Fallback
    }
  }

  // 3. Known cities fallback
  const normalizedFallback = (fallbackAddress || placeId).toLowerCase()
  for (const [cityName, coords] of Object.entries(KNOWN_CITY_COORDINATES)) {
    if (normalizedFallback.includes(cityName)) {
      const res = {
        lat: coords.lat,
        lng: coords.lng,
        address: fallbackAddress || coords.name,
      }
      if (cacheKey) placeCoordinatesCache.set(cacheKey, res)
      return res
    }
  }

  return null
}
