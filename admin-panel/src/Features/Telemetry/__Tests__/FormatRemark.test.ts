import { describe, it, expect } from 'vitest'
import { formatConcernRemark } from '../Utils/FormatRemark'

describe('formatConcernRemark', () => {
  it('formats raw nested audit trail with driver name and code into a clean sentence', () => {
    const raw =
      'Relief driver reassigned: Sai Krishna (DRV-0004). Reason: [2026-10-29T10:44:00.627Z] Reassigned from driver 8c31abb8-2591-49df-9984-959bb0b175fc to 64570ae3-4d6a-430f-b46c-9889093ec666. Reason: ccgfcg gyg'
    const expected =
      'Relief driver reassigned to Sai Krishna (DRV-0004). Reason: ccgfcg gyg'

    expect(formatConcernRemark(raw)).toBe(expected)
  })

  it('formats raw audit string without driver name into a clean sentence', () => {
    const raw =
      '[2026-10-29T10:44:00.627Z] Reassigned from driver 8c31abb8-2591-49df-9984-959bb0b175fc to 64570ae3-4d6a-430f-b46c-9889093ec666. Reason: Acute fever reported by driver'
    const expected =
      'Trip reassigned to relief driver. Reason: Acute fever reported by driver'

    expect(formatConcernRemark(raw)).toBe(expected)
  })

  it('formats audit string without timestamp into a clean sentence', () => {
    const raw =
      'Reassigned from driver 8c31abb8-2591-49df-9984-959bb0b175fc to 64570ae3-4d6a-430f-b46c-9889093ec666. Reason: Vehicle mechanical breakdown'
    const expected =
      'Trip reassigned to relief driver. Reason: Vehicle mechanical breakdown'

    expect(formatConcernRemark(raw)).toBe(expected)
  })

  it('handles strings where reason is empty', () => {
    const raw =
      'Relief driver reassigned: Rajesh K (DRV-0012). Reason: [2026-10-29T10:44:00.627Z] Reassigned from driver 8c31abb8-2591-49df-9984-959bb0b175fc to 64570ae3-4d6a-430f-b46c-9889093ec666. Reason: '
    expect(formatConcernRemark(raw)).toBe('Relief driver reassigned to Rajesh K (DRV-0012).')
  })

  it('preserves clean regular remarks as-is', () => {
    const regularRemark = 'Driver granted medical emergency leave for 2 days.'
    expect(formatConcernRemark(regularRemark)).toBe(regularRemark)
  })

  it('returns empty string for null, undefined, or empty values', () => {
    expect(formatConcernRemark(null)).toBe('')
    expect(formatConcernRemark(undefined)).toBe('')
    expect(formatConcernRemark('')).toBe('')
    expect(formatConcernRemark('   ')).toBe('')
  })
})
