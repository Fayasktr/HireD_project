import type { DistanceBand } from '../Types'

export interface BandValidationResult {
  isValid: boolean
  error?: string
  fieldIndex?: number
  fieldKey?: 'minDistanceKm' | 'maxDistanceKm' | 'standardRate' | 'afterEightRate'
}

/**
 * Validates driver distance bands ensuring:
 * 1. Non-empty band collection.
 * 2. Contiguous, non-overlapping half-open intervals [min, max).
 * 3. Initial band starts at 0 km.
 * 4. Only the terminal band may be open-ended (null maxDistanceKm).
 * 5. Rates and distances are non-negative, and max > min when specified.
 */
export function validateDistanceBands(bands: DistanceBand[]): BandValidationResult {
  if (!bands || bands.length === 0) {
    return {
      isValid: false,
      error: 'At least one distance band is required.',
    }
  }

  for (let i = 0; i < bands.length; i++) {
    const band = bands[i]
    const isFirst = i === 0
    const isLast = i === bands.length - 1

    // Check non-negative minDistanceKm
    if (typeof band.minDistanceKm !== 'number' || isNaN(band.minDistanceKm) || band.minDistanceKm < 0) {
      return {
        isValid: false,
        error: `Band ${i + 1}: Minimum distance must be a non-negative number.`,
        fieldIndex: i,
        fieldKey: 'minDistanceKm',
      }
    }

    // First band must start at 0
    if (isFirst && band.minDistanceKm !== 0) {
      return {
        isValid: false,
        error: 'First distance band must start at 0 km.',
        fieldIndex: 0,
        fieldKey: 'minDistanceKm',
      }
    }

    // Continuity check with previous band
    if (!isFirst) {
      const prevBand = bands[i - 1]
      if (prevBand.maxDistanceKm === null) {
        return {
          isValid: false,
          error: `Band ${i}: Previous band is open-ended. No further distance bands can follow an open-ended band.`,
          fieldIndex: i,
          fieldKey: 'minDistanceKm',
        }
      }
      if (band.minDistanceKm !== prevBand.maxDistanceKm) {
        return {
          isValid: false,
          error: `Band ${i + 1} must start at ${prevBand.maxDistanceKm} km to match previous band's end distance (no gaps or overlaps allowed).`,
          fieldIndex: i,
          fieldKey: 'minDistanceKm',
        }
      }
    }

    // Check maxDistanceKm
    if (band.maxDistanceKm === null) {
      if (!isLast) {
        return {
          isValid: false,
          error: `Band ${i + 1}: Only the final distance band can be open-ended (e.g., "${band.minDistanceKm} km and above").`,
          fieldIndex: i,
          fieldKey: 'maxDistanceKm',
        }
      }
    } else {
      if (typeof band.maxDistanceKm !== 'number' || isNaN(band.maxDistanceKm)) {
        return {
          isValid: false,
          error: `Band ${i + 1}: Maximum distance must be a valid number or left open-ended.`,
          fieldIndex: i,
          fieldKey: 'maxDistanceKm',
        }
      }
      if (band.maxDistanceKm <= band.minDistanceKm) {
        return {
          isValid: false,
          error: `Band ${i + 1}: Maximum distance (${band.maxDistanceKm} km) must be strictly greater than minimum distance (${band.minDistanceKm} km).`,
          fieldIndex: i,
          fieldKey: 'maxDistanceKm',
        }
      }
    }

    // Check standard rate
    if (typeof band.standardRate !== 'number' || isNaN(band.standardRate) || band.standardRate < 0) {
      return {
        isValid: false,
        error: `Band ${i + 1}: Standard rate must be a non-negative amount.`,
        fieldIndex: i,
        fieldKey: 'standardRate',
      }
    }

    // Check after-eight rate
    if (typeof band.afterEightRate !== 'number' || isNaN(band.afterEightRate) || band.afterEightRate < 0) {
      return {
        isValid: false,
        error: `Band ${i + 1}: After-8-PM rate must be a non-negative amount.`,
        fieldIndex: i,
        fieldKey: 'afterEightRate',
      }
    }
  }

  return { isValid: true }
}
