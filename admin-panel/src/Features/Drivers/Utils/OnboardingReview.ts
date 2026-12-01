import type { Driver, DriverDocumentSide, DriverDocumentStatus } from '@/Features/Drivers/Types'

export const REQUIRED_ONBOARDING_DOCUMENTS: Array<{
  type: 'PCC' | 'PAN' | 'AADHAAR' | 'DRIVING_LICENCE'
  side: DriverDocumentSide
  label: string
  description: string
}> = [
  {
    type: 'PCC',
    side: 'SINGLE',
    label: 'Police Clearance Certificate (PCC)',
    description: 'Official criminal background verification certificate',
  },
  {
    type: 'PAN',
    side: 'SINGLE',
    label: 'Permanent Account Number (PAN)',
    description: 'Income Tax Department PAN identification card',
  },
  {
    type: 'AADHAAR',
    side: 'FRONT',
    label: 'Aadhaar Card (Front Face)',
    description: 'UIDAI government photo identification (front)',
  },
  {
    type: 'AADHAAR',
    side: 'BACK',
    label: 'Aadhaar Card (Back / Address)',
    description: 'UIDAI residential address & QR code verification',
  },
  {
    type: 'DRIVING_LICENCE',
    side: 'FRONT',
    label: 'Commercial Driving Licence (Front)',
    description: 'Valid RTO motor driving licence card (front face)',
  },
  {
    type: 'DRIVING_LICENCE',
    side: 'BACK',
    label: 'Commercial Driving Licence (Back)',
    description: 'RTO vehicle endorsement categories & validity dates',
  },
]

const pendingReviewStatuses = new Set<DriverDocumentStatus>([
  'UPLOADED', 'PENDING_REVIEW', 'UNDER_REVIEW', 'RE_UPLOADED',
])

export function getOnboardingNextAction(driver: Driver) {
  const documents = driver.documents ?? []
  if (driver.status === 'ACTIVE') return { actor: null, label: 'Active' }
  if (driver.status === 'SUSPENDED') return { actor: null, label: 'Suspended' }

  if (documents.some((doc) => doc.status === 'RE_UPLOADED')) {
    return { actor: 'Staff', label: 'Review re-uploaded documents' }
  }
  if (driver.kycSummary?.rejectedCount || documents.some((doc) => doc.status === 'REJECTED')) {
    return { actor: 'Driver', label: 'Re-upload rejected documents' }
  }
  const identityApproved = REQUIRED_ONBOARDING_DOCUMENTS.every(({ type, side }) =>
    documents.some((doc) => doc.documentType === type && doc.side === side && doc.status === 'APPROVED')
  )
  if (identityApproved || driver.kycSummary?.isFullyCompliant) {
    return { actor: 'Staff', label: 'Activate driver' }
  }
  if (driver.kycSummary?.pendingCount || documents.some((doc) => pendingReviewStatuses.has(doc.status))) {
    return { actor: 'Staff', label: 'Review submitted documents' }
  }
  return { actor: 'Driver', label: 'Upload required documents' }
}

const submittedDateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
})

export function formatOnboardingDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : submittedDateFormatter.format(date)
}
