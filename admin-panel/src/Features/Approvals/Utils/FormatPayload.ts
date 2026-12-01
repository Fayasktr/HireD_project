const CURRENCY_KEY_RE = /(fare|amount|salary|limit|rate|price|charge|fee|share)/i
const PERCENT_KEY_RE = /percent/i
const KM_KEY_RE = /(distance|km)$/i

// convert camelCase or snake_case payload keys to readable labels
export function formatPayloadLabel(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
}

// format scalar payload values with currency, percent, or distance units
function formatScalarValue(key: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'number') {
    if (PERCENT_KEY_RE.test(key)) return `${value}%`
    if (/perKmRate|ratePerKm/i.test(key)) return `₹${value.toLocaleString('en-IN')}/km`
    if (KM_KEY_RE.test(key)) return `${value.toLocaleString('en-IN')} km`
    if (CURRENCY_KEY_RE.test(key)) return `₹${value.toLocaleString('en-IN')}`
    return value.toLocaleString('en-IN')
  }
  return String(value)
}

// format array or nested object entries without raw JSON syntax
export function formatPayloadEntry(key: string, value: unknown): string {
  if (Array.isArray(value)) {
    if (value.length === 0) return 'None'
    return value
      .map((entry, idx) => {
        if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
          const rec = entry as Record<string, unknown>
          if ('minDistanceKm' in rec) {
            const range = `${rec.minDistanceKm}–${rec.maxDistanceKm ?? '∞'} km`
            const parts = Object.entries(rec)
              .filter(([k]) => k !== 'minDistanceKm' && k !== 'maxDistanceKm')
              .map(([k, v]) => `${formatPayloadLabel(k)}: ${formatScalarValue(k, v)}`)
            return `${range} (${parts.join(', ')})`
          }
          return Object.entries(rec)
            .map(([k, v]) => `${formatPayloadLabel(k)}: ${formatScalarValue(k, v)}`)
            .join(', ')
        }
        return formatScalarValue(`${key}_${idx}`, entry)
      })
      .join(' • ')
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
    if (entries.length === 0) return 'None'
    return entries.map(([k, v]) => `${formatPayloadLabel(k)}: ${formatScalarValue(k, v)}`).join(' • ')
  }
  return formatScalarValue(key, value)
}
