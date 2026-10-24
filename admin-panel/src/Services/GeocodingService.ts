export interface GeocodingResult {
  placeId: string
  displayName: string
  shortName: string
  lat: number
  lng: number
  type?: string
}

export const POPULAR_CORPORATE_HUBS: GeocodingResult[] = [
  {
    placeId: 'hub-1',
    shortName: 'Cochin International Airport (COK)',
    displayName: 'Cochin International Airport Cargo Terminal, Nedumbassery, Kochi, Kerala 683111',
    lat: 10.1518,
    lng: 76.4019,
    type: 'airport',
  },
  {
    placeId: 'hub-2',
    shortName: 'Kakkanad Infopark Phase 2',
    displayName: 'Kakkanad Infopark Phase 2, Kusumagiri, Kochi, Kerala 682042',
    lat: 10.0102,
    lng: 76.3639,
    type: 'commercial',
  },
  {
    placeId: 'hub-3',
    shortName: 'Marine Drive / High Court Junction',
    displayName: 'Marine Drive Walkway, High Court Junction, Kochi, Kerala 682031',
    lat: 9.9816,
    lng: 76.2755,
    type: 'transit',
  },
  {
    placeId: 'hub-4',
    shortName: 'Ernakulam South Railway Station',
    displayName: 'Ernakulam Junction South Railway Station (ERS), Kochi, Kerala 682011',
    lat: 9.9687,
    lng: 76.2897,
    type: 'transit',
  },
  {
    placeId: 'hub-5',
    shortName: 'Willingdon Island Port Wharf 4',
    displayName: 'Willingdon Island Wharf 4, Kochi Port, Kochi, Kerala 682003',
    lat: 9.9658,
    lng: 76.2731,
    type: 'commercial',
  },
  {
    placeId: 'hub-6',
    shortName: 'Lulu International Shopping Mall',
    displayName: 'Lulu International Shopping Mall, Edappally, Kochi, Kerala 682024',
    lat: 10.0278,
    lng: 76.3081,
    type: 'commercial',
  },
  {
    placeId: 'hub-7',
    shortName: 'Vyttila Mobility Hub',
    displayName: 'Vyttila Mobility Hub & Inter-State Bus Terminal, Kochi, Kerala 682019',
    lat: 9.9696,
    lng: 76.3204,
    type: 'transit',
  },
  {
    placeId: 'hub-8',
    shortName: 'Aluva Metro & Bus Terminal',
    displayName: 'Aluva Metro Station North Entry, Aluva, Kerala 683101',
    lat: 10.1116,
    lng: 76.3533,
    type: 'transit',
  },
]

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

const geocodingSearchCache = new Map<string, GeocodingResult[]>()

function filterLocalHubs(query: string): GeocodingResult[] {
  const q = query.toLowerCase()
  const matched = POPULAR_CORPORATE_HUBS.filter(
    (h) => h.shortName.toLowerCase().includes(q) || h.displayName.toLowerCase().includes(q)
  )
  return matched.length > 0 ? matched : POPULAR_CORPORATE_HUBS.slice(0, 4)
}

interface NominatimSearchItem {
  place_id?: number | string
  display_name?: string
  lat: string
  lon: string
  type?: string
}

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

  // Check local hubs first for immediate match
  const localMatches = filterLocalHubs(trimmed)
  if (localMatches.length > 0 && localMatches[0].shortName.toLowerCase().includes(trimmed.toLowerCase())) {
    geocodingSearchCache.set(cacheKey, localMatches)
    return localMatches
  }

  // OpenStreetMap Nominatim search
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(trimmed)}&limit=5`,
      { signal }
    )
    if (res.ok) {
      const data = (await res.json()) as NominatimSearchItem[]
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
    // Fall back to local hubs
  }

  geocodingSearchCache.set(cacheKey, localMatches)
  return localMatches
}

export async function reverseGeocodeApi(
  lat: number,
  lng: number,
  signal?: AbortSignal
): Promise<string> {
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

  // Fallback to BigDataCloud
  try {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`,
      { signal }
    )
    if (res.ok) {
      const data = await res.json()
      const parts = [data.locality || data.city, data.principalSubdivision, data.postcode].filter(Boolean)
      if (parts.length > 0) {
        return parts.join(', ')
      }
    }
  } catch {
    // Fall through
  }

  return `Selected Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`
}

export async function getPlaceCoordinatesApi(
  placeId: string,
  fallbackAddress?: string
): Promise<{ lat: number; lng: number; address?: string } | null> {
  const hubMatch = POPULAR_CORPORATE_HUBS.find((h) => h.placeId === placeId)
  if (hubMatch) {
    return { lat: hubMatch.lat, lng: hubMatch.lng, address: hubMatch.displayName }
  }

  if (fallbackAddress) {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(fallbackAddress)}&limit=1`
      )
      if (res.ok) {
        const data = await res.json()
        if (data && data[0]) {
          return {
            lat: parseFloat(data[0].lat),
            lng: parseFloat(data[0].lon),
            address: data[0].display_name,
          }
        }
      }
    } catch {
      // Ignore
    }
  }

  return null
}
