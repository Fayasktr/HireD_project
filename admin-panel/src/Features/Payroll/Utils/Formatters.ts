/**
 * Utility formatters for Payroll Management & Driver Payouts.
 */

export function formatCurrency(amount: string | number | null): string {
  if (amount === null) return '—'
  const num = typeof amount === 'number' ? amount : parseFloat(amount) || 0
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function formatPeriod(period: unknown): string {
  if (!period) return ''
  if (typeof period === 'string') return period
  if (typeof period === 'object' && period !== null) {
    const p = period as { month?: string | number; year?: string | number }
    if (p.month && p.year) {
      if (typeof p.month === 'string' && p.month.includes('-')) {
        return p.month
      }
      return `${p.year}-${String(p.month).padStart(2, '0')}`
    }
    if (p.month) return String(p.month)
  }
  return String(period)
}

export function formatPeriodHuman(period: unknown): string {
  const pStr = formatPeriod(period)
  if (!pStr) return ''
  const parts = pStr.split('-')
  if (parts.length === 2) {
    const year = parseInt(parts[0], 10)
    const month = parseInt(parts[1], 10) - 1
    const d = new Date(year, month, 1)
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    }
  }
  return pStr
}

export function formatTripCode(tripId: string, tripCode?: string): string {
  if (tripCode && tripCode.trim()) return tripCode
  if (!tripId) return 'TRP'
  if (tripId.length > 12) {
    return `#TRP-${tripId.slice(0, 8).toUpperCase()}`
  }
  return `#TRP-${tripId.toUpperCase()}`
}

export function formatEarningsSource(source?: string): string | null {
  if (!source) return null
  if (source === 'walletCreditAmount') return 'Trip Fare'
  if (source === 'fixedShiftRate') return 'Shift Rate'
  return source
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (str) => str.toUpperCase())
    .trim()
}

export function formatExpenseType(type?: string, description?: string): string {
  const raw = type || description || 'Expense'
  const normalized = raw.trim().toUpperCase()
  if (normalized === 'TOLL' || normalized === 'TOLLS') return 'Toll'
  if (normalized === 'PARKING') return 'Parking'
  if (normalized === 'FUEL') return 'Fuel'
  if (normalized === 'PERMIT' || normalized === 'PERMITS') return 'Permit'
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase()
}
