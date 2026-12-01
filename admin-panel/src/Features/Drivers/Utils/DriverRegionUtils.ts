import type { Driver } from '../Types'

export interface RegionLike {
  id: string
  name: string
  code?: string
}

/**
 * Extracts and resolves all operating regions for a driver into human-readable region names.
 * Supports:
 * - driver.preferredZones (names returned by the onboarding API)
 * - driver.assignedRegions (array of region IDs or names)
 * - driver.regions (array of region IDs, names, or objects)
 * - driver.regionId (mapped to region name if known)
 * - driver.zone and driver.preferredZone (including comma/slash-separated multi-region strings)
 * - driver.district
 */
export function getDriverRegionNames(
  driver: Partial<Driver> | null | undefined,
  availableRegions?: RegionLike[] | null
): string[] {
  if (!driver) return []
  if (driver.preferredZones?.length) return driver.preferredZones

  const idToName = new Map<string, string>()
  const nameToName = new Map<string, string>()

  if (availableRegions && Array.isArray(availableRegions)) {
    for (const r of availableRegions) {
      if (r?.id && r?.name) {
        idToName.set(r.id.toLowerCase(), r.name)
        nameToName.set(r.name.toLowerCase(), r.name)
      }
    }
  }

  const resolveItem = (val: string): string => {
    const trimmed = val.trim()
    if (!trimmed) return ''
    const byId = idToName.get(trimmed.toLowerCase())
    if (byId) return byId
    const byName = nameToName.get(trimmed.toLowerCase())
    if (byName) return byName
    return trimmed
  }

  const collected: string[] = []

  // 1. Check assignedRegions and variants
  const dAny = driver as Record<string, unknown>
  const rawAssigned: unknown[] =
    Array.isArray(driver.assignedRegions) && driver.assignedRegions.length > 0
      ? driver.assignedRegions
      : Array.isArray(dAny.regions) && (dAny.regions as unknown[]).length > 0
      ? (dAny.regions as unknown[])
      : Array.isArray(dAny.operatingRegions) && (dAny.operatingRegions as unknown[]).length > 0
      ? (dAny.operatingRegions as unknown[])
      : Array.isArray(dAny.interestedRegions) && (dAny.interestedRegions as unknown[]).length > 0
      ? (dAny.interestedRegions as unknown[])
      : []

  for (const item of rawAssigned) {
    if (typeof item === 'string') {
      const parts = item.split(/[,•|/]/)
      for (const p of parts) {
        const resolved = resolveItem(p)
        if (resolved) collected.push(resolved)
      }
    } else if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>
      if (typeof obj.name === 'string') {
        collected.push(resolveItem(obj.name))
      } else if (obj.region && typeof (obj.region as Record<string, unknown>).name === 'string') {
        collected.push(resolveItem((obj.region as Record<string, unknown>).name as string))
      } else if (typeof obj.regionId === 'string') {
        collected.push(resolveItem(obj.regionId))
      } else if (typeof obj.id === 'string') {
        collected.push(resolveItem(obj.id))
      }
    }
  }

  // 2. If regionId exists and not already captured, resolve and add it
  if (driver.regionId) {
    const resolved = resolveItem(driver.regionId)
    if (resolved && !collected.some((c) => c.toLowerCase() === resolved.toLowerCase())) {
      collected.unshift(resolved)
    }
  }

  // 3. Check zone and preferredZone for additional or comma-separated regions
  const zonesToCheck = [driver.zone, driver.preferredZone].filter(Boolean) as string[]
  for (const zoneStr of zonesToCheck) {
    const parts = zoneStr.split(/[,•|/]/)
    for (const p of parts) {
      const resolved = resolveItem(p)
      if (resolved && !collected.some((c) => c.toLowerCase() === resolved.toLowerCase())) {
        collected.push(resolved)
      }
    }
  }

  // 4. Fallback to district if still empty
  if (collected.length === 0 && driver.district) {
    const resolved = resolveItem(driver.district)
    if (resolved) collected.push(resolved)
  }

  // Deduplicate case-insensitively while preserving original formatted casing
  const seen = new Set<string>()
  const result: string[] = []
  for (const r of collected) {
    const lower = r.toLowerCase()
    if (!seen.has(lower)) {
      seen.add(lower)
      result.push(r)
    }
  }

  return result
}

/**
 * Formats all driver regions into a clean comma-separated string, with fallback.
 */
export function formatDriverRegions(
  driver: Partial<Driver> | null | undefined,
  availableRegions?: RegionLike[] | null,
  fallback = '—'
): string {
  const regions = getDriverRegionNames(driver, availableRegions)
  return regions.length > 0 ? regions.join(', ') : fallback
}
