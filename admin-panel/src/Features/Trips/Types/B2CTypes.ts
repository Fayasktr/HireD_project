export interface B2CPackage {
  id: string
  name: string
  description?: string | null
  fixedPrice: number
  includedKm: number
  extraKmRate: number
  includedWaitingMinutes?: number | null
  excessWaitingRatePerMin?: number | null
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface PendingB2CPackageApproval {
  pendingApproval: true
  approvalRequestId: string
  message: string
}

export type B2CPackageMutationResult = B2CPackage | PendingB2CPackageApproval

export interface CreateB2CPackageInput {
  name: string
  description?: string
  fixedPrice: number
  includedKm: number
  extraKmRate: number
  includedWaitingMinutes?: number | null
  excessWaitingRatePerMin?: number | null
}

export interface UpdateB2CPackageInput {
  name?: string
  description?: string
  fixedPrice?: number
  includedKm?: number
  extraKmRate?: number
  includedWaitingMinutes?: number | null
  excessWaitingRatePerMin?: number | null
  isActive?: boolean
}

export type B2CTripType = 'ONE_WAY' | 'ROUND_TRIP'

export interface CreateB2CTripInput {
  tripType: B2CTripType
  customerName: string
  customerPhone: string
  customerEmail?: string
  extraContactPhone?: string
  packageId?: string
  pickupAddress: string
  pickupLatitude?: number
  pickupLongitude?: number
  dropAddress?: string
  dropLatitude?: number
  dropLongitude?: number
  distanceKm?: number
  etaMinutes?: number
  pickupRegionId?: string
  driverId: string
  scheduledAt: string
  notes?: string
}

export interface B2COtpLinkResponse {
  tripId: string
  tripCode: string
  status: string
  tripType: B2CTripType
  customerName: string
  customerPhone: string
  trackingToken: string
  trackingUrl: string
  otp: string | null
}

export interface B2CInvoiceResponse {
  invoiceNumber: string
  tripId: string
  tripCode: string
  customerName: string
  customerPhone: string
  packageName: string
  basePrice: number
  includedKm: number
  actualKm: number
  extraKm: number
  extraKmRate: number
  extraKmAmount: number
  totalAmount: number
  taxAmount: number
  netPayable: number
  invoicedAt: string
}

export interface B2CTripDetail {
  customerName?: string | null
  customerPhone?: string | null
  customerEmail?: string | null
  extraContactPhone?: string | null
  trackingToken?: string | null
  customerRating?: number | null
  customerFeedback?: string | null
  invoicedAt?: string | null
  package?: B2CPackage | null
}
