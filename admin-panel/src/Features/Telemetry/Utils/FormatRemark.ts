/**
 * Utility to format operational concern remarks into clean, human-readable sentences,
 * stripping out internal audit timestamps, raw database UUIDs, and redundant prefixes.
 */
export function formatConcernRemark(rawRemark?: string | null): string {
  if (!rawRemark || typeof rawRemark !== 'string') return ''

  const text = rawRemark.trim()
  if (!text) return ''

  // Pattern A: "Relief driver reassigned: {Name (Code)}. Reason: [{Timestamp}] Reassigned from driver {UUID} to {UUID}. Reason: {actualReason}"
  const nestedAuditWithDriver = text.match(
    /^Relief driver reassigned:\s*([^(]+(?:\([^)]+\))?)\.?\s*(?:Reason:\s*)?\[[^\]]+\]\s*Reassigned from driver\s+[a-f0-9-]+\s+to\s+[a-f0-9-]+\.\s*Reason:\s*(.*)$/i
  )

  if (nestedAuditWithDriver) {
    const driver = nestedAuditWithDriver[1].trim()
    const reason = nestedAuditWithDriver[2].trim()
    if (reason) {
      return `Relief driver reassigned to ${driver}. Reason: ${reason}`
    }
    return `Relief driver reassigned to ${driver}.`
  }

  // Pattern B: "[{Timestamp}] Reassigned from driver {UUID} to {UUID}. Reason: {actualReason}"
  const auditOnlyWithTimestamp = text.match(
    /^\[[^\]]+\]\s*Reassigned from driver\s+[a-f0-9-]+\s+to\s+[a-f0-9-]+\.\s*Reason:\s*(.*)$/i
  )
  if (auditOnlyWithTimestamp) {
    const reason = auditOnlyWithTimestamp[1].trim()
    if (reason) {
      return `Trip reassigned to relief driver. Reason: ${reason}`
    }
    return `Trip reassigned to relief driver.`
  }

  // Pattern C: "Reassigned from driver {UUID} to {UUID}. Reason: {actualReason}"
  const auditWithoutTimestamp = text.match(
    /^Reassigned from driver\s+[a-f0-9-]+\s+to\s+[a-f0-9-]+\.\s*Reason:\s*(.*)$/i
  )
  if (auditWithoutTimestamp) {
    const reason = auditWithoutTimestamp[1].trim()
    if (reason) {
      return `Trip reassigned to relief driver. Reason: ${reason}`
    }
    return `Trip reassigned to relief driver.`
  }

  // Pattern D: Catch-all for any strings containing "Reassigned from driver" and UUIDs
  if (text.includes('Reassigned from driver') && /[a-f0-9-]{36}/i.test(text)) {
    const driverMatch = text.match(/Relief driver reassigned:\s*([^(]+(?:\([^)]+\))?)/i)
    const lastReasonMatch = text.match(/Reason:\s*([^.]+(?:\.[^.]+)*)$/i)
    const reason = lastReasonMatch ? lastReasonMatch[1].trim() : ''

    if (driverMatch && reason) {
      return `Relief driver reassigned to ${driverMatch[1].trim()}. Reason: ${reason}`
    }
    if (driverMatch) {
      return `Relief driver reassigned to ${driverMatch[1].trim()}.`
    }
    if (reason) {
      return `Trip reassigned to relief driver. Reason: ${reason}`
    }
    return `Trip reassigned to relief driver.`
  }

  // Pattern E: Return clean remark as-is
  return text
}
