import { describe, it, expect } from 'vitest'
import { validateDistanceBands } from '../Utils/DistanceBandValidation'
import type { DistanceBand } from '../Types'

describe('validateDistanceBands', () => {
  it('returns false for empty band array', () => {
    const res = validateDistanceBands([])
    expect(res.isValid).toBe(false)
    expect(res.error).toContain('At least one distance band is required')
  })

  it('validates a standard contiguous half-open set of bands according to FR-508', () => {
    const validBands: DistanceBand[] = [
      { minDistanceKm: 0, maxDistanceKm: 10, standardRate: 200, afterEightRate: 300 },
      { minDistanceKm: 10, maxDistanceKm: 15, standardRate: 250, afterEightRate: 350 },
      { minDistanceKm: 15, maxDistanceKm: null, standardRate: 350, afterEightRate: 450 },
    ]
    const res = validateDistanceBands(validBands)
    expect(res.isValid).toBe(true)
    expect(res.error).toBeUndefined()
  })

  it('rejects if the initial band does not start at 0 km', () => {
    const bands: DistanceBand[] = [
      { minDistanceKm: 5, maxDistanceKm: 10, standardRate: 200, afterEightRate: 300 },
    ]
    const res = validateDistanceBands(bands)
    expect(res.isValid).toBe(false)
    expect(res.error).toContain('First distance band must start at 0 km')
    expect(res.fieldKey).toBe('minDistanceKm')
  })

  it('rejects if there is a gap between consecutive bands', () => {
    const bands: DistanceBand[] = [
      { minDistanceKm: 0, maxDistanceKm: 10, standardRate: 200, afterEightRate: 300 },
      { minDistanceKm: 12, maxDistanceKm: 15, standardRate: 250, afterEightRate: 350 },
    ]
    const res = validateDistanceBands(bands)
    expect(res.isValid).toBe(false)
    expect(res.error).toContain('must start at 10 km')
  })

  it('rejects if there is an overlap between consecutive bands', () => {
    const bands: DistanceBand[] = [
      { minDistanceKm: 0, maxDistanceKm: 10, standardRate: 200, afterEightRate: 300 },
      { minDistanceKm: 8, maxDistanceKm: 15, standardRate: 250, afterEightRate: 350 },
    ]
    const res = validateDistanceBands(bands)
    expect(res.isValid).toBe(false)
    expect(res.error).toContain('must start at 10 km')
  })

  it('rejects if an open-ended band occurs before the last position', () => {
    const bands: DistanceBand[] = [
      { minDistanceKm: 0, maxDistanceKm: null, standardRate: 200, afterEightRate: 300 },
      { minDistanceKm: 10, maxDistanceKm: 15, standardRate: 250, afterEightRate: 350 },
    ]
    const res = validateDistanceBands(bands)
    expect(res.isValid).toBe(false)
    expect(res.error).toContain('Only the final distance band can be open-ended')
  })

  it('rejects if maxDistanceKm <= minDistanceKm', () => {
    const bands: DistanceBand[] = [
      { minDistanceKm: 0, maxDistanceKm: 0, standardRate: 200, afterEightRate: 300 },
    ]
    const res = validateDistanceBands(bands)
    expect(res.isValid).toBe(false)
    expect(res.error).toContain('must be strictly greater than minimum distance')
  })

  it('rejects negative standard or afterEight rates', () => {
    const negativeStd: DistanceBand[] = [
      { minDistanceKm: 0, maxDistanceKm: 10, standardRate: -50, afterEightRate: 300 },
    ]
    expect(validateDistanceBands(negativeStd).isValid).toBe(false)

    const negativeNight: DistanceBand[] = [
      { minDistanceKm: 0, maxDistanceKm: 10, standardRate: 200, afterEightRate: -10 },
    ]
    expect(validateDistanceBands(negativeNight).isValid).toBe(false)
  })
})
