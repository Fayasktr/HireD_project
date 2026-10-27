/**
 * Utility formatters for Executive Reports and Operational Analytics.
 */

export function formatCurrency(amount: number | undefined | null): string {
  if (amount === undefined || amount === null || isNaN(amount)) {
    return '₹0.00'
  }
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function formatIndianNumber(num: number | undefined | null): string {
  if (num === undefined || num === null || isNaN(num)) {
    return '0'
  }
  return num.toLocaleString('en-IN')
}

export function formatTimeSlot(isoOrTime: string): string {
  if (!isoOrTime) return '--:--'
  if (isoOrTime.includes('T')) {
    try {
      const d = new Date(isoOrTime)
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })
    } catch {
      return isoOrTime
    }
  }
  return isoOrTime
}

export function formatReportDate(isoString: string): string {
  if (!isoString) return '--'
  try {
    const d = new Date(isoString)
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  } catch {
    return isoString
  }
}

export function humanizeStatus(status: string): string {
  switch (status?.toUpperCase()) {
    case 'CLOSED':
      return 'Completed & Closed'
    case 'COMPLETED':
      return 'Fulfilled'
    case 'ONGOING':
      return 'In-Transit Active'
    case 'ASSIGNED':
      return 'Assigned to Driver'
    case 'CANCELLED':
      return 'Cancelled'
    case 'ACCEPTED':
      return 'Accepted & Queued'
    case 'RECEIVED':
      return 'Received (Pending Review)'
    case 'REJECTED':
      return 'Declined'
    case 'CREDITED':
      return 'Settled & Credited'
    case 'PENDING':
      return 'Pending Settlement'
    case 'FARE_OVERRIDE':
      return 'Fare Override'
    case 'EXPENSE_OVER_THRESHOLD':
      return 'Excess Expense'
    case 'SPLIT_MISMATCH':
      return 'Split Ratio Mismatch'
    case 'ADMIN_CLOSED_PAYOUT':
      return 'Admin Manual Settlement'
    default:
      return status ? status.replace(/_/g, ' ') : ''
  }
}
