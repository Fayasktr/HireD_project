import { http, HttpResponse } from 'msw'
import { TELEMETRY_ENDPOINTS } from '@/Features/Telemetry/Api/Endpoints'
import type { DriverConcernItem } from '@/Features/Telemetry/Types'
import { REFERENCE_LIVE_TRIPS, REFERENCE_CONCERNS } from '@/Features/Telemetry/Api/ReferenceTelemetry'
import { AUTH_ENDPOINTS } from '@/Features/Auth/Api/Endpoints'
import { ADMIN_ENDPOINTS } from '@/Features/AdminManagement/Api/Endpoints'
import { PROFILE_ENDPOINTS } from '@/Features/Profile/Api/Endpoints'
import { REFERENCE_LOCATIONS, REFERENCE_POINT_OF_CONTACT, REFERENCE_ADMIN_PROFILE } from '@/Features/Profile/Api/ReferenceProfile'
import type {
  OperatingLocation,
  PointOfContactConfig,
  CreateLocationPayload,
  UpdateLocationPayload,
  UpdatePointOfContactPayload,
  AdminProfile,
  AdminZone,
  CreateZonePayload,
  UpdateZoneStatusPayload,
  UpdateContactPayload,
} from '@/Features/Profile/Types'
import { COMPANY_ENDPOINTS } from '@/Features/B2B/Api/Endpoints'
import { APPROVALS_ENDPOINTS } from '@/Features/Approvals/Api/ApprovalsEndpoints'
import { PAYROLL_ENDPOINTS } from '@/Features/Payroll/Api/Endpoints'
import { DRIVER_ENDPOINTS } from '@/Features/Drivers/Api/DriverEndpoints'
import { NOTIFICATION_ENDPOINTS } from '@/Features/Notifications/Api/NotificationEndpoints'
import type { NotificationItem } from '@/Features/Notifications/Types'
import { REFERENCE_ONBOARDING_DRIVERS, REFERENCE_ROSTER_DRIVERS } from '@/Features/Drivers/Api/ReferenceDrivers'
import { REFERENCE_ORDERS, REFERENCE_DRIVERS as ORDER_REFERENCE_DRIVERS } from '@/Test/Fixtures/ReferenceOrders'
import { REFERENCE_TRIPS } from '@/Features/Trips/Api/ReferenceTrips'
import { REFERENCE_STATEMENTS } from '@/Features/Invoices/Api/ReferenceStatements'
import {
  REFERENCE_BILLING_ISSUES,
  REFERENCE_DRIVER_DELAYS,
  REFERENCE_CLIENT_PERFORMANCE,
  REFERENCE_DRIVER_PAYOUTS,
  REFERENCE_TRIPS_SUMMARY,
  REFERENCE_ORDERS_SUMMARY,
  REFERENCE_DRIVER_WORK_ACTIVITY,
} from '@/Features/Reports/Api/ReferenceReports'
import { getMockOrderAnalytics } from '@/Test/Fixtures/ReferenceOrderAnalytics'
import type { OrderAnalyticsTimeframe } from '@/Features/Orders/Types'
import { isVehicleTypeMatching } from '@/Features/Trips/Utils/DriverEligibility'
import type { Driver, DriverDocumentStatus } from '@/Features/Drivers/Types'
import type { Company, UpdateCompanyPayload, ScheduleCommissionPayload } from '@/Features/B2B/Types'
import type { Order } from '@/Features/Orders/Types'
import type {
  Trip,
  VehicleRequirementType,
  B2CPackage,
  CreateB2CPackageInput,
  UpdateB2CPackageInput,
  CreateB2CTripInput,
  BackdatedReviewItem,
  TripCategory,
  EditPreStartTripInput,
  EditTripAmountInput,
  CreateBackdatedTripInput,
} from '@/Features/Trips/Types'
import type { TripActivityLogItem } from '@/Features/TripLogs/Types'
import type { Statement } from '@/Features/Invoices/Types'

export interface MockAdminRecord {
  id: string
  email: string
  name: string
  fullName: string
  phone?: string
  role: string
  isSuperAdmin: boolean
  isActive: boolean
  status?: string
  createdAt: string
  lastLoginAt?: string
}

const INITIAL_ADMINS: MockAdminRecord[] = [
  {
    id: 'adm_super',
    email: 'superadmin@hired.com',
    name: 'Super Admin',
    fullName: 'Super Admin',
    phone: '+15550001',
    role: 'super_admin',
    isSuperAdmin: true,
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    lastLoginAt: '2026-10-10T08:30:00.000Z',
  },
  {
    id: 'adm_001',
    email: 'admin@hired.com',
    name: 'Operations Admin',
    fullName: 'Operations Admin',
    phone: '+15550002',
    role: 'admin',
    isSuperAdmin: false,
    isActive: true,
    createdAt: '2026-02-01T00:00:00.000Z',
    lastLoginAt: '2026-10-09T14:15:00.000Z',
  },
  {
    id: 'adm_002',
    email: 'inactive@hired.com',
    name: 'Inactive Admin',
    fullName: 'Inactive Admin',
    phone: '+15550003',
    role: 'admin',
    isSuperAdmin: false,
    isActive: false,
    createdAt: '2026-03-01T00:00:00.000Z',
  },
  {
    id: 'adm_003',
    email: 'locked@hired.com',
    name: 'Locked Admin',
    fullName: 'Locked Admin',
    phone: '+15550004',
    role: 'admin',
    isSuperAdmin: false,
    isActive: true,
    createdAt: '2026-04-01T00:00:00.000Z',
  },
]

const INITIAL_COMPANIES: Company[] = [
  {
    id: 'cmp_001',
    name: 'Metro Retail Pvt Ltd',
    gstin: '29ABCDE1234F1Z5',
    billingAddress: 'Plot 42, Industrial Area Phase II, Bangalore, KA 560058',
    status: 'ACTIVE',
    notes: 'Primary retail logistics partner',
    createdAt: '2026-10-08T11:00:00.000Z',
    spoc: {
      id: 'usr_001',
      name: 'Vikram Malhotra',
      email: 'ops@metroretail.com',
      phone: '+919876543201',
      role: 'COMPANY_USER',
      isActive: true,
    },
    activeCommissionConfig: {
      id: 'cfg_001',
      companyId: 'cmp_001',
      driverSharePct: 30,
      hiredSharePct: 70,
      effectiveFrom: '2026-10-08T11:00:00.000Z',
      status: 'ACTIVE',
      rationale: 'Initial agreement',
    },
    commissionHistory: [
      {
        id: 'cfg_001',
        companyId: 'cmp_001',
        driverSharePct: 30,
        hiredSharePct: 70,
        effectiveFrom: '2026-10-08T11:00:00.000Z',
        status: 'ACTIVE',
        rationale: 'Initial agreement',
      },
    ],
    totalOrdersCount: 142,
    activeTripsCount: 5,
  },
  {
    id: 'cmp_002',
    name: 'QuickCart Hyperlocal Pvt Ltd',
    gstin: '27AABCB1567J1Z8',
    billingAddress: '7th Block, Koramangala, Bangalore, KA 560034',
    status: 'ACTIVE',
    notes: 'Quick-commerce grocery client',
    createdAt: '2026-09-15T09:00:00.000Z',
    spoc: {
      id: 'usr_002',
      name: 'Priya Sharma',
      email: 'priya@quickcart.in',
      phone: '+919812345678',
      role: 'COMPANY_USER',
      isActive: true,
    },
    activeCommissionConfig: {
      id: 'cfg_002',
      companyId: 'cmp_002',
      driverSharePct: 35,
      hiredSharePct: 65,
      effectiveFrom: '2026-09-15T09:00:00.000Z',
      status: 'ACTIVE',
      rationale: 'Higher driver incentive clause',
    },
    commissionHistory: [
      {
        id: 'cfg_002',
        companyId: 'cmp_002',
        driverSharePct: 35,
        hiredSharePct: 65,
        effectiveFrom: '2026-09-15T09:00:00.000Z',
        status: 'ACTIVE',
        rationale: 'Higher driver incentive clause',
      },
    ],
    totalOrdersCount: 89,
    activeTripsCount: 2,
  },
  {
    id: 'cmp_003',
    name: 'Zenith Logistics India',
    gstin: '07AAAAA0000A1Z5',
    billingAddress: 'Connaught Place, New Delhi, DL 110001',
    status: 'SUSPENDED',
    notes: 'Suspended due to overdue payment past 60 days',
    createdAt: '2026-08-01T10:00:00.000Z',
    spoc: {
      id: 'usr_003',
      name: 'Rajesh Nair',
      email: 'rajesh@zenithlogistics.in',
      phone: '+919988776655',
      role: 'COMPANY_USER',
      isActive: false,
    },
    activeCommissionConfig: {
      id: 'cfg_003',
      companyId: 'cmp_003',
      driverSharePct: 25,
      hiredSharePct: 75,
      effectiveFrom: '2026-08-01T10:00:00.000Z',
      status: 'ACTIVE',
      rationale: 'Legacy partner rate',
    },
    commissionHistory: [
      {
        id: 'cfg_003',
        companyId: 'cmp_003',
        driverSharePct: 25,
        hiredSharePct: 75,
        effectiveFrom: '2026-08-01T10:00:00.000Z',
        status: 'ACTIVE',
        rationale: 'Legacy partner rate',
      },
    ],
    totalOrdersCount: 310,
    activeTripsCount: 0,
  },
]

let inMemoryAdmins: MockAdminRecord[] = JSON.parse(JSON.stringify(INITIAL_ADMINS))
let inMemoryCompanies: Company[] = JSON.parse(JSON.stringify(INITIAL_COMPANIES))
let inMemoryOnboardingDrivers: Driver[] = JSON.parse(JSON.stringify(REFERENCE_ONBOARDING_DRIVERS))
let inMemoryRosterDrivers: Driver[] = JSON.parse(JSON.stringify(REFERENCE_ROSTER_DRIVERS))
let inMemoryOrders: Order[] = JSON.parse(JSON.stringify(REFERENCE_ORDERS))
let inMemoryTrips: Trip[] = JSON.parse(JSON.stringify(REFERENCE_TRIPS))
let inMemoryTripActivityLogs: TripActivityLogItem[] = []
let inMemoryStatements: Statement[] = JSON.parse(JSON.stringify(REFERENCE_STATEMENTS))

export const INITIAL_B2C_PACKAGES: B2CPackage[] = [
  {
    id: 'pkg-b2c-1',
    name: 'City 4Hr / 40Km Package',
    description: 'Local city package with waiting inclusion',
    fixedPrice: 800,
    includedKm: 40,
    extraKmRate: 20,
    includedWaitingMinutes: 60,
    excessWaitingRatePerMin: 3,
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'pkg-b2c-2',
    name: 'Airport Transfer Package',
    description: 'Direct airport run package',
    fixedPrice: 600,
    includedKm: 30,
    extraKmRate: 22,
    includedWaitingMinutes: 30,
    excessWaitingRatePerMin: 4,
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
]
let inMemoryB2CPackages: B2CPackage[] = JSON.parse(JSON.stringify(INITIAL_B2C_PACKAGES))
let inMemoryB2COtpMap: Record<string, { otp: string; trackingToken: string }> = {}

export const INITIAL_BACKDATED_REVIEWS: BackdatedReviewItem[] = [
  {
    id: 'bdr-001',
    code: 'TRP-OFF-101',
    status: 'COMPLETED',
    isBackdated: true,
    manualEvidence: true,
    reviewStatus: 'PENDING_REVIEW',
    creatorAdminId: 'adm_001',
    backdatedApprovedById: null,
    backdatedRejectedById: null,
    justification: 'Physical trip sheet dispatch due to network outage (FR-1105)',
    rejectionReason: null,
    evidencePhotos: [],
    scheduledAt: '2026-11-20T10:00:00.000Z',
    startOdometerReading: 12000,
    endOdometerReading: 12045,
    odometerDistanceKm: 45,
    vehicleNeeded: 'Car',
    driver: {
      id: 'drv_001',
      driverCode: 'DRV-101',
      fullName: 'Rajesh Kumar',
    },
    createdAt: '2026-11-20T11:00:00.000Z',
  },
  {
    id: 'bdr-002',
    code: 'TRP-OFF-102',
    status: 'COMPLETED',
    isBackdated: true,
    manualEvidence: true,
    reviewStatus: 'PENDING_REVIEW',
    creatorAdminId: 'adm_other',
    backdatedApprovedById: null,
    backdatedRejectedById: null,
    justification: 'Emergency manual dispatch ordered by client',
    rejectionReason: null,
    evidencePhotos: [],
    scheduledAt: '2026-11-21T09:00:00.000Z',
    startOdometerReading: 34500,
    endOdometerReading: 34560,
    odometerDistanceKm: 60,
    vehicleNeeded: 'Truck',
    driver: {
      id: 'drv_002',
      driverCode: 'DRV-102',
      fullName: 'Suresh Patel',
    },
    createdAt: '2026-11-21T10:00:00.000Z',
  },
]
let inMemoryBackdatedReviews: BackdatedReviewItem[] = JSON.parse(JSON.stringify(INITIAL_BACKDATED_REVIEWS))
export interface MockRegionRecord {
  id: string
  name: string
  code: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export const INITIAL_REGIONS: MockRegionRecord[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'NCR',
    code: 'NCR',
    isActive: true,
    createdAt: '2026-11-20T08:00:00.000Z',
    updatedAt: '2026-11-20T08:00:00.000Z',
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Mumbai',
    code: 'MUM_01',
    isActive: true,
    createdAt: '2026-11-20T08:00:00.000Z',
    updatedAt: '2026-11-20T08:00:00.000Z',
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    name: 'Bengaluru',
    code: 'BLR_01',
    isActive: true,
    createdAt: '2026-11-20T08:00:00.000Z',
    updatedAt: '2026-11-20T08:00:00.000Z',
  },
  {
    id: '44444444-4444-4444-8444-444444444444',
    name: 'Chennai',
    code: 'MAA_01',
    isActive: true,
    createdAt: '2026-11-20T08:00:00.000Z',
    updatedAt: '2026-11-20T08:00:00.000Z',
  },
  {
    id: '55555555-5555-4555-8555-555555555555',
    name: 'Hyderabad',
    code: 'HYD_01',
    isActive: true,
    createdAt: '2026-11-20T08:00:00.000Z',
    updatedAt: '2026-11-20T08:00:00.000Z',
  },
  {
    id: '66666666-6666-4666-8666-666666666666',
    name: 'Kolkata',
    code: 'CCU_01',
    isActive: true,
    createdAt: '2026-11-20T08:00:00.000Z',
    updatedAt: '2026-11-20T08:00:00.000Z',
  },
]

export interface MockApprovalRecord {
  id: string
  requestType:
    | 'CLIENT_PRICE_CHART'
    | 'COMPANY_CREDIT_LIMIT'
    | 'OUTSOURCED_PAYOUT'
    | 'BACKDATED_TRIP'
    | 'DRIVER_SALARY_CHANGE'
    | 'GENERAL'
  targetType: string
  targetId: string
  requestedById: string
  reviewedById: string | null
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  payloadJson: Record<string, unknown>
  rejectionReason: string | null
  reviewedAt: string | null
  createdAt: string
  updatedAt: string
}

export const INITIAL_APPROVALS: MockApprovalRecord[] = [
  {
    id: 'e6a18d17-9097-4b68-b7eb-d1cf822cb54a',
    requestType: 'COMPANY_CREDIT_LIMIT',
    targetType: 'COMPANY',
    targetId: 'f7d73981-8041-4543-9ce9-95232ffbf57a',
    requestedById: '9cf3a5aa-2831-4cfa-8919-61f4fa2d89ee',
    reviewedById: null,
    status: 'PENDING',
    payloadJson: {
      creditLimit: 150000,
      region: 'Bengaluru',
      makerName: 'Kavita Nair',
      makerRole: 'ACCOUNTS',
      reason: 'Temporary credit increase for peak season',
    },
    rejectionReason: null,
    reviewedAt: null,
    createdAt: new Date(Date.now() - 3600000).toISOString(),
    updatedAt: new Date(Date.now() - 3600000).toISOString(),
  },
  {
    id: 'b8c29e18-8086-4c59-a6ea-e2be711ca63b',
    requestType: 'BACKDATED_TRIP',
    targetType: 'TRIP',
    targetId: 'a1b2c3d4-e5f6-4a1b-8c2d-3e4f5a6b7c8d',
    requestedById: 'user-ops-2',
    reviewedById: null,
    status: 'PENDING',
    payloadJson: {
      tripAmount: 3200,
      region: 'Mumbai',
      makerName: 'Priya Patel',
      makerRole: 'ADMIN',
      reason: 'VIP emergency dispatch recorded manually',
    },
    rejectionReason: null,
    reviewedAt: null,
    createdAt: new Date(Date.now() - 7200000).toISOString(),
    updatedAt: new Date(Date.now() - 7200000).toISOString(),
  },
  {
    id: 'c9d30f29-9197-4d60-b7fb-f3cf822db74c',
    requestType: 'CLIENT_PRICE_CHART',
    targetType: 'PRICE_CHART',
    targetId: 'chart-south-01',
    requestedById: 'user-accounts-1',
    reviewedById: null,
    status: 'PENDING',
    payloadJson: {
      chartName: 'South Region',
      region: 'NCR',
      makerName: 'Sanjay Sharma',
      makerRole: 'ACCOUNTS',
      reason: 'Updated tariff rates for South Region',
    },
    rejectionReason: null,
    reviewedAt: null,
    createdAt: new Date(Date.now() - 1800000).toISOString(),
    updatedAt: new Date(Date.now() - 1800000).toISOString(),
  },
]

let inMemoryApprovals: MockApprovalRecord[] = JSON.parse(JSON.stringify(INITIAL_APPROVALS))
let inMemoryRegions: MockRegionRecord[] = JSON.parse(JSON.stringify(INITIAL_REGIONS))
let inMemoryLocations: OperatingLocation[] = JSON.parse(JSON.stringify(REFERENCE_LOCATIONS))
let inMemoryPointOfContact: PointOfContactConfig = JSON.parse(JSON.stringify(REFERENCE_POINT_OF_CONTACT))
let inMemoryAdminProfile: AdminProfile = JSON.parse(JSON.stringify(REFERENCE_ADMIN_PROFILE))
let inMemoryConcerns: DriverConcernItem[] = JSON.parse(JSON.stringify(REFERENCE_CONCERNS))

export const REFERENCE_ADMIN_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-1',
    userId: 'admin-1',
    driverId: 'onb-drv-101',
    companyId: null,
    title: 'New Driver Leave Request',
    body: 'Ramesh Pillai requested leave for 2026-11-25.',
    type: 'DRIVER_LEAVE_REQUESTED',
    data: { leaveRequestId: 'leave-101', driverId: 'onb-drv-101', forDate: '2026-11-25' },
    isMarkAsRead: false,
    isRead: false,
    readAt: null,
    createdAt: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
  },
  {
    id: 'notif-2',
    userId: 'admin-1',
    driverId: null,
    companyId: null,
    title: 'B2C Trip Completed — Ready for Accounts',
    body: 'B2C trip TRP-502 completed (24 km). Payout status: PENDING.',
    type: 'B2C_TRIP_COMPLETED',
    data: { tripId: 'trip-502', tripCode: 'TRP-502' },
    isMarkAsRead: false,
    isRead: false,
    readAt: null,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
  },
  {
    id: 'notif-3',
    userId: 'admin-1',
    driverId: 'onb-drv-102',
    companyId: null,
    title: 'Driver Document Re-uploaded',
    body: 'Manoj Kumar re-uploaded Aadhaar Card for review.',
    type: 'DRIVER_DOCUMENT_REUPLOADED',
    data: { driverId: 'onb-drv-102', documentType: 'AADHAAR' },
    isMarkAsRead: true,
    isRead: true,
    readAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 6).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
  },
]

export interface MockOdometerRecord {
  id: string
  tripId: string
  startOdometerReading: number
  startOdometerPhotoKey: string
  endOdometerReading: number | null
  endOdometerPhotoKey: string | null
  odometerDistanceKm: number | null
  gpsDistanceKm: number | null
  discrepancyPercent: number | null
  isDiscrepancyHeld: boolean
  driverExplanation: string | null
  resolvedById: string | null
  resolutionNote: string | null
  resolvedAt: string | null
  createdAt: string
  updatedAt: string
  trip: {
    id: string
    code: string
    company: string
    driver: {
      id: string
      driverCode: string
      user: {
        fullName: string | null
        phone: string | null
      }
    }
  }
}

export const INITIAL_ODOMETER_VERIFICATIONS: MockOdometerRecord[] = [
  {
    id: 'odo-001',
    tripId: 'trip-101',
    startOdometerReading: 12400.0,
    startOdometerPhotoKey: 'https://storage.hired.com/odometer/start-12400.jpg',
    endOdometerReading: 12455.0,
    endOdometerPhotoKey: 'https://storage.hired.com/odometer/end-12455.jpg',
    odometerDistanceKm: 55.0,
    gpsDistanceKm: 42.0,
    discrepancyPercent: 23.64,
    isDiscrepancyHeld: true,
    driverExplanation: 'Highway flyover closure required 13km detour via service road.',
    resolvedById: null,
    resolutionNote: null,
    resolvedAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    trip: {
      id: 'trip-101',
      code: 'TRP-1001',
      company: 'Malabar Seafood Exporters',
      driver: {
        id: 'drv-101',
        driverCode: 'DRV-101',
        user: { fullName: 'Sunil Kulkarni', phone: '9842308819' },
      },
    },
  },
  {
    id: 'odo-002',
    tripId: 'trip-102',
    startOdometerReading: 45000.0,
    startOdometerPhotoKey: 'https://storage.hired.com/odometer/start-45000.jpg',
    endOdometerReading: 45030.0,
    endOdometerPhotoKey: 'https://storage.hired.com/odometer/end-45030.jpg',
    odometerDistanceKm: 30.0,
    gpsDistanceKm: 29.0,
    discrepancyPercent: 3.33,
    isDiscrepancyHeld: false,
    driverExplanation: null,
    resolvedById: null,
    resolutionNote: null,
    resolvedAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    trip: {
      id: 'trip-102',
      code: 'TRP-1002',
      company: 'Priya Handlooms & Spices',
      driver: {
        id: 'drv-102',
        driverCode: 'DRV-102',
        user: { fullName: 'Manoj Kumar', phone: '9895223344' },
      },
    },
  },
]

let inMemoryAdminNotifications: NotificationItem[] = JSON.parse(JSON.stringify(REFERENCE_ADMIN_NOTIFICATIONS))
let inMemoryOdometer: MockOdometerRecord[] = JSON.parse(JSON.stringify(INITIAL_ODOMETER_VERIFICATIONS))
let currentActiveAdmin: MockAdminRecord | null = null

interface MockPriceChartBand {
  id?: string
  minDistanceKm: number
  maxDistanceKm: number | null
  ratePerKm: number
  baseFare: number
}

interface MockClientPriceChart {
  id: string
  name: string
  companyId: string | null
  isDefault: boolean
  bands: MockPriceChartBand[]
  createdAt?: string
  updatedAt?: string
}

interface MockCompanyCreditRecord {
  companyId: string
  creditLimit: number
  usedCredit: number
  reservedCredit: number
  availableCredit: number
  isCreditExceeded: boolean
  updatedAt?: string
}

const INITIAL_GLOBAL_CLIENT_PRICE_CHART: MockClientPriceChart = {
  id: 'chart-global-001',
  name: 'Global Standard Per-Km Chart',
  companyId: null,
  isDefault: true,
  bands: [
    { id: 'band-g1', minDistanceKm: 0, maxDistanceKm: 10, ratePerKm: 25, baseFare: 250 },
    { id: 'band-g2', minDistanceKm: 10, maxDistanceKm: null, ratePerKm: 20, baseFare: 250 },
  ],
}

const INITIAL_COMPANY_PRICE_CHARTS: Record<string, MockClientPriceChart> = {
  'cmp_001': {
    id: 'chart-cmp-001',
    name: 'Metro Retail Custom Rate Chart',
    companyId: 'cmp_001',
    isDefault: false,
    bands: [
      { id: 'band-c1', minDistanceKm: 0, maxDistanceKm: 15, ratePerKm: 22, baseFare: 300 },
      { id: 'band-c2', minDistanceKm: 15, maxDistanceKm: null, ratePerKm: 18, baseFare: 300 },
    ],
  },
  'comp_001': {
    id: 'chart-comp-001',
    name: 'Metro Retail Custom Rate Chart',
    companyId: 'comp_001',
    isDefault: false,
    bands: [
      { id: 'band-c1', minDistanceKm: 0, maxDistanceKm: 15, ratePerKm: 22, baseFare: 300 },
      { id: 'band-c2', minDistanceKm: 15, maxDistanceKm: null, ratePerKm: 18, baseFare: 300 },
    ],
  },
}

const INITIAL_COMPANY_CREDIT_LIMITS: Record<string, MockCompanyCreditRecord> = {
  'cmp_001': {
    companyId: 'cmp_001',
    creditLimit: 100000,
    usedCredit: 45000,
    reservedCredit: 15000,
    availableCredit: 40000,
    isCreditExceeded: false,
  },
  'comp_001': {
    companyId: 'comp_001',
    creditLimit: 100000,
    usedCredit: 45000,
    reservedCredit: 15000,
    availableCredit: 40000,
    isCreditExceeded: false,
  },
}

let inMemoryGlobalClientPriceChart: MockClientPriceChart = JSON.parse(JSON.stringify(INITIAL_GLOBAL_CLIENT_PRICE_CHART))
let inMemoryCompanyClientPriceCharts: Record<string, MockClientPriceChart> = JSON.parse(JSON.stringify(INITIAL_COMPANY_PRICE_CHARTS))
let inMemoryCompanyCreditLimits: Record<string, MockCompanyCreditRecord> = JSON.parse(JSON.stringify(INITIAL_COMPANY_CREDIT_LIMITS))

export function resetTestDatabase(): void {
  inMemoryAdmins = JSON.parse(JSON.stringify(INITIAL_ADMINS))
  inMemoryCompanies = JSON.parse(JSON.stringify(INITIAL_COMPANIES))
  inMemoryOnboardingDrivers = JSON.parse(JSON.stringify(REFERENCE_ONBOARDING_DRIVERS))
  inMemoryRosterDrivers = JSON.parse(JSON.stringify(REFERENCE_ROSTER_DRIVERS))
  inMemoryOrders = JSON.parse(JSON.stringify(REFERENCE_ORDERS))
  inMemoryTrips = JSON.parse(JSON.stringify(REFERENCE_TRIPS))
  inMemoryTripActivityLogs = []
  inMemoryStatements = JSON.parse(JSON.stringify(REFERENCE_STATEMENTS))
  inMemoryLocations = JSON.parse(JSON.stringify(REFERENCE_LOCATIONS))
  inMemoryRegions = JSON.parse(JSON.stringify(INITIAL_REGIONS))
  inMemoryApprovals = JSON.parse(JSON.stringify(INITIAL_APPROVALS))
  inMemoryPointOfContact = JSON.parse(JSON.stringify(REFERENCE_POINT_OF_CONTACT))
  inMemoryAdminProfile = JSON.parse(JSON.stringify(REFERENCE_ADMIN_PROFILE))
  inMemoryConcerns = JSON.parse(JSON.stringify(REFERENCE_CONCERNS))
  inMemoryAdminNotifications = JSON.parse(JSON.stringify(REFERENCE_ADMIN_NOTIFICATIONS))
  inMemoryB2CPackages = JSON.parse(JSON.stringify(INITIAL_B2C_PACKAGES))
  inMemoryB2COtpMap = {}
  inMemoryBackdatedReviews = JSON.parse(JSON.stringify(INITIAL_BACKDATED_REVIEWS))
  inMemoryOdometer = JSON.parse(JSON.stringify(INITIAL_ODOMETER_VERIFICATIONS))
  inMemoryGlobalClientPriceChart = JSON.parse(JSON.stringify(INITIAL_GLOBAL_CLIENT_PRICE_CHART))
  inMemoryCompanyClientPriceCharts = JSON.parse(JSON.stringify(INITIAL_COMPANY_PRICE_CHARTS))
  inMemoryCompanyCreditLimits = JSON.parse(JSON.stringify(INITIAL_COMPANY_CREDIT_LIMITS))
  currentActiveAdmin = null
}

export function setActiveTestAdmin(admin: MockAdminRecord | null): void {
  currentActiveAdmin = admin
}

export function getActiveTestAdmin(): MockAdminRecord | null {
  return currentActiveAdmin
}

export function getInMemoryAdmins(): MockAdminRecord[] {
  return inMemoryAdmins
}

export function setInMemoryAdminProfile(profile: AdminProfile): void {
  inMemoryAdminProfile = JSON.parse(JSON.stringify(profile))
  inMemoryLocations = profile.zones.map((z) => ({
    id: z.id,
    name: z.name || 'Zone',
    region: `${z.name || 'Zone'} Operational Zone`,
    hubAddress: z.address || '',
    operatingRadiusKm: 30,
    contactPhone: z.phone || undefined,
    status: z.status || 'ACTIVE',
    fleetCount: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }))
  inMemoryPointOfContact = {
    email: profile.contact?.supportEmail || '',
    primaryPhone: profile.contact?.supportPhone || '',
    secondaryPhone: '',
    whatsappNumber: profile.contact?.whatsappOperationsNumber || '',
    emergencyHotline: profile.contact?.emergencyNumber || '',
    supportHours: '24/7 Dedicated Ops Desk',
    updatedAt: new Date().toISOString(),
    updatedBy: 'Super Admin',
  }
}

export function getInMemoryCompanies(): Company[] {
  return inMemoryCompanies
}

export function isPasswordStrong(pw: string): boolean {
  if (!pw || pw.length < 8) return false
  const hasNumber = /[0-9]/.test(pw)
  const hasSymbol = /[^A-Za-z0-9]/.test(pw)
  return hasNumber && hasSymbol
}

const inMemoryLiveTrips = [...REFERENCE_LIVE_TRIPS]

export const handlers = [
  // Driver Per-Km Price Chart (Phase 2 FR-507-510)
  http.get(PAYROLL_ENDPOINTS.DRIVER_PRICE_CHART, () => {
    return HttpResponse.json({
      success: true,
      data: {
        id: 'default-driver-chart-id',
        name: 'Standard Driver Per-Km Chart',
        bands: [
          { id: 'b1', minDistanceKm: 0, maxDistanceKm: 10, standardRate: 200, afterEightRate: 300 },
          { id: 'b2', minDistanceKm: 10, maxDistanceKm: 15, standardRate: 250, afterEightRate: 350 },
          { id: 'b3', minDistanceKm: 15, maxDistanceKm: null, standardRate: 350, afterEightRate: 450 },
        ],
      },
    })
  }),
  http.put(PAYROLL_ENDPOINTS.DRIVER_PRICE_CHART, async ({ request }) => {
    const body = (await request.json()) as { name?: string; bands?: unknown[] }
    return HttpResponse.json({
      success: true,
      data: {
        id: 'default-driver-chart-id',
        name: body?.name || 'Standard Driver Per-Km Chart',
        bands: body?.bands || [],
      },
    })
  }),
  // Live Telemetry & Tracking Desk (Epic 09)
  http.get(TELEMETRY_ENDPOINTS.LIVE_TRIPS, ({ request }) => {
    const url = new URL(request.url)
    const search = url.searchParams.get('search')?.toLowerCase()
    const delayStatus = url.searchParams.get('delayStatus')
    const hasConcern = url.searchParams.get('hasConcern')
    const vehicleType = url.searchParams.get('vehicleType')
    const district = url.searchParams.get('district')?.toLowerCase()

    let items = [...inMemoryLiveTrips]

    if (search) {
      items = items.filter(
        (t) =>
          t.code.toLowerCase().includes(search) ||
          t.orderCode.toLowerCase().includes(search) ||
          t.company.toLowerCase().includes(search) ||
          t.driver.fullName.toLowerCase().includes(search) ||
          t.driver.vehicleNumber.toLowerCase().includes(search)
      )
    }

    if (delayStatus && delayStatus !== 'ALL') {
      items = items.filter((t) => t.telemetry.delaySeverity === delayStatus)
    }

    if (hasConcern === 'true' || hasConcern === '1') {
      items = items.filter((t) => Boolean(t.concern?.hasConcern))
    }

    if (vehicleType && vehicleType !== 'ALL') {
      items = items.filter((t) => t.driver.vehicleType === vehicleType || t.vehicleNeeded === vehicleType)
    }

    if (district) {
      items = items.filter((t) => t.driver.district.toLowerCase().includes(district))
    }

    const onTimeCount = inMemoryLiveTrips.filter((t) => t.telemetry.delaySeverity === 'ON_TIME').length
    const delayedCount = inMemoryLiveTrips.filter((t) => t.telemetry.delaySeverity === 'DELAYED').length
    const criticalDelayCount = inMemoryLiveTrips.filter((t) => t.telemetry.delaySeverity === 'CRITICAL').length
    const concernsCount = inMemoryLiveTrips.filter((t) => Boolean(t.concern?.hasConcern)).length

    return HttpResponse.json({
      success: true,
      statusCode: 200,
      status: 'success',
      message: 'Active ongoing trips retrieved successfully',
      data: {
        summary: {
          totalOngoing: inMemoryLiveTrips.length,
          onTimeCount,
          delayedCount,
          criticalDelayCount,
          concernsCount,
        },
        trips: items,
        pagination: {
          page: 1,
          limit: 10,
          total: items.length,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      },
    })
  }),


  http.get('/api/v1/staff/trips/concerns', ({ request }) => {
    const url = new URL(request.url)
    const type = url.searchParams.get('type')
    const status = url.searchParams.get('status')
    const search = url.searchParams.get('search')?.toLowerCase()?.trim()
    const page = Math.max(1, Number(url.searchParams.get('page')) || 1)
    const limit = Math.max(1, Math.min(100, Number(url.searchParams.get('limit')) || 10))

    let items = [...inMemoryConcerns]

    if (type && type !== 'ALL') {
      items = items.filter((c) => c.type === type)
    }

    if (status && status !== 'ALL') {
      items = items.filter((c) => c.status === status)
    }

    if (search) {
      items = items.filter(
        (c) =>
          c.tripCode.toLowerCase().includes(search) ||
          c.companyName.toLowerCase().includes(search) ||
          c.driver.fullName.toLowerCase().includes(search) ||
          c.driver.driverCode.toLowerCase().includes(search) ||
          c.driver.phone.includes(search) ||
          c.driver.vehicleNumber.toLowerCase().includes(search) ||
          c.description.toLowerCase().includes(search) ||
          c.reason.toLowerCase().includes(search) ||
          c.route.pickupAddress.toLowerCase().includes(search) ||
          c.route.dropAddress.toLowerCase().includes(search)
      )
    }

    const summary = {
      totalConcerns: inMemoryConcerns.length,
      pendingCount: inMemoryConcerns.filter((c) => c.status === 'PENDING_REVIEW').length,
      emergencyCount: inMemoryConcerns.filter((c) => c.type === 'EMERGENCY').length,
      preTripCount: inMemoryConcerns.filter((c) => c.type === 'PRE_TRIP').length,
      approvedCount: inMemoryConcerns.filter((c) => c.status === 'APPROVED').length,
      rejectedCount: inMemoryConcerns.filter((c) => c.status === 'REJECTED').length,
    }

    const total = items.length
    const totalPages = Math.max(1, Math.ceil(total / limit))
    const startIndex = (page - 1) * limit
    const paginatedItems = items.slice(startIndex, startIndex + limit)

    return HttpResponse.json({
      success: true,
      concerns: paginatedItems,
      summary,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    })
  }),

  http.patch('/api/v1/staff/trips/concerns/:id/approve', async ({ params, request }) => {
    const { id } = params
    let body: { remark?: string } = {}
    try {
      body = (await request.json()) as { remark?: string }
    } catch {
      // safe fallback
    }

    const concern = inMemoryConcerns.find((c) => c.id === id)
    if (!concern) {
      return HttpResponse.json({ success: false, message: 'Concern not found' }, { status: 404 })
    }

    concern.status = 'APPROVED'
    if (body.remark) {
      concern.remark = body.remark
    }

    // Sync with live trip distress alert
    const liveTrip = REFERENCE_LIVE_TRIPS.find((t) => t.id === concern.tripId || t.concern?.id === concern.id)
    if (liveTrip && liveTrip.concern) {
      liveTrip.concern.status = 'APPROVED'
      liveTrip.concern.hasConcern = false
    }

    // close trip and complete order on emergency
    if (concern.type === 'EMERGENCY') {
      const trip = inMemoryTrips.find((t) => t.id === concern.tripId || t.tripCode === concern.tripCode)
      if (trip) {
        trip.status = 'CLOSED'
        const tripOrderId = trip.orderId
        if (tripOrderId) {
          const order = inMemoryOrders.find((o) => o.id === tripOrderId)
          if (order) {
            order.status = 'COMPLETED'
          }
        }
      }
    }

    return HttpResponse.json({
      success: true,
      message: 'Concern approved successfully',
      data: concern,
      concern,
    })
  }),

  http.patch('/api/v1/staff/trips/concerns/:id/reject', async ({ params, request }) => {
    const { id } = params
    let body: { reason?: string } = {}
    try {
      body = (await request.json()) as { reason?: string }
    } catch {
      // safe fallback
    }

    const reason = body?.reason?.trim()
    if (!reason || reason.length < 3) {
      return HttpResponse.json(
        {
          success: false,
          message: 'A rejection reason of at least 3 characters is mandatory.',
        },
        { status: 400 }
      )
    }

    const concern = inMemoryConcerns.find((c) => c.id === id)
    if (!concern) {
      return HttpResponse.json({ success: false, message: 'Concern not found' }, { status: 404 })
    }

    concern.status = 'REJECTED'
    concern.remark = reason

    // Sync with live trip distress alert
    const liveTrip = REFERENCE_LIVE_TRIPS.find((t) => t.id === concern.tripId || t.concern?.id === concern.id)
    if (liveTrip && liveTrip.concern) {
      liveTrip.concern.status = 'REJECTED'
      liveTrip.concern.hasConcern = false
    }

    return HttpResponse.json({
      success: true,
      message: 'Concern rejected successfully',
      data: concern,
      concern,
    })
  }),

  http.get('/api/v1/staff/trips/live/:id', ({ params }) => {
    const { id } = params
    const trip = REFERENCE_LIVE_TRIPS.find((t) => t.id === id)
    if (!trip) {
      return HttpResponse.json(
        {
          success: false,
          statusCode: 404,
          error: { code: 'NOT_FOUND', message: 'Live trip not found' },
        },
        { status: 404 }
      )
    }
    return HttpResponse.json({
      success: true,
      statusCode: 200,
      status: 'success',
      data: trip,
    })
  }),

  http.post('/api/v1/staff/trips/:id/close-without-otp', async ({ params, request }) => {
    const { id } = params
    const body = (await request.json().catch(() => ({}))) as { reason?: string; notes?: string }

    const liveTripIdx = inMemoryLiveTrips.findIndex((t) => t.id === id || t.code === id)
    let closedTrip = liveTripIdx !== -1 ? inMemoryLiveTrips[liveTripIdx] : null

    if (liveTripIdx !== -1) {
      closedTrip = inMemoryLiveTrips.splice(liveTripIdx, 1)[0]
    }

    const tripIdx = inMemoryTrips.findIndex((t) => t.id === id || t.tripCode === id)
    if (tripIdx !== -1) {
      inMemoryTrips[tripIdx] = {
        ...inMemoryTrips[tripIdx],
        status: 'COMPLETED',
        updatedAt: new Date().toISOString(),
      }
    }

    return HttpResponse.json({
      success: true,
      statusCode: 200,
      status: 'success',
      message: 'Trip completed and closed without customer OTP verification',
      data: {
        tripId: id,
        status: 'COMPLETED',
        outcome: 'CLOSED_BY_ADMIN',
        closedWithoutOtp: true,
        reason: body.reason || 'Operational override by dispatcher',
        closedAt: new Date().toISOString(),
        trip: closedTrip,
      },
    })
  }),


  // --- ORDERS DESK ---
  http.get('/api/v1/staff/orders/triage', ({ request }) => {
    const url = new URL(request.url)
    const search = url.searchParams.get('search')?.toLowerCase().trim() || ''
    const status = url.searchParams.get('status')?.trim() || ''
    const companyId = url.searchParams.get('companyId')?.trim() || ''
    const vehicleNeeded = url.searchParams.get('vehicleNeeded')?.trim() || ''
    const date = url.searchParams.get('date')?.trim() || ''
    const fromDate = url.searchParams.get('fromDate')?.trim() || ''
    const toDate = url.searchParams.get('toDate')?.trim() || ''
    const page = parseInt(url.searchParams.get('page') || '1', 10)
    const limit = parseInt(url.searchParams.get('limit') || '15', 10)

    let filtered = [...inMemoryOrders]
    if (status) {
      if (status === 'ALL_TRIAGE') {
        filtered = filtered.filter((o) => o.status === 'RECEIVED' || o.status === 'ACCEPTED' || o.status === 'ASSIGNED')
      } else if (status === 'ACCEPTED') {
        filtered = filtered.filter((o) => o.status === 'ACCEPTED' || o.status === 'ASSIGNED')
      } else {
        filtered = filtered.filter((o) => o.status === status)
      }
    }
    if (companyId) {
      filtered = filtered.filter((o) => o.companyId === companyId)
    }
    if (vehicleNeeded) {
      filtered = filtered.filter((o) => o.vehicleNeeded?.toLowerCase().includes(vehicleNeeded.toLowerCase()))
    }
    if (date) {
      filtered = filtered.filter(
        (o) =>
          (o.scheduledDate && o.scheduledDate.startsWith(date)) ||
          (o.scheduledAt && o.scheduledAt.startsWith(date)) ||
          (o.createdAt && o.createdAt.startsWith(date))
      )
    }
    if (fromDate) {
      filtered = filtered.filter((o) => {
        const orderDate = (o.scheduledDate || o.scheduledAt || o.createdAt || '').slice(0, 10)
        return !orderDate || orderDate >= fromDate
      })
    }
    if (toDate) {
      filtered = filtered.filter((o) => {
        const orderDate = (o.scheduledDate || o.scheduledAt || o.createdAt || '').slice(0, 10)
        return !orderDate || orderDate <= toDate
      })
    }
    if (search) {
      filtered = filtered.filter(
        (o) =>
          o.orderCode.toLowerCase().includes(search) ||
          o.companyName.toLowerCase().includes(search) ||
          o.pickupAddress.toLowerCase().includes(search) ||
          o.dropAddress.toLowerCase().includes(search) ||
          (o.contactName && o.contactName.toLowerCase().includes(search)) ||
          (o.contactPhone && o.contactPhone.includes(search))
      )
    }

    const total = filtered.length
    const totalPages = Math.max(1, Math.ceil(total / limit))
    const startIndex = (page - 1) * limit
    const paginatedItems = filtered.slice(startIndex, startIndex + limit)

    const summary = {
      totalOrders: inMemoryOrders.length,
      received: inMemoryOrders.filter((o) => o.status === 'RECEIVED').length,
      accepted: inMemoryOrders.filter((o) => o.status === 'ACCEPTED').length,
      assigned: inMemoryOrders.filter((o) => o.status === 'ASSIGNED').length,
      rejected: inMemoryOrders.filter((o) => o.status === 'REJECTED').length,
      totalRevenue: inMemoryOrders
        .filter((o) => o.status === 'ACCEPTED' || o.status === 'ASSIGNED')
        .reduce((sum, o) => sum + (o.fare || o.amount || 0), 0),
    }

    return HttpResponse.json({
      status: 'success',
      data: {
        items: paginatedItems,
        pagination: { page, limit, total, totalPages },
        summary,
      },
    })
  }),

  http.get('/api/v1/staff/orders', ({ request }) => {
    const url = new URL(request.url)
    const search = url.searchParams.get('search')?.toLowerCase().trim() || ''
    const status = url.searchParams.get('status')?.trim() || ''
    let filtered = [...inMemoryOrders]
    if (status && status !== 'ALL' && status !== 'ALL_TRIAGE') {
      if (status === 'ACCEPTED') {
        filtered = filtered.filter((o) => o.status === 'ACCEPTED' || o.status === 'ASSIGNED')
      } else {
        filtered = filtered.filter((o) => o.status === status)
      }
    } else if (status === 'ALL_TRIAGE') {
      filtered = filtered.filter((o) => o.status === 'RECEIVED' || o.status === 'ACCEPTED' || o.status === 'ASSIGNED')
    }
    if (search) {
      filtered = filtered.filter((o) => o.orderCode.toLowerCase().includes(search) || o.companyName.toLowerCase().includes(search))
    }
    const summary = {
      totalOrders: inMemoryOrders.length,
      received: inMemoryOrders.filter((o) => o.status === 'RECEIVED').length,
      accepted: inMemoryOrders.filter((o) => o.status === 'ACCEPTED').length,
      assigned: inMemoryOrders.filter((o) => o.status === 'ASSIGNED').length,
      rejected: inMemoryOrders.filter((o) => o.status === 'REJECTED').length,
      totalRevenue: 0,
    }
    return HttpResponse.json({
      status: 'success',
      data: {
        items: filtered,
        pagination: { page: 1, limit: filtered.length, total: filtered.length, totalPages: 1 },
        summary,
      },
    })
  }),

  http.get('/api/v1/staff/orders/analytics', ({ request }) => {
    const url = new URL(request.url)
    const timeframeParam = (url.searchParams.get('timeframe') || 'WEEK').toUpperCase() as OrderAnalyticsTimeframe
    const validTimeframes: OrderAnalyticsTimeframe[] = ['DAY', 'WEEK', 'MONTH', 'YEAR']
    const timeframe = validTimeframes.includes(timeframeParam) ? timeframeParam : 'WEEK'
    const data = getMockOrderAnalytics(timeframe)
    return HttpResponse.json({
      status: 'success',
      data,
    })
  }),

  http.get('/api/v1/staff/orders/:id/estimate', ({ params, request }) => {
    const order = inMemoryOrders.find((o) => o.id === params.id || o.orderCode === params.id)
    if (!order) {
      return HttpResponse.json({ status: 'error', message: 'Order not found' }, { status: 404 })
    }
    const url = new URL(request.url)
    const driverId = url.searchParams.get('driverId')
    const chart = inMemoryCompanyClientPriceCharts[order.companyId] || inMemoryGlobalClientPriceChart
    const distanceKm = order.distanceKm || 0
    const band = distanceKm > 0
      ? chart.bands.find((b) => distanceKm >= b.minDistanceKm && (b.maxDistanceKm === null || distanceKm < b.maxDistanceKm))
      : undefined
    const billableKm = band ? Math.max(distanceKm - band.minDistanceKm, 0) : 0
    const distanceFare = band ? Math.round(billableKm * band.ratePerKm * 100) / 100 : 0
    const estimatedFare = band ? Math.round((band.baseFare + distanceFare) * 100) / 100 : 0

    let driverPayoutEstimate = null
    if (driverId) {
      const drv =
        ORDER_REFERENCE_DRIVERS.find((d) => d.id === driverId) ||
        inMemoryRosterDrivers.find((d) => d.id === driverId)
      const scheduledIso = order.scheduledAt || `${order.scheduledDate}T${order.scheduledTime || '09:00'}:00.000Z`
      const istHour = new Date(new Date(scheduledIso).getTime() + 330 * 60 * 1000).getUTCHours()
      const isAfterEightPm = istHour >= 20 || istHour < 6
      const baseRate = distanceKm < 10 ? (isAfterEightPm ? 300 : 200) : (isAfterEightPm ? 350 : 250)
      driverPayoutEstimate = {
        driverId,
        driverName: drv?.fullName || 'Selected Driver',
        driverType: 'COMMISSION' as const,
        chartId: 'drv-chart-001',
        chartName: 'Standard Driver Chart',
        distanceKm,
        scheduledAt: scheduledIso,
        isAfterEightPm,
        timeBandLabel: isAfterEightPm ? ('AFTER_8_PM' as const) : ('STANDARD' as const),
        baseRate,
        applicablePercent: 100,
        estimatedPayout: baseRate,
        requiresManualShare: false,
      }
    }

    return HttpResponse.json({
      status: 'success',
      data: {
        orderId: order.id,
        hasEstimate: estimatedFare > 0,
        priceMasked: false,
        clientEstimate: band
          ? {
              chartId: chart.id,
              chartName: chart.name,
              source: chart.companyId ? 'COMPANY_CUSTOM' : 'GLOBAL_DEFAULT',
              pricingMode: 'EXCESS_KM',
              distanceKm,
              baseFare: band.baseFare,
              ratePerKm: band.ratePerKm,
              billableKm,
              distanceFare,
              estimatedFare,
            }
          : null,
        driverPayoutEstimate,
      },
    })
  }),

  // --- CANDIDATE DRIVERS FOR ORDER DISPATCH ---
  http.get('/api/v1/staff/orders/candidate-drivers', () => {
    const activeDrivers = inMemoryRosterDrivers
      .filter((d) => d.status === 'ACTIVE')
      .map((d) => ({
        id: d.id,
        driverCode: d.driverCode,
        fullName: d.fullName,
        phone: d.phone,
        vehicleModel: d.vehicleType || null,
        vehiclePlate: d.vehicleNumber || null,
        vehicleNumber: d.vehicleNumber || null,
        rating: null,
        driverType: d.driverType || null,
        availabilityStatus: 'AVAILABLE',
        availabilityLabel: 'Available',
        isSelectable: true,
        requiresOverride: false,
        conflictTrip: null,
      }))
    return HttpResponse.json({
      status: 'success',
      data: { drivers: activeDrivers },
    })
  }),

  http.get('/api/v1/staff/orders/:id', ({ params }) => {
    const order = inMemoryOrders.find((o) => o.id === params.id || o.orderCode === params.id)
    if (!order) {
      return HttpResponse.json({ status: 'error', message: 'Order not found' }, { status: 404 })
    }
    return HttpResponse.json({
      status: 'success',
      data: {
        order,
        suggestedDrivers: ORDER_REFERENCE_DRIVERS,
      },
    })
  }),

  http.post('/api/v1/staff/orders', async ({ request }) => {
    const body = (await request.json()) as Partial<Order> & {
      fare?: number
      amount?: number
      notes?: string
      distance?: number
      eta?: number
    }
    const newOrder: Order = {
      id: `ord_${Date.now()}`,
      orderCode: `ORD-${Date.now().toString().slice(-6)}`,
      companyId: body.companyId || 'comp_default',
      companyName: body.companyName || 'Corporate Partner',
      status: 'RECEIVED',
      source: body.source || 'B2B_PORTAL',
      pickupAddress: body.pickupAddress || '',
      pickupLatitude: body.pickupLatitude || 0,
      pickupLongitude: body.pickupLongitude || 0,
      dropAddress: body.dropAddress || '',
      dropLatitude: body.dropLatitude || 0,
      dropLongitude: body.dropLongitude || 0,
      vehicleNeeded: body.vehicleNeeded || 'Car',
      goodsType: body.goodsType || 'GENERAL_FREIGHT',
      cargoWeightKg: body.cargoWeightKg || 100,
      distance: body.distance ?? body.distanceKm ?? 10,
      distanceKm: body.distanceKm ?? body.distance ?? 10,
      eta: body.eta ?? body.etaMinutes ?? 30,
      etaMinutes: body.etaMinutes ?? body.eta ?? 30,
      scheduledDate: body.scheduledDate || new Date().toISOString().split('T')[0],
      scheduledTime: body.scheduledTime || '09:00',
      scheduledAt: body.scheduledAt || new Date().toISOString(),
      fare: body.fare || null,
      amount: body.amount || body.fare || null,
      contactName: body.contactName || null,
      contactPhone: body.contactPhone || null,
      notes: body.notes || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    inMemoryOrders.unshift(newOrder)
    return HttpResponse.json({ status: 'success', data: { order: newOrder } }, { status: 201 })
  }),

  http.post('/api/v1/staff/orders/:id/accept', async ({ params, request }) => {
    const body = (await request.json().catch(() => ({}))) as {
      deliveryOtp?: string
      amount?: number
      fare?: number
      driverId?: string
    }
    const orderIndex = inMemoryOrders.findIndex((o) => o.id === params.id || o.orderCode === params.id)
    if (orderIndex === -1) {
      return HttpResponse.json({ status: 'error', message: 'Order not found' }, { status: 404 })
    }
    const finalAmount = Number(body.amount ?? body.fare ?? inMemoryOrders[orderIndex].fare ?? inMemoryOrders[orderIndex].amount ?? 1200)
    const ord = inMemoryOrders[orderIndex]
    const driver = body.driverId
      ? ORDER_REFERENCE_DRIVERS.find((d) => d.id === body.driverId) || {
        id: body.driverId,
        fullName: 'Assigned Driver',
        phone: '9876543210',
        vehiclePlate: 'KL-07-CC-8821',
      }
      : null

    const scheduledDatetime =
      ord.scheduledAt ||
      (ord.scheduledDate
        ? `${ord.scheduledDate}T${ord.scheduledTime || '09:00'}:00.000Z`
        : new Date().toISOString())
    const tripId = `trip-${ord.id}`

    // Synchronously create/update associated trip in inMemoryTrips so it moves into trips desk
    const existingTripIndex = inMemoryTrips.findIndex(
      (t) => t.id === tripId || t.orderCode === ord.orderCode || t.id === `trip-from-${ord.id}`
    )
    const tripToSave: Trip = {
      id: existingTripIndex !== -1 ? inMemoryTrips[existingTripIndex].id : tripId,
      tripCode:
        existingTripIndex !== -1
          ? inMemoryTrips[existingTripIndex].tripCode
          : `TRP-${ord.orderCode || ord.id.slice(-6)}`,
      orderCode: ord.orderCode,
      clientName: ord.companyName,
      contactPersonName: ord.contactName || '',
      contactPersonPhone: ord.contactPhone || '',
      billingReference: null,
      pickupAddress: ord.pickupAddress,
      pickupLatitude: ord.pickupLatitude || 9.9658,
      pickupLongitude: ord.pickupLongitude || 76.2731,
      dropAddress: ord.dropAddress,
      dropLatitude: ord.dropLatitude || 10.1518,
      dropLongitude: ord.dropLongitude || 76.4019,
      scheduledDatetime,
      vehicleType: (ord.vehicleNeeded as VehicleRequirementType) || 'Car',
      tripAmount: finalAmount,
      driverSplitPercent: 70,
      driverShareAmount: Math.round(finalAmount * 0.7 * 100) / 100,
      companyShareAmount: Math.round(finalAmount * 0.3 * 100) / 100,
      status: driver ? 'ASSIGNED' : 'UNASSIGNED',
      otpCode: body.deliveryOtp || ord.deliveryOtp || '4821',
      driverId: driver ? driver.id : null,
      driverName: driver ? driver.fullName : null,
      driverPhone: driver ? driver.phone : null,
      driverVehicleNumber: driver ? driver.vehiclePlate : null,
      assignedAt: driver ? new Date().toISOString() : null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    if (existingTripIndex !== -1) {
      inMemoryTrips[existingTripIndex] = tripToSave
    } else {
      inMemoryTrips.unshift(tripToSave)
    }

    inMemoryOrders[orderIndex] = {
      ...inMemoryOrders[orderIndex],
      status: driver ? 'ASSIGNED' : 'ACCEPTED',
      amount: finalAmount,
      fare: finalAmount,
      deliveryOtp: body.deliveryOtp || ord.deliveryOtp || '4821',
      driverId: driver ? driver.id : inMemoryOrders[orderIndex].driverId,
      driverName: driver ? driver.fullName : inMemoryOrders[orderIndex].driverName,
      driverPhone: driver ? driver.phone : inMemoryOrders[orderIndex].driverPhone,
      tripId: tripToSave.id,
      updatedAt: new Date().toISOString(),
    }
    return HttpResponse.json({
      status: 'success',
      data: {
        orderId: inMemoryOrders[orderIndex].id,
        orderCode: inMemoryOrders[orderIndex].orderCode,
        status: inMemoryOrders[orderIndex].status,
        amount: finalAmount,
        deliveryOtp: inMemoryOrders[orderIndex].deliveryOtp,
        tripId: tripToSave.id,
        tripCode: tripToSave.tripCode,
        driverName: driver ? driver.fullName : null,
        acceptedAt: new Date().toISOString(),
      },
    })
  }),

  http.post('/api/v1/staff/orders/:id/reject', async ({ params, request }) => {
    const body = (await request.json().catch(() => ({}))) as { rejectionReason?: string; reason?: string }
    const orderIndex = inMemoryOrders.findIndex((o) => o.id === params.id || o.orderCode === params.id)
    if (orderIndex === -1) {
      return HttpResponse.json({ status: 'error', message: 'Order not found' }, { status: 404 })
    }
    inMemoryOrders[orderIndex] = {
      ...inMemoryOrders[orderIndex],
      status: 'REJECTED',
      rejectionReason: body.rejectionReason || body.reason || 'Declined',
      updatedAt: new Date().toISOString(),
    }
    return HttpResponse.json({
      status: 'success',
      data: {
        orderId: inMemoryOrders[orderIndex].id,
        status: 'REJECTED',
        rejectionReason: inMemoryOrders[orderIndex].rejectionReason,
      },
    })
  }),

  http.post('/api/v1/staff/orders/:id/credit-decision', async ({ params, request }) => {
    const body = (await request.json().catch(() => ({}))) as {
      action?: 'APPROVE' | 'REJECT'
      reason?: string
      amount?: number
      driverId?: string
    }
    const orderIndex = inMemoryOrders.findIndex((o) => o.id === params.id || o.orderCode === params.id)
    if (orderIndex === -1) {
      return HttpResponse.json({ status: 'error', message: 'Order not found' }, { status: 404 })
    }
    const ord = inMemoryOrders[orderIndex]
    const nextStatus =
      body.action === 'REJECT'
        ? 'REJECTED'
        : body.driverId
          ? 'ASSIGNED'
          : (body.amount ?? ord.amount ?? ord.fare)
            ? 'ACCEPTED'
            : 'RECEIVED'
    inMemoryOrders[orderIndex] = {
      ...ord,
      status: nextStatus,
      amount: body.amount ?? ord.amount,
      fare: body.amount ?? ord.fare,
      updatedAt: new Date().toISOString(),
    }
    return HttpResponse.json({
      status: 'success',
      data: {
        id: ord.id,
        code: ord.orderCode,
        status: nextStatus,
        isCreditHeld: false,
        creditHeldReason: null,
        decision: body.action || 'APPROVE',
        reason: body.reason || '',
        decidedByAdminId: 'admin-1',
      },
    })
  }),

  http.patch('/api/v1/staff/orders/:id/fare', async ({ params, request }) => {
    const body = (await request.json().catch(() => ({}))) as { amount?: number; reason?: string; notes?: string }
    const orderIndex = inMemoryOrders.findIndex((o) => o.id === params.id || o.orderCode === params.id)
    if (orderIndex === -1) {
      return HttpResponse.json({ status: 'error', message: 'Order not found' }, { status: 404 })
    }
    inMemoryOrders[orderIndex] = {
      ...inMemoryOrders[orderIndex],
      fare: body.amount ?? inMemoryOrders[orderIndex].fare,
      amount: body.amount ?? inMemoryOrders[orderIndex].amount,
      fareAdjustmentNote: body.reason || body.notes,
      updatedAt: new Date().toISOString(),
    }
    return HttpResponse.json({
      status: 'success',
      data: {
        orderId: inMemoryOrders[orderIndex].id,
        amount: body.amount,
        adjustedAt: new Date().toISOString(),
      },
    })
  }),

  http.post('/api/v1/staff/orders/:id/dispatch', async ({ params, request }) => {
    const body = (await request.json().catch(() => ({}))) as {
      driverId?: string
      amount?: number
      note?: string
    }
    const orderIndex = inMemoryOrders.findIndex((o) => o.id === params.id || o.orderCode === params.id)
    if (orderIndex === -1) {
      return HttpResponse.json({ status: 'error', message: 'Order not found' }, { status: 404 })
    }
    const driver = ORDER_REFERENCE_DRIVERS.find((d) => d.id === body.driverId) || {
      id: body.driverId,
      fullName: 'Assigned Driver',
      phone: '9876543210',
      vehiclePlate: 'KL-07-CC-8821',
    }
    const ord = inMemoryOrders[orderIndex]
    const tripId = `trip-${ord.id}`
    const tripIndex = inMemoryTrips.findIndex(
      (t) => t.id === tripId || t.orderCode === ord.orderCode || t.id === `trip-from-${ord.id}`
    )
    if (tripIndex !== -1) {
      inMemoryTrips[tripIndex] = {
        ...inMemoryTrips[tripIndex],
        status: 'ASSIGNED',
        driverId: driver.id,
        driverName: driver.fullName,
        driverPhone: driver.phone,
        driverVehicleNumber: driver.vehiclePlate,
        assignedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
    } else {
      const scheduledDatetime =
        ord.scheduledAt ||
        (ord.scheduledDate
          ? `${ord.scheduledDate}T${ord.scheduledTime || '09:00'}:00.000Z`
          : new Date().toISOString())
      inMemoryTrips.unshift({
        id: tripId,
        tripCode: `TRP-${ord.orderCode || ord.id.slice(-6)}`,
        orderCode: ord.orderCode,
        clientName: ord.companyName,
        contactPersonName: ord.contactName || '',
        contactPersonPhone: ord.contactPhone || '',
        billingReference: null,
        pickupAddress: ord.pickupAddress,
        pickupLatitude: ord.pickupLatitude || 9.9658,
        pickupLongitude: ord.pickupLongitude || 76.2731,
        dropAddress: ord.dropAddress,
        dropLatitude: ord.dropLatitude || 10.1518,
        dropLongitude: ord.dropLongitude || 76.4019,
        scheduledDatetime,
        vehicleType: (ord.vehicleNeeded as VehicleRequirementType) || 'Car',
        tripAmount: ord.fare || ord.amount || 1500,
        driverSplitPercent: 70,
        driverShareAmount: Math.round((ord.fare || ord.amount || 1500) * 0.7 * 100) / 100,
        companyShareAmount: Math.round((ord.fare || ord.amount || 1500) * 0.3 * 100) / 100,
        status: 'ASSIGNED',
        otpCode: ord.deliveryOtp || '4821',
        driverId: driver.id,
        driverName: driver.fullName,
        driverPhone: driver.phone,
        driverVehicleNumber: driver.vehiclePlate,
        assignedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
    }

    inMemoryOrders[orderIndex] = {
      ...inMemoryOrders[orderIndex],
      status: 'ASSIGNED',
      amount: body.amount ?? inMemoryOrders[orderIndex].amount,
      fare: body.amount ?? inMemoryOrders[orderIndex].fare,
      fareAdjustmentNote: body.note ?? inMemoryOrders[orderIndex].fareAdjustmentNote,
      driverId: driver.id,
      driverName: driver.fullName,
      driverPhone: driver.phone,
      tripId,
      updatedAt: new Date().toISOString(),
    }
    return HttpResponse.json({
      status: 'success',
      data: {
        orderId: inMemoryOrders[orderIndex].id,
        status: 'ASSIGNED',
        tripId,
        tripCode: `TRP-${inMemoryOrders[orderIndex].orderCode}`,
        driverName: driver.fullName,
        driverVehicleNumber: driver.vehiclePlate,
        deliveryOtp: inMemoryOrders[orderIndex].deliveryOtp || '4821',
      },
    })
  }),

  // --- TRIPS DESK & LIVE TELEMETRY ---
  http.get(TELEMETRY_ENDPOINTS.LIVE_TRIPS, ({ request }) => {
    const url = new URL(request.url)
    const search = url.searchParams.get('search')?.toLowerCase()
    const delayStatus = url.searchParams.get('delayStatus')
    const hasConcern = url.searchParams.get('hasConcern')
    const vehicleType = url.searchParams.get('vehicleType')
    const district = url.searchParams.get('district')?.toLowerCase()

    let items = [...REFERENCE_LIVE_TRIPS]

    if (search) {
      items = items.filter(
        (t) =>
          t.code.toLowerCase().includes(search) ||
          t.orderCode.toLowerCase().includes(search) ||
          t.company.toLowerCase().includes(search) ||
          t.driver.fullName.toLowerCase().includes(search) ||
          t.driver.vehicleNumber.toLowerCase().includes(search)
      )
    }

    if (delayStatus && delayStatus !== 'ALL') {
      items = items.filter((t) => t.telemetry.delaySeverity === delayStatus)
    }

    if (hasConcern === 'true' || hasConcern === '1') {
      items = items.filter((t) => Boolean(t.concern?.hasConcern))
    }

    if (vehicleType && vehicleType !== 'ALL') {
      items = items.filter((t) => t.driver.vehicleType === vehicleType || t.vehicleNeeded === vehicleType)
    }

    if (district) {
      items = items.filter((t) => t.driver.district.toLowerCase().includes(district))
    }

    const onTimeCount = REFERENCE_LIVE_TRIPS.filter((t) => t.telemetry.delaySeverity === 'ON_TIME').length
    const delayedCount = REFERENCE_LIVE_TRIPS.filter((t) => t.telemetry.delaySeverity === 'DELAYED').length
    const criticalDelayCount = REFERENCE_LIVE_TRIPS.filter((t) => t.telemetry.delaySeverity === 'CRITICAL').length
    const concernsCount = REFERENCE_LIVE_TRIPS.filter((t) => Boolean(t.concern?.hasConcern)).length

    return HttpResponse.json({
      success: true,
      statusCode: 200,
      status: 'success',
      message: 'Active ongoing trips retrieved successfully',
      data: {
        summary: {
          totalOngoing: REFERENCE_LIVE_TRIPS.length,
          totalTrips: REFERENCE_LIVE_TRIPS.length,
          onTimeCount,
          delayedCount,
          criticalDelayCount,
          concernsCount,
          unassignedCount: inMemoryTrips.filter((t) => t.status === 'UNASSIGNED').length,
          inTransitCount: inMemoryTrips.filter((t) => t.status === 'STARTED').length,
          completedTodayCount: inMemoryTrips.filter((t) => t.status === 'COMPLETED').length,
        },
        trips: items,
        items,
        pagination: {
          page: 1,
          limit: 10,
          total: items.length,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      },
    })
  }),

  http.get('/api/v1/staff/trips/live/:id', ({ params }) => {
    const { id } = params
    const trip = REFERENCE_LIVE_TRIPS.find((t) => t.id === id)
    if (!trip) {
      return HttpResponse.json(
        {
          success: false,
          statusCode: 404,
          error: { code: 'NOT_FOUND', message: 'Live trip not found' },
        },
        { status: 404 }
      )
    }
    return HttpResponse.json({
      success: true,
      statusCode: 200,
      status: 'success',
      data: trip,
    })
  }),

  http.get('/api/v1/staff/trips', ({ request }) => {
    const url = new URL(request.url)
    const search = url.searchParams.get('search')?.toLowerCase().trim() || ''
    const status = url.searchParams.get('status')?.trim() || ''
    const entityType = url.searchParams.get('entityType')?.trim() || ''
    const category = url.searchParams.get('category')?.trim() || ''
    const b2cType = url.searchParams.get('b2cType')?.trim() || ''
    const date = url.searchParams.get('date')?.trim() || ''
    const isBackdated = url.searchParams.get('isBackdated')?.trim()
    const page = parseInt(url.searchParams.get('page') || '1', 10)
    const limit = parseInt(url.searchParams.get('limit') || '25', 10)

    let filtered = [...inMemoryTrips]
    if (status && status !== 'ALL') {
      filtered = filtered.filter((t) => t.status === status)
    }
    if (entityType && entityType !== 'ALL') {
      filtered = filtered.filter((t) => (t.entityType || 'B2B') === entityType)
    }
    if (category && category !== 'ALL') {
      filtered = filtered.filter((t) => t.category === category)
    }
    if (b2cType && b2cType !== 'ALL') {
      filtered = filtered.filter((t) => t.b2cType === b2cType)
    }
    if (isBackdated === 'true') {
      filtered = filtered.filter((t) => Boolean(t.isBackdated))
    }
    if (date) {
      filtered = filtered.filter((t) => t.scheduledDatetime && t.scheduledDatetime.startsWith(date))
    }
    if (search) {
      filtered = filtered.filter(
        (t) =>
          t.tripCode.toLowerCase().includes(search) ||
          t.clientName.toLowerCase().includes(search) ||
          t.pickupAddress.toLowerCase().includes(search) ||
          t.dropAddress.toLowerCase().includes(search) ||
          (t.driverName && t.driverName.toLowerCase().includes(search))
      )
    }
    const startIndex = (page - 1) * limit
    const paginatedItems = filtered.slice(startIndex, startIndex + limit)

    return HttpResponse.json({
      status: 'success',
      data: {
        items: paginatedItems,
        total: filtered.length,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
        summary: {
          totalTrips: inMemoryTrips.length,
          unassignedCount: inMemoryTrips.filter((t) => t.status === 'UNASSIGNED').length,
          inTransitCount: inMemoryTrips.filter((t) => t.status === 'STARTED').length,
          completedTodayCount: inMemoryTrips.filter((t) => t.status === 'COMPLETED').length,
        },
      },
    })
  }),

  http.get('/api/v1/staff/trips/pending-reviews', ({ request }) => {
    const url = new URL(request.url)
    const page = parseInt(url.searchParams.get('page') || '1', 10)
    const limit = parseInt(url.searchParams.get('limit') || '20', 10)
    const pending = inMemoryBackdatedReviews.filter((r) => r.reviewStatus === 'PENDING_REVIEW')
    const paginated = pending.slice((page - 1) * limit, page * limit)
    return HttpResponse.json({
      success: true,
      data: {
        items: paginated,
        pagination: {
          total: pending.length,
          page,
          limit,
          totalPages: Math.max(1, Math.ceil(pending.length / limit)),
        },
      },
    })
  }),

  http.post('/api/v1/staff/trips/offline', async ({ request }) => {
    const body = (await request.json()) as CreateBackdatedTripInput
    const distanceKm = Math.max(0, (body.endOdometerReading || 0) - (body.startOdometerReading || 0))
    const activeDriver = inMemoryRosterDrivers.find((d) => d.id === body.driverId) || {
      id: body.driverId,
      fullName: 'Assigned Driver',
      phone: '+919876543210',
      vehicleNumber: 'KA-01-AB-1234',
    }
    const newId = `trip-offline-${Date.now()}`
    const newCode = `TRP-OFF-${100 + inMemoryBackdatedReviews.length + 1}`
    const reviewItem: BackdatedReviewItem = {
      id: newId,
      code: newCode,
      status: 'COMPLETED',
      isBackdated: true,
      manualEvidence: true,
      reviewStatus: 'PENDING_REVIEW',
      creatorAdminId: currentActiveAdmin?.id || 'adm_001',
      backdatedApprovedById: null,
      backdatedRejectedById: null,
      justification: body.justification,
      rejectionReason: null,
      evidencePhotos: body.evidencePhotos || [],
      scheduledAt: body.scheduledAt,
      startOdometerReading: body.startOdometerReading,
      endOdometerReading: body.endOdometerReading,
      odometerDistanceKm: distanceKm,
      vehicleNeeded: body.vehicleNeeded,
      driver: {
        id: activeDriver.id,
        driverCode: `DRV-${activeDriver.id.slice(-3)}`,
        fullName: activeDriver.fullName,
      },
      createdAt: new Date().toISOString(),
    }
    inMemoryBackdatedReviews.unshift(reviewItem)

    const newTrip: Trip = {
      id: newId,
      tripCode: newCode,
      orderCode: `ORD-${Date.now().toString().slice(-4)}`,
      clientName: body.clientName,
      contactPersonName: body.contactPersonName,
      contactPersonPhone: body.contactPersonPhone,
      pickupAddress: body.pickupAddress,
      pickupLatitude: body.pickupLatitude || 12.9716,
      pickupLongitude: body.pickupLongitude || 77.5946,
      dropAddress: body.dropAddress,
      dropLatitude: body.dropLatitude || 12.9352,
      dropLongitude: body.dropLongitude || 77.6245,
      scheduledDatetime: body.scheduledAt,
      status: 'COMPLETED',
      vehicleType: (body.vehicleNeeded as VehicleRequirementType) || 'Car',
      vehicleNumber: activeDriver.vehicleNumber || 'KA-01-AB-1234',
      driverVehicleNumber: activeDriver.vehicleNumber || 'KA-01-AB-1234',
      driverId: activeDriver.id,
      driverName: activeDriver.fullName,
      driverPhone: activeDriver.phone,
      entityType: 'B2B',
      category: body.category || 'DELIVERY',
      isBackdated: true,
      manualEvidence: true,
      reviewStatus: 'PENDING_REVIEW',
      justification: body.justification,
      startOdometerReading: body.startOdometerReading,
      endOdometerReading: body.endOdometerReading,
      tripAmount: body.tripAmount || 0,
      driverShareAmount: 0,
      otpCode: '123456',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    inMemoryTrips.unshift(newTrip)

    return HttpResponse.json(
      {
        success: true,
        data: reviewItem,
      },
      { status: 201 }
    )
  }),

  http.get('/api/v1/staff/trips/:id', ({ params }) => {
    const trip = inMemoryTrips.find((t) => t.id === params.id)
    if (!trip) {
      return HttpResponse.json({ status: 'error', message: 'Trip not found' }, { status: 404 })
    }
    return HttpResponse.json({ status: 'success', data: { trip } })
  }),

  http.post('/api/v1/staff/trips', async ({ request }) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const body = (await request.json()) as any as Partial<Trip> & {
      driverSplitPercent?: number
      tripAmount: number
      clientName: string
      contactPersonName: string
      contactPersonPhone: string
      pickupAddress: string
      pickupLatitude: number
      pickupLongitude: number
      dropAddress: string
      dropLatitude: number
      dropLongitude: number
      scheduledDatetime: string
      vehicleType?: VehicleRequirementType
      vehicleName?: string
      vehicleNumber?: string
      transmission?: 'MANUAL' | 'AUTOMATIC'
      billingReference?: string
      driverId?: string
      category?: TripCategory
      otpRequired?: boolean
      customChecklistConfig?: Array<{ id: string; label: string; required: boolean }>
    }
    const newTrip: Trip = {
      id: `trip-${Date.now()}`,
      tripCode: `TRP-${1000 + inMemoryTrips.length + 1}`,
      orderCode: `ORD-${Date.now().toString().slice(-4)}`,
      clientName: body.clientName,
      contactPersonName: body.contactPersonName,
      contactPersonPhone: body.contactPersonPhone,
      billingReference: body.billingReference || null,
      pickupAddress: body.pickupAddress,
      pickupLatitude: body.pickupLatitude,
      pickupLongitude: body.pickupLongitude,
      dropAddress: body.dropAddress,
      dropLatitude: body.dropLatitude,
      dropLongitude: body.dropLongitude,
      scheduledDatetime: body.scheduledDatetime,
      vehicleType: body.vehicleType || 'Car',
      vehicleName: body.vehicleName || null,
      vehicleNumber: body.vehicleNumber || null,
      transmission: body.transmission || null,
      driverVehicleNumber: body.vehicleNumber || null,
      tripAmount: body.tripAmount,
      driverSplitPercent: body.driverSplitPercent ?? 0,
      driverShareAmount: body.driverSplitPercent != null ? Number(((body.tripAmount * body.driverSplitPercent) / 100).toFixed(2)) : 0,
      companyShareAmount: body.driverSplitPercent != null ? Number((body.tripAmount - (body.tripAmount * body.driverSplitPercent) / 100).toFixed(2)) : body.tripAmount,
      status: body.driverId ? 'ASSIGNED' : 'UNASSIGNED',
      otpCode: '123456',
      driverId: body.driverId || null,
      driverName: body.driverId ? 'Assigned Driver' : null,
      assignedAt: body.driverId ? new Date().toISOString() : null,
      category: body.category || 'DELIVERY',
      otpRequired: body.otpRequired ?? (body.category === 'OTHER_WORKS' ? false : true),
      customChecklistConfig: body.customChecklistConfig || undefined,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    inMemoryTrips.unshift(newTrip)
    return HttpResponse.json({ status: 'success', data: { trip: newTrip } }, { status: 201 })
  }),

  http.post('/api/v1/staff/trips/:id/assign', async ({ params, request }) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const body = (await request.json()) as any as {
      driverId?: string
      driverName?: string
      driverPhone?: string
      driverVehicleNumber?: string
    }
    const tripIndex = inMemoryTrips.findIndex((t) => t.id === params.id)
    if (tripIndex === -1) {
      return HttpResponse.json({ status: 'error', message: 'Trip not found' }, { status: 404 })
    }
    inMemoryTrips[tripIndex] = {
      ...inMemoryTrips[tripIndex],
      driverId: body.driverId,
      driverName: body.driverName,
      driverPhone: body.driverPhone,
      driverVehicleNumber: body.driverVehicleNumber,
      status: 'ASSIGNED',
      assignedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    return HttpResponse.json({ status: 'success', data: { trip: inMemoryTrips[tripIndex] } })
  }),

  http.post('/api/v1/staff/trips/:id/reassign', async ({ params, request }) => {
    const body = (await request.json().catch(() => ({}))) as { newDriverId?: string; driverId?: string }
    const tripIndex = inMemoryTrips.findIndex((t) => t.id === params.id)
    if (tripIndex !== -1) {
      inMemoryTrips[tripIndex] = {
        ...inMemoryTrips[tripIndex],
        driverId: body.newDriverId || body.driverId,
        driverName: 'Replacement Driver',
        status: 'ASSIGNED',
        updatedAt: new Date().toISOString(),
      }
    }
    return HttpResponse.json({
      status: 'success',
      data: {
        tripId: params.id,
        status: 'ASSIGNED',
        reassignedAt: new Date().toISOString(),
        driver: {
          id: body.newDriverId || 'drv-102',
          driverCode: 'DRV-102',
          fullName: 'Replacement Driver',
        },
      },
    })
  }),

  http.post('/api/v1/staff/trips/:id/cancel', ({ params }) => {
    const tripIndex = inMemoryTrips.findIndex((t) => t.id === params.id)
    if (tripIndex === -1) {
      return HttpResponse.json({ status: 'error', message: 'Trip not found' }, { status: 404 })
    }
    inMemoryTrips[tripIndex] = {
      ...inMemoryTrips[tripIndex],
      status: 'CANCELLED',
      updatedAt: new Date().toISOString(),
    }
    return HttpResponse.json({ status: 'success', data: { trip: inMemoryTrips[tripIndex] } })
  }),

  http.patch('/api/v1/staff/trips/:id', async ({ params, request }) => {
    const tripIndex = inMemoryTrips.findIndex((t) => t.id === params.id)
    if (tripIndex === -1) {
      return HttpResponse.json({ status: 'error', message: 'Trip not found' }, { status: 404 })
    }
    const existingTrip = inMemoryTrips[tripIndex]
    const isEditableStatus =
      existingTrip.status === 'ASSIGNED' ||
      existingTrip.status === 'UNASSIGNED' ||
      existingTrip.status === 'STARTED'
    if (!isEditableStatus) {
      return HttpResponse.json(
        { status: 'error', message: 'Completed or cancelled trips cannot be edited.' },
        { status: 400 }
      )
    }
    const isActiveTrip = existingTrip.status === 'STARTED'
    const body = (await request.json()) as EditPreStartTripInput
    const changes: Record<string, { from: unknown; to: unknown }> = {}
    if (body.pickupAddress && body.pickupAddress !== existingTrip.pickupAddress) {
      changes.pickupAddress = { from: existingTrip.pickupAddress, to: body.pickupAddress }
    }
    if (body.dropAddress && body.dropAddress !== existingTrip.dropAddress) {
      changes.dropAddress = { from: existingTrip.dropAddress, to: body.dropAddress }
    }
    if (body.contactName && body.contactName !== existingTrip.contactPersonName) {
      changes.contactName = { from: existingTrip.contactPersonName, to: body.contactName }
    }
    if (body.contactPhone && body.contactPhone !== existingTrip.contactPersonPhone) {
      changes.contactPhone = { from: existingTrip.contactPersonPhone, to: body.contactPhone }
    }
    if (body.pickupRegionId !== undefined && body.pickupRegionId !== existingTrip.pickupRegionId) {
      changes.pickupRegionId = { from: existingTrip.pickupRegionId ?? null, to: body.pickupRegionId }
    }
    if (body.company && body.company !== existingTrip.clientName) {
      changes.company = { from: existingTrip.clientName, to: body.company }
    }
    if (body.driverMessage?.trim()) {
      changes.driverMessage = { from: null, to: body.driverMessage.trim() }
    }

    const updatedTrip: Trip = {
      ...existingTrip,
      clientName: body.company || existingTrip.clientName,
      otpRequired: body.otpRequired ?? existingTrip.otpRequired,
      vehicleType: (body.vehicleNeeded as VehicleRequirementType) || existingTrip.vehicleType,
      pickupAddress: body.pickupAddress || existingTrip.pickupAddress,
      pickupLatitude: body.pickupLatitude ?? existingTrip.pickupLatitude,
      pickupLongitude: body.pickupLongitude ?? existingTrip.pickupLongitude,
      dropAddress: body.dropAddress || existingTrip.dropAddress,
      dropLatitude: body.dropLatitude ?? existingTrip.dropLatitude,
      dropLongitude: body.dropLongitude ?? existingTrip.dropLongitude,
      scheduledDatetime: body.scheduledAt || existingTrip.scheduledDatetime,
      driverId: body.driverId !== undefined ? body.driverId : existingTrip.driverId,
      pickupRegionId: body.pickupRegionId !== undefined ? body.pickupRegionId : existingTrip.pickupRegionId,
      contactPersonName: body.contactName ?? existingTrip.contactPersonName,
      contactPersonPhone: body.contactPhone ?? existingTrip.contactPersonPhone,
      b2cDetail: existingTrip.b2cDetail
        ? {
            ...existingTrip.b2cDetail,
            customerEmail:
              body.customerEmail !== undefined ? body.customerEmail : existingTrip.b2cDetail.customerEmail,
            extraContactPhone:
              body.extraContactPhone !== undefined
                ? body.extraContactPhone
                : existingTrip.b2cDetail.extraContactPhone,
          }
        : existingTrip.b2cDetail,
      updatedAt: new Date().toISOString(),
    }
    inMemoryTrips[tripIndex] = updatedTrip

    const changedFields = Object.keys(changes)
    inMemoryTripActivityLogs.push({
      id: `log-${Date.now()}-${inMemoryTripActivityLogs.length}`,
      tripId: updatedTrip.id,
      tripCode: updatedTrip.tripCode,
      company: updatedTrip.clientName,
      pickupRegionId: updatedTrip.pickupRegionId ?? null,
      eventType: 'TRIP_EDITED',
      category: 'EDIT',
      actor: {
        type: 'ADMIN',
        userId: currentActiveAdmin?.id ?? 'adm-1',
        name: currentActiveAdmin?.name ?? 'Admin User',
        role: currentActiveAdmin?.role ?? 'ADMIN',
      },
      fromDriver: null,
      toDriver: null,
      summary: isActiveTrip
        ? `Active trip details edited (${changedFields.join(', ') || 'details'})`
        : `Trip details edited (${changedFields.join(', ') || 'details'})`,
      reason: body.reason ?? body.notes ?? body.driverMessage ?? null,
      metadata: {
        changes,
        activeEdit: isActiveTrip,
        ...(body.driverMessage ? { driverMessage: body.driverMessage } : {}),
      },
      isSynthesized: false,
      createdAt: new Date().toISOString(),
    })

    return HttpResponse.json({ status: 'success', data: { trip: updatedTrip } })
  }),

  http.patch('/api/v1/staff/trips/:id/amount', async ({ params, request }) => {
    const tripIndex = inMemoryTrips.findIndex((t) => t.id === params.id)
    if (tripIndex === -1) {
      return HttpResponse.json({ status: 'error', message: 'Trip not found' }, { status: 404 })
    }
    const existingTrip = inMemoryTrips[tripIndex]
    if (existingTrip.isAmountEditable === false) {
      return HttpResponse.json(
        {
          status: 'error',
          message:
            existingTrip.amountEditLockReason ||
            'Trip amount is locked because this trip is already included in a submitted statement or invoice',
        },
        { status: 409 }
      )
    }
    const body = (await request.json()) as EditTripAmountInput
    const previousAmount = existingTrip.tripAmount
    const nextCompanyShare = Math.max(0, body.tripAmount - existingTrip.driverShareAmount)
    const updatedTrip: Trip = {
      ...existingTrip,
      tripAmount: body.tripAmount,
      companyShareAmount: nextCompanyShare,
      updatedAt: new Date().toISOString(),
    }
    inMemoryTrips[tripIndex] = updatedTrip

    inMemoryTripActivityLogs.push({
      id: `log-amt-${Date.now()}-${inMemoryTripActivityLogs.length}`,
      tripId: updatedTrip.id,
      tripCode: updatedTrip.tripCode,
      company: updatedTrip.clientName,
      pickupRegionId: updatedTrip.pickupRegionId ?? null,
      eventType: 'TRIP_EDITED',
      category: 'EDIT',
      actor: {
        type: 'ADMIN',
        userId: currentActiveAdmin?.id ?? 'adm-1',
        name: currentActiveAdmin?.name ?? 'Accounts Lead',
        role: currentActiveAdmin?.role ?? 'ACCOUNTS',
      },
      fromDriver: null,
      toDriver: null,
      summary: `Trip amount updated from ₹${previousAmount} to ₹${body.tripAmount}`,
      reason: body.reason,
      metadata: {
        amountEdited: true,
        previousAmount,
        newAmount: body.tripAmount,
        changes: {
          tripAmount: { from: previousAmount, to: body.tripAmount },
        },
      },
      isSynthesized: false,
      createdAt: new Date().toISOString(),
    })

    return HttpResponse.json({
      status: 'success',
      data: {
        id: updatedTrip.id,
        code: updatedTrip.tripCode,
        previousAmount,
        tripAmount: body.tripAmount,
        companyShareAmount: nextCompanyShare,
        walletCreditAmount: updatedTrip.driverShareAmount,
        reason: body.reason,
        editedByAdminId: currentActiveAdmin?.id ?? 'adm-1',
        editedAt: new Date().toISOString(),
      },
    })
  }),

  http.get('/api/v1/staff/trips/:id/logs', ({ params }) => {
    const trip = inMemoryTrips.find((t) => t.id === params.id)
    const logs = inMemoryTripActivityLogs.filter((l) => l.tripId === params.id)
    return HttpResponse.json({
      status: 'success',
      data: {
        trip: {
          id: trip?.id ?? String(params.id),
          code: trip?.tripCode ?? 'TRP-1001',
          company: trip?.clientName ?? 'Client',
          status: trip?.status ?? 'ASSIGNED',
          pickupRegionId: trip?.pickupRegionId ?? null,
          createdAt: trip?.createdAt ?? new Date().toISOString(),
        },
        logs,
      },
    })
  }),

  http.get('/api/v1/staff/trip-logs', () => {
    return HttpResponse.json({
      status: 'success',
      data: {
        logs: inMemoryTripActivityLogs,
        pagination: {
          page: 1,
          limit: 25,
          total: inMemoryTripActivityLogs.length,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      },
    })
  }),

  http.post('/api/v1/staff/trips/:id/offline-approval', ({ params }) => {
    const id = params.id as string
    const review = inMemoryBackdatedReviews.find((r) => r.id === id)
    if (review) {
      review.reviewStatus = 'APPROVED'
      review.backdatedApprovedById = currentActiveAdmin?.id || 'adm_other'
    }
    const trip = inMemoryTrips.find((t) => t.id === id)
    if (trip) {
      trip.reviewStatus = 'APPROVED'
    }
    return HttpResponse.json({
      success: true,
      message: 'Offline trip approved and unlocked for financial settlement',
    })
  }),

  http.post('/api/v1/staff/trips/:id/offline-rejection', async ({ params, request }) => {
    const id = params.id as string
    const body = (await request.json().catch(() => ({}))) as { reason?: string }
    const review = inMemoryBackdatedReviews.find((r) => r.id === id)
    if (review) {
      review.reviewStatus = 'REJECTED'
      review.backdatedRejectedById = currentActiveAdmin?.id || 'adm_other'
      review.rejectionReason = body.reason || 'Insufficient documentation'
    }
    const trip = inMemoryTrips.find((t) => t.id === id)
    if (trip) {
      trip.reviewStatus = 'REJECTED'
    }
    return HttpResponse.json({
      success: true,
      message: 'Offline trip rejected',
    })
  }),

  // --- DRIVER FLEET ROSTER ---
  http.get(DRIVER_ENDPOINTS.ROSTER, ({ request }) => {
    const url = new URL(request.url)
    const search = url.searchParams.get('search')?.toLowerCase().trim() || ''
    const status = url.searchParams.get('status')?.toUpperCase().trim() || ''
    const vehicleType = url.searchParams.get('vehicleType')?.toUpperCase().trim() || ''
    const availableDate = url.searchParams.get('availableDate') || url.searchParams.get('date')
    const page = parseInt(url.searchParams.get('page') || '1', 10)
    const limit = parseInt(url.searchParams.get('limit') || '10', 10)

    let filtered = [...inMemoryRosterDrivers]
    if (availableDate) {
      filtered = filtered.filter((d) => {
        if (d.status !== 'ACTIVE') return false
        const isUnavailable = (d.unavailableDates || []).includes(availableDate)
        const isAssigned = (d.tripAssignedDates || []).includes(availableDate)
        return !isUnavailable && !isAssigned
      })
    } else if (status && status !== 'ALL') {
      filtered = filtered.filter((d) => d.status === status)
    }
    if (vehicleType && vehicleType !== 'ALL') {
      filtered = filtered.filter((d) => isVehicleTypeMatching(d.vehicleType, vehicleType))
    }
    if (search) {
      filtered = filtered.filter(
        (d) =>
          d.driverCode.toLowerCase().includes(search) ||
          d.fullName.toLowerCase().includes(search) ||
          d.phone.includes(search) ||
          (d.vehicleNumber && d.vehicleNumber.toLowerCase().includes(search)) ||
          (d.district && d.district.toLowerCase().includes(search))
      )
    }

    const total = filtered.length
    const totalPages = Math.max(1, Math.ceil(total / limit))
    const items = filtered.slice((page - 1) * limit, page * limit)

    return HttpResponse.json({
      status: 'success',
      data: {
        items,
        pagination: { page, limit, total, totalPages },
        summary: {
          totalDrivers: inMemoryRosterDrivers.length,
          activeCount: inMemoryRosterDrivers.filter((d) => d.status === 'ACTIVE').length,
          suspendedCount: inMemoryRosterDrivers.filter((d) => d.status === 'SUSPENDED').length,
          inReviewCount: inMemoryOnboardingDrivers.filter((d) => d.status === 'PENDING_REVIEW').length,
        },
      },
    })
  }),

  // --- DRIVER ONBOARDING QUEUE ---
  http.get(DRIVER_ENDPOINTS.ONBOARDING, ({ request }) => {
    const url = new URL(request.url)
    const search = url.searchParams.get('search')?.toLowerCase().trim() || ''
    const status = url.searchParams.get('status')?.toUpperCase().trim() || ''
    const zone = url.searchParams.get('zone')?.toLowerCase().trim() || url.searchParams.get('district')?.toLowerCase().trim() || ''
    const page = parseInt(url.searchParams.get('page') || '1', 10)
    const limit = parseInt(url.searchParams.get('limit') || '10', 10)

    let filtered = [...inMemoryOnboardingDrivers]
    if (status && status !== 'ALL') {
      if (status === 'CORRECTIONS') {
        filtered = filtered.filter(
          (d) => d.status === 'PENDING_ONBOARDING' || d.documents?.some((doc) => doc.status === 'REJECTED')
        )
      } else if (status === 'APPROVED') {
        filtered = filtered.filter(
          (d) =>
            Boolean(d.documents && d.documents.filter((doc) => doc.status === 'APPROVED').length >= 4)
        )
      } else {
        filtered = filtered.filter((d) => d.status === status)
      }
    }
    if (zone && zone !== 'all') {
      filtered = filtered.filter((d) => {
        const dist = (d.district || '').toLowerCase()
        const loc = (d.locality || '').toLowerCase()
        if (zone === 'kochi' || zone === 'ernakulam') {
          return dist.includes('ernakulam') || dist.includes('kochi') || loc.includes('kochi') || loc.includes('kakkanad')
        }
        if (zone === 'trivandrum' || zone === 'thiruvananthapuram') {
          return dist.includes('trivandrum') || dist.includes('thiruvananthapuram')
        }
        if (zone === 'hyderabad') {
          return dist.includes('hyderabad') || loc.includes('hyderabad')
        }
        return dist.includes(zone) || loc.includes(zone)
      })
    }
    if (search) {
      filtered = filtered.filter(
        (d) =>
          d.driverCode.toLowerCase().includes(search) ||
          d.fullName.toLowerCase().includes(search) ||
          d.phone.includes(search) ||
          (d.email && d.email.toLowerCase().includes(search)) ||
          (d.vehicleNumber && d.vehicleNumber.toLowerCase().includes(search)) ||
          (d.district && d.district.toLowerCase().includes(search))
      )
    }

    const total = filtered.length
    const totalPages = Math.max(1, Math.ceil(total / limit))
    const items = filtered.slice((page - 1) * limit, page * limit)

    const pendingReview = inMemoryOnboardingDrivers.filter((d) => d.status === 'PENDING_REVIEW').length
    const correctionsNeeded = inMemoryOnboardingDrivers.filter((d) =>
      d.documents?.some((doc) => doc.status === 'REJECTED')
    ).length
    const pendingOnboarding = inMemoryOnboardingDrivers.filter((d) => d.status === 'PENDING_ONBOARDING').length
    const activatedCount = inMemoryOnboardingDrivers.filter((d) => d.status === 'ACTIVE').length

    return HttpResponse.json({
      status: 'success',
      data: {
        items,
        pagination: { page, limit, total, totalPages },
        summary: {
          pendingReview,
          correctionsNeeded,
          pendingOnboarding,
          activatedCount,
          totalVerificationPending: pendingReview,
          newOnboardings: pendingOnboarding,
          reuploadPending: correctionsNeeded,
          pending_verification: pendingReview,
          on_boardings: pendingOnboarding,
          're-uploads': correctionsNeeded,
        },
      },
    })
  }),

  // --- DRIVER BY ID ---
  http.get('/api/v1/staff/drivers/:id', ({ params }) => {
    const { id } = params
    const driver =
      inMemoryRosterDrivers.find((d) => d.id === id) ||
      inMemoryOnboardingDrivers.find((d) => d.id === id)
    if (!driver) {
      return HttpResponse.json({ status: 'error', message: 'Driver not found' }, { status: 404 })
    }
    return HttpResponse.json({ status: 'success', data: driver })
  }),

  // --- UPDATE DRIVER PROFILE / CONTRACT ---
  http.patch('/api/v1/staff/drivers/:id/profile', async ({ params, request }) => {
    const { id } = params
    const body = (await request.json()) as {
      driverType?: Driver['driverType']
      monthlySalary?: number | null
      salaryPayoutPercent?: number
      assignedRegions?: string[]
      regionId?: string | null
    }
    const driver =
      inMemoryRosterDrivers.find((d) => d.id === id) ||
      inMemoryOnboardingDrivers.find((d) => d.id === id)
    if (driver) {
      if (body.driverType) driver.driverType = body.driverType
      if (body.monthlySalary !== undefined) driver.monthlySalary = body.monthlySalary
      if (body.salaryPayoutPercent !== undefined) driver.salaryPercentageOverride = body.salaryPayoutPercent
      if (body.assignedRegions) driver.assignedRegions = body.assignedRegions
      if (body.regionId) driver.regionId = body.regionId
      return HttpResponse.json({ status: 'success', data: driver })
    }
    return HttpResponse.json({
      status: 'success',
      data: {
        id,
        driverType: body.driverType || 'COMMISSION',
        monthlySalary: body.monthlySalary,
        salaryPayoutPercent: body.salaryPayoutPercent,
        assignedRegions: body.assignedRegions || [],
        regionId: body.regionId || null,
        updatedAt: new Date().toISOString(),
      },
    })
  }),

  http.patch('/api/v1/staff/drivers/:id', async ({ params, request }) => {
    const { id } = params
    const body = (await request.json()) as {
      driverType?: Driver['driverType']
      monthlySalary?: number | null
      salaryPayoutPercent?: number
      assignedRegions?: string[]
      regionId?: string | null
    }
    const driver =
      inMemoryRosterDrivers.find((d) => d.id === id) ||
      inMemoryOnboardingDrivers.find((d) => d.id === id)
    if (driver) {
      if (body.driverType) driver.driverType = body.driverType
      if (body.monthlySalary !== undefined) driver.monthlySalary = body.monthlySalary
      if (body.salaryPayoutPercent !== undefined) driver.salaryPercentageOverride = body.salaryPayoutPercent
      if (body.assignedRegions) driver.assignedRegions = body.assignedRegions
      if (body.regionId) driver.regionId = body.regionId
      return HttpResponse.json({ status: 'success', data: driver })
    }
    return HttpResponse.json({
      status: 'success',
      data: {
        id,
        driverType: body.driverType || 'COMMISSION',
        monthlySalary: body.monthlySalary,
        salaryPayoutPercent: body.salaryPayoutPercent,
        assignedRegions: body.assignedRegions || [],
        regionId: body.regionId || null,
        updatedAt: new Date().toISOString(),
      },
    })
  }),

  // --- FIRST-WEEK AVAILABILITY (FR-401) ---
  http.put('/api/v1/staff/leave-requests/first-week', async () => {
    return HttpResponse.json({
      status: 'success',
      data: [],
    })
  }),

  // --- DRIVER AVAILABILITY ---
  http.get('/api/v1/staff/drivers/:id/availability', ({ params }) => {
    const { id } = params
    const driver =
      inMemoryRosterDrivers.find((d) => d.id === id) ||
      inMemoryOnboardingDrivers.find((d) => d.id === id)
    if (!driver) {
      return HttpResponse.json({ status: 'error', message: 'Driver not found' }, { status: 404 })
    }
    return HttpResponse.json({
      status: 'success',
      data: {
        driverId: driver.id,
        driverCode: driver.driverCode,
        unavailableDates: driver.unavailableDates || [],
        tripAssignedDates: driver.tripAssignedDates || [],
      },
    })
  }),

  // --- ONBOARDING DOCUMENTS (DESK) ---
  http.get('/api/v1/staff/driver-onboarding/:driverId/documents', ({ params }) => {
    const { driverId } = params
    const driver =
      inMemoryOnboardingDrivers.find((d) => d.id === driverId) ||
      inMemoryRosterDrivers.find((d) => d.id === driverId)
    if (!driver) {
      return HttpResponse.json({ status: 'error', message: 'Driver not found' }, { status: 404 })
    }
    const documents = (driver.documents || []).map((doc) => ({
      ...doc,
      viewUrl: doc.objectKey ? `https://mock-s3.amazonaws.com/${doc.objectKey}` : (doc.viewUrl || null),
    }))
    const approvedCount = documents.filter((d) => d.status === 'APPROVED').length
    const hasBank =
      Boolean(driver.bankAccountNumber) ||
      Boolean(driver.bankAccountName) ||
      Boolean(driver.bankIfscCode)
    const bankAccount = hasBank
      ? {
          accountHolderName: driver.bankAccountName ?? null,
          accountNumber: driver.bankAccountNumber ?? null,
          ifscCode: driver.bankIfscCode ?? null,
          bankName: null,
          // Use payout verificationStatus — not passbook file status / isBankVerified alone.
          verificationStatus: driver.isBankVerified ? 'APPROVED' : 'PENDING_REVIEW',
          rejectedFields: [],
          rejectionReason: null,
          fieldRejectionReasons: null,
          reviewedAt: null,
        }
      : null

    const bankDocument = hasBank
      ? {
          id: 'mock-passbook-doc-id',
          documentType: 'PASSBOOK' as const,
          side: 'SINGLE' as const,
          status: driver.isBankVerified ? ('APPROVED' as const) : ('PENDING_REVIEW' as const),
          originalFileName: 'passbook.jpg',
          contentType: 'image/jpeg',
          sizeBytes: 204800,
          submittedAt: driver.createdAt,
          reviewedAt: null,
          rejectionReason: null,
          viewUrl: 'https://images.unsplash.com/photo-1557804506-669a67965ba0?auto=format&fit=crop&w=800&q=80',
        }
      : null

    return HttpResponse.json({
      status: 'success',
      data: {
        driver,
        bankAccount,
        bankDocument,
        documents,
        slots: [
          { documentType: 'PCC', side: 'SINGLE', status: 'APPROVED', isApproved: true, document: documents.find(d => d.documentType === 'PCC') || null },
          { documentType: 'PAN', side: 'SINGLE', status: 'APPROVED', isApproved: true, document: documents.find(d => d.documentType === 'PAN') || null },
          { documentType: 'AADHAAR', side: 'FRONT', status: 'APPROVED', isApproved: true, document: documents.find(d => d.documentType === 'AADHAAR' && d.side === 'FRONT') || null },
          { documentType: 'AADHAAR', side: 'BACK', status: 'APPROVED', isApproved: true, document: documents.find(d => d.documentType === 'AADHAAR' && d.side === 'BACK') || null },
          { documentType: 'DRIVING_LICENCE', side: 'FRONT', status: 'APPROVED', isApproved: true, document: documents.find(d => d.documentType === 'DRIVING_LICENCE' && d.side === 'FRONT') || null },
          { documentType: 'DRIVING_LICENCE', side: 'BACK', status: 'APPROVED', isApproved: true, document: documents.find(d => d.documentType === 'DRIVING_LICENCE' && d.side === 'BACK') || null },
        ],
        compliance: {
          approvedCount: approvedCount + (hasBank && driver.isBankVerified ? 1 : 0),
          totalRequired: 7,
          pendingCount: 0,
          rejectedCount: 0,
          missingCount: Math.max(
            0,
            7 - approvedCount - (hasBank && driver.isBankVerified ? 1 : 0)
          ),
          isFullyCompliant: approvedCount === 6 && Boolean(hasBank && driver.isBankVerified),
          isCompliant: approvedCount === 6,
        },
      },
    })
  }),

  // --- DRIVER BANK DETAILS (payout verificationStatus) ---
  http.get('/api/v1/staff/drivers/:id/bank', ({ params }) => {
    const { id } = params
    const driver =
      inMemoryRosterDrivers.find((d) => d.id === id) ||
      inMemoryOnboardingDrivers.find((d) => d.id === id)
    if (!driver) {
      return HttpResponse.json({ status: 'error', message: 'Driver not found' }, { status: 404 })
    }
    if (!driver.bankAccountNumber || !driver.bankIfscCode) {
      return HttpResponse.json({ status: 'error', message: 'Bank details not found' }, { status: 404 })
    }
    return HttpResponse.json({
      status: 'success',
      data: {
        driverId: driver.id,
        driverCode: driver.driverCode,
        fullName: driver.fullName,
        accountHolderName: driver.bankAccountName || driver.fullName,
        accountNumber: driver.bankAccountNumber,
        ifscCode: driver.bankIfscCode,
        passbookImageUrl: null,
        passbookDocumentStatus: driver.isBankVerified ? 'APPROVED' : 'UPLOADED',
        verificationStatus: driver.isBankVerified ? 'APPROVED' : 'PENDING_REVIEW',
        rejectedFields: [],
        rejectionReason: null,
        fieldRejectionReasons: null,
        reviewedAt: null,
        updatedAt: driver.updatedAt,
      },
    })
  }),

  http.patch('/api/v1/staff/drivers/:id/bank', async ({ params, request }) => {
    const { id } = params
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const body = (await request.json()) as any as {
      status?: 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED'
      rejectionReason?: string | null
      rejectedFields?: string[]
      fieldRejectionReasons?: Record<string, string> | null
    }
    const rosterIndex = inMemoryRosterDrivers.findIndex((d) => d.id === id)
    const onboardingIndex = inMemoryOnboardingDrivers.findIndex((d) => d.id === id)
    const driver =
      (rosterIndex >= 0 ? inMemoryRosterDrivers[rosterIndex] : null) ||
      (onboardingIndex >= 0 ? inMemoryOnboardingDrivers[onboardingIndex] : null)
    if (!driver) {
      return HttpResponse.json({ status: 'error', message: 'Driver not found' }, { status: 404 })
    }
    if (!driver.bankAccountNumber || !driver.bankIfscCode) {
      return HttpResponse.json({ status: 'error', message: 'Bank details not found' }, { status: 404 })
    }
    const status = body.status || 'PENDING_REVIEW'
    const updated: Driver = {
      ...driver,
      isBankVerified: status === 'APPROVED',
      updatedAt: new Date().toISOString(),
    }
    if (rosterIndex >= 0) inMemoryRosterDrivers[rosterIndex] = updated
    if (onboardingIndex >= 0) inMemoryOnboardingDrivers[onboardingIndex] = updated
    return HttpResponse.json({
      status: 'success',
      data: {
        driverId: updated.id,
        driverCode: updated.driverCode,
        fullName: updated.fullName,
        accountHolderName: updated.bankAccountName || updated.fullName,
        accountNumber: updated.bankAccountNumber,
        ifscCode: updated.bankIfscCode,
        passbookImageUrl: null,
        passbookDocumentStatus:
          status === 'APPROVED' || status === 'REJECTED' ? status : 'UPLOADED',
        verificationStatus: status,
        rejectedFields: status === 'REJECTED' ? body.rejectedFields || [] : [],
        rejectionReason: status === 'REJECTED' ? body.rejectionReason || null : null,
        fieldRejectionReasons: status === 'REJECTED' ? body.fieldRejectionReasons || null : null,
        reviewedAt: new Date().toISOString(),
        updatedAt: updated.updatedAt,
      },
    })
  }),

  // --- SUBMIT BATCH REVIEW ---
  http.post('/api/v1/staff/driver-onboarding/:driverId/submit', async ({ params, request }) => {
    const { driverId } = params
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const body = (await request.json()) as any
    const driverIndex = inMemoryOnboardingDrivers.findIndex((d) => d.id === driverId)
    if (driverIndex === -1) {
      return HttpResponse.json({ status: 'error', message: 'Driver not found' }, { status: 404 })
    }
    const driver = inMemoryOnboardingDrivers[driverIndex]
    const updatedDocs = (driver.documents || []).map((doc) => {
      const reviewDecisions = (body.reviews || body.decisions || []) as Array<{ documentType: string; side: string; status: string; rejectionReason?: string | null }>
      const match = reviewDecisions.find((d) => d.documentType === doc.documentType && d.side === doc.side)
      if (match) {
        return {
          ...doc,
          status: match.status as DriverDocumentStatus,
          rejectionReason: match.status === 'REJECTED' ? match.rejectionReason || 'Rejected' : null,
          reviewedAt: new Date().toISOString(),
        }
      }
      return doc
    })
    const bankDecision = body.bankDocument as
      | { status?: 'APPROVED' | 'REJECTED'; rejectionReason?: string | null }
      | undefined
    const bankVerified =
      bankDecision?.status === 'APPROVED'
        ? true
        : bankDecision?.status === 'REJECTED'
          ? false
          : driver.isBankVerified
    const kycApproved = updatedDocs.filter((d) => d.status === 'APPROVED').length
    const rejectedCount = updatedDocs.filter((d) => d.status === 'REJECTED').length
    const pendingCount = updatedDocs.filter((d) => d.status === 'PENDING_REVIEW' || d.status === 'UPLOADED').length
    const allApproved = kycApproved === 6
    const updatedDriver: Driver = {
      ...driver,
      documents: updatedDocs,
      isBankVerified: bankVerified,
      status: allApproved && body.autoActivate !== false ? 'ACTIVE' : driver.status,
      updatedAt: new Date().toISOString(),
      kycSummary: {
        totalRequired: 6,
        approvedCount: kycApproved,
        pendingCount,
        rejectedCount,
        isFullyCompliant: allApproved,
      },
    }
    inMemoryOnboardingDrivers[driverIndex] = updatedDriver
    const bankApprovedCount = bankVerified ? 1 : 0
    return HttpResponse.json({
      status: 'success',
      data: {
        driver: updatedDriver,
        activated: allApproved && body.autoActivate !== false,
        autoActivated: allApproved && body.autoActivate !== false,
        reviewsAppliedCount: (body.reviews || []).length,
        approvedSlotsCount: kycApproved,
        rejectedSlotsCount: updatedDocs.filter((d) => d.status === 'REJECTED').length,
        compliance: {
          totalRequired: 7,
          approvedCount: kycApproved + bankApprovedCount,
          pendingCount: 0,
          rejectedCount: 0,
          missingCount: Math.max(0, 7 - kycApproved - bankApprovedCount),
          isFullyCompliant: kycApproved + bankApprovedCount === 7,
        },
        bankAccount: driver.bankAccountNumber
          ? {
              accountHolderName: updatedDriver.bankAccountName ?? null,
              accountNumber: updatedDriver.bankAccountNumber ?? null,
              ifscCode: updatedDriver.bankIfscCode ?? null,
              bankName: null,
              verificationStatus: bankVerified ? 'APPROVED' : 'PENDING_REVIEW',
              rejectedFields: [],
              rejectionReason: bankDecision?.status === 'REJECTED' ? bankDecision.rejectionReason || null : null,
              fieldRejectionReasons: null,
              reviewedAt: bankDecision ? new Date().toISOString() : null,
            }
          : null,
        bankDocument: bankDecision
          ? {
              id: 'mock-passbook',
              documentType: 'PASSBOOK',
              side: 'SINGLE',
              status: bankDecision.status,
              rejectionReason: bankDecision.rejectionReason || null,
              reviewedAt: new Date().toISOString(),
            }
          : null,
        message: 'Batch review completed.',
      },
    })
  }),

  // --- APPROVE DOCUMENT ---
  http.post('/api/v1/staff/driver-onboarding/:driverId/documents/approve', async ({ params, request }) => {
    const { driverId } = params
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const body = (await request.json()) as any as { documentId?: string; documentType?: string; side?: string }
    const driverIndex = inMemoryOnboardingDrivers.findIndex((d) => d.id === driverId)
    if (driverIndex === -1) {
      return HttpResponse.json({ status: 'error', message: 'Driver not found' }, { status: 404 })
    }
    const driver = inMemoryOnboardingDrivers[driverIndex]
    const updatedDocs = (driver.documents || []).map((doc) =>
      (body.documentId && doc.id === body.documentId) ||
        (body.documentType && doc.documentType === body.documentType && (!body.side || doc.side === body.side))
        ? { ...doc, status: 'APPROVED' as const, reviewedAt: new Date().toISOString(), rejectionReason: null }
        : doc
    )
    const updatedDriver: Driver = { ...driver, documents: updatedDocs, updatedAt: new Date().toISOString() }
    inMemoryOnboardingDrivers[driverIndex] = updatedDriver
    return HttpResponse.json({ status: 'success', data: updatedDriver })
  }),

  // --- REJECT DOCUMENT ---
  http.post('/api/v1/staff/driver-onboarding/:driverId/documents/reject', async ({ params, request }) => {
    const { driverId } = params
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const body = (await request.json()) as any as { documentId?: string; documentType?: string; side?: string; rejectionReason?: string }
    const driverIndex = inMemoryOnboardingDrivers.findIndex((d) => d.id === driverId)
    if (driverIndex === -1) {
      return HttpResponse.json({ status: 'error', message: 'Driver not found' }, { status: 404 })
    }
    const driver = inMemoryOnboardingDrivers[driverIndex]
    const updatedDocs = (driver.documents || []).map((doc) =>
      (body.documentId && doc.id === body.documentId) ||
        (body.documentType && doc.documentType === body.documentType && (!body.side || doc.side === body.side))
        ? {
          ...doc,
          status: 'REJECTED' as const,
          reviewedAt: new Date().toISOString(),
          rejectionReason: body.rejectionReason || 'Document rejected',
        }
        : doc
    )
    const updatedDriver: Driver = { ...driver, documents: updatedDocs, updatedAt: new Date().toISOString() }
    inMemoryOnboardingDrivers[driverIndex] = updatedDriver
    return HttpResponse.json({ status: 'success', data: updatedDriver })
  }),

  // --- ACTIVATE DRIVER ---
  http.post('/api/v1/staff/driver-onboarding/:driverId/activate', ({ params }) => {
    const { driverId } = params
    const driverIndex = inMemoryOnboardingDrivers.findIndex((d) => d.id === driverId)
    if (driverIndex === -1) {
      return HttpResponse.json({ status: 'error', message: 'Driver not found' }, { status: 404 })
    }
    const driver = inMemoryOnboardingDrivers[driverIndex]
    const activatedDriver: Driver = {
      ...driver,
      status: 'ACTIVE',
      updatedAt: new Date().toISOString(),
    }
    inMemoryOnboardingDrivers[driverIndex] = activatedDriver
    return HttpResponse.json({ status: 'success', data: activatedDriver })
  }),

  // --- SUSPEND DRIVER ---
  http.post('/api/v1/staff/drivers/:id/suspend', async ({ params, request }) => {
    const { id } = params
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const body = (await request.json()) as any as { reason?: string }
    const driverIndex = inMemoryRosterDrivers.findIndex((d) => d.id === id)
    if (driverIndex === -1) {
      return HttpResponse.json({ status: 'error', message: 'Driver not found' }, { status: 404 })
    }
    const suspendedDriver: Driver = {
      ...inMemoryRosterDrivers[driverIndex],
      status: 'SUSPENDED',
      suspensionReason: body.reason || 'Admin suspended',
      suspendedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    inMemoryRosterDrivers[driverIndex] = suspendedDriver
    return HttpResponse.json({ status: 'success', data: suspendedDriver })
  }),

  // --- REACTIVATE DRIVER ---
  http.post('/api/v1/staff/drivers/:id/reactivate', ({ params }) => {
    const { id } = params
    const driverIndex = inMemoryRosterDrivers.findIndex((d) => d.id === id)
    if (driverIndex === -1) {
      return HttpResponse.json({ status: 'error', message: 'Driver not found' }, { status: 404 })
    }
    const reactivatedDriver: Driver = {
      ...inMemoryRosterDrivers[driverIndex],
      status: 'ACTIVE',
      suspensionReason: null,
      suspendedAt: null,
      updatedAt: new Date().toISOString(),
    }
    inMemoryRosterDrivers[driverIndex] = reactivatedDriver
    return HttpResponse.json({ status: 'success', data: reactivatedDriver })
  }),
  // --- AUTH ENDPOINTS ---
  http.post(AUTH_ENDPOINTS.LOGIN, async ({ request }) => {
    const body = (await request.clone().json()) as { email?: string; password?: string }
    const email = body?.email?.toLowerCase().trim() || ''
    const password = body?.password || ''

    if (password !== 'Admin@123') {
      return HttpResponse.json(
        {
          status: 'error',
          code: 'INVALID_CREDENTIALS',
          message: 'Incorrect email or password.',
        },
        { status: 401 }
      )
    }

    if (email === 'inactive@hired.com') {
      return HttpResponse.json(
        {
          status: 'error',
          code: 'ACCOUNT_INACTIVE',
          message: 'This account has been deactivated. Contact your administrator.',
        },
        { status: 403 }
      )
    }

    if (email === 'locked@hired.com') {
      return HttpResponse.json(
        {
          status: 'error',
          code: 'RATE_LIMITED',
          message: 'Too many failed attempts. Please try again in 15 minutes.',
        },
        {
          status: 429,
          headers: {
            'Retry-After': '900',
          },
        }
      )
    }

    if (email === 'admin@hired.com') {
      const admin = inMemoryAdmins.find((a) => a.email === 'admin@hired.com') || INITIAL_ADMINS[1]
      currentActiveAdmin = admin
      return HttpResponse.json({
        status: 'success',
        data: {
          accessToken: 'mock_access_token_admin',
          expiresIn: 900,
          user: admin,
        },
      })
    }

    if (email === 'superadmin@hired.com' || email === 'super@hired.com') {
      const admin = inMemoryAdmins.find((a) => a.email === 'superadmin@hired.com') || INITIAL_ADMINS[0]
      currentActiveAdmin = admin
      return HttpResponse.json({
        status: 'success',
        data: {
          accessToken: 'mock_access_token_super',
          expiresIn: 900,
          user: admin,
        },
      })
    }

    return HttpResponse.json(
      {
        status: 'error',
        code: 'INVALID_CREDENTIALS',
        message: 'Incorrect email or password.',
      },
      { status: 401 }
    )
  }),

  http.post(AUTH_ENDPOINTS.REFRESH, async () => {
    if (!currentActiveAdmin) {
      return HttpResponse.json(
        {
          status: 'error',
          code: 'UNAUTHORIZED',
          message: 'Session expired or refresh token invalid.',
        },
        { status: 401 }
      )
    }

    return HttpResponse.json({
      status: 'success',
      data: {
        accessToken: `mock_refreshed_token_${currentActiveAdmin.id}`,
        expiresIn: 900,
        user: currentActiveAdmin,
      },
    })
  }),

  http.get(AUTH_ENDPOINTS.ME, async ({ request }) => {
    const authHeader = request.headers.get('Authorization')
    if (!currentActiveAdmin && !authHeader) {
      return HttpResponse.json(
        {
          status: 'error',
          code: 'UNAUTHORIZED',
          message: 'Unauthorized.',
        },
        { status: 401 }
      )
    }

    const admin = currentActiveAdmin || inMemoryAdmins[0] || INITIAL_ADMINS[0]
    return HttpResponse.json({
      status: 'success',
      data: {
        user: admin,
      },
    })
  }),

  http.post(AUTH_ENDPOINTS.LOGOUT, async () => {
    currentActiveAdmin = null
    return HttpResponse.json({
      status: 'success',
      message: 'Logged out successfully.',
    })
  }),

  // --- PASSWORD MANAGEMENT ---
  http.post(AUTH_ENDPOINTS.SET_PASSWORD, async ({ request }) => {
    const body = (await request.clone().json()) as { token?: string; newPassword?: string }
    const { token, newPassword } = body || {}

    if (!token || token === 'invalid-token') {
      return HttpResponse.json(
        {
          status: 'error',
          code: 'TOKEN_INVALID',
          message: 'This link is invalid. Ask your super admin to send a new one.',
        },
        { status: 400 }
      )
    }

    if (token === 'expired-token') {
      return HttpResponse.json(
        {
          status: 'error',
          code: 'TOKEN_EXPIRED',
          message: 'This link has expired. Ask your super admin to send a new one.',
        },
        { status: 400 }
      )
    }

    if (!newPassword || !isPasswordStrong(newPassword)) {
      return HttpResponse.json(
        {
          status: 'error',
          code: 'WEAK_PASSWORD',
          message: 'Password must be at least 8 characters and include at least 1 number and 1 symbol.',
        },
        { status: 400 }
      )
    }

    return HttpResponse.json({
      status: 'success',
      message: 'Password set successfully.',
    })
  }),

  http.post(AUTH_ENDPOINTS.CHANGE_PASSWORD, async ({ request }) => {
    const body = (await request.clone().json()) as { currentPassword?: string; newPassword?: string }
    const { currentPassword, newPassword } = body || {}

    if (currentPassword !== 'Admin@123') {
      return HttpResponse.json(
        {
          status: 'error',
          code: 'INVALID_CURRENT_PASSWORD',
          message: 'Current password is incorrect.',
        },
        { status: 400 }
      )
    }

    if (!newPassword || !isPasswordStrong(newPassword)) {
      return HttpResponse.json(
        {
          status: 'error',
          code: 'WEAK_PASSWORD',
          message: 'Password must be at least 8 characters and include at least 1 number and 1 symbol.',
        },
        { status: 400 }
      )
    }

    return HttpResponse.json({
      status: 'success',
      message: 'Password changed successfully.',
    })
  }),

  http.post(AUTH_ENDPOINTS.FORGOT_PASSWORD, async ({ request }) => {
    const body = (await request.clone().json().catch(() => ({}))) as {
      email?: string
      companyWebsite?: string
      _hp_company_url?: string
    }
    const email = (body.email || '').trim().toLowerCase()
    const honeypot = body.companyWebsite || body._hp_company_url

    if (honeypot) {
      return HttpResponse.json({
        status: 'success',
        message: 'If an account is associated with this email, password reset instructions have been sent.',
      })
    }

    if (!email || !email.includes('@')) {
      return HttpResponse.json(
        {
          status: 'error',
          code: 'INVALID_EMAIL',
          message: 'Please provide a valid corporate email address',
        },
        { status: 400 }
      )
    }

    return HttpResponse.json({
      status: 'success',
      message: 'If an account is associated with this email, password reset instructions have been sent.',
    })
  }),

  // --- SUPER-ADMIN ADMIN MANAGEMENT ---
  http.get(ADMIN_ENDPOINTS.ADMINS, async ({ request }) => {
    const url = new URL(request.url)
    const search = url.searchParams.get('search')?.toLowerCase().trim() || ''
    const status = url.searchParams.get('status')
    const page = parseInt(url.searchParams.get('page') || '1', 10)
    const limit = parseInt(url.searchParams.get('limit') || '10', 10)

    let filtered = [...inMemoryAdmins]

    if (status === 'ACTIVE') {
      filtered = filtered.filter((a) => a.isActive && a.status !== 'INVITED')
    } else if (status === 'INVITED') {
      filtered = filtered.filter((a) => a.isActive && a.status === 'INVITED')
    } else if (status === 'INACTIVE') {
      filtered = filtered.filter((a) => !a.isActive)
    }

    if (search) {
      filtered = filtered.filter(
        (a) => a.fullName.toLowerCase().includes(search) || a.email.toLowerCase().includes(search)
      )
    }

    const startIndex = (page - 1) * limit
    const paged = filtered.slice(startIndex, startIndex + limit)

    return HttpResponse.json({
      status: 'success',
      data: {
        items: paged,
        page,
        limit,
        total: filtered.length,
      },
    })
  }),

  http.post(ADMIN_ENDPOINTS.ADMINS, async ({ request }) => {
    const body = (await request.clone().json()) as { fullName?: string; email?: string; phone?: string; role?: string }
    const fullName = body?.fullName?.trim() || ''
    const email = body?.email?.toLowerCase().trim() || ''
    const phone = body?.phone ? body.phone.trim() : null
    const role = body?.role || 'ADMIN'

    const exists = inMemoryAdmins.some((a) => a.email.toLowerCase() === email)
    if (exists) {
      return HttpResponse.json(
        {
          status: 'error',
          code: 'EMAIL_ALREADY_EXISTS',
          message: 'An admin with this email already exists.',
        },
        { status: 409 }
      )
    }

    const newAdmin: MockAdminRecord = {
      id: `adm_${Date.now()}`,
      email,
      name: fullName || email.split('@')[0],
      fullName: fullName || email.split('@')[0],
      phone: phone || undefined,
      role,
      isSuperAdmin: false,
      isActive: true,
      status: 'INVITED',
      createdAt: new Date().toISOString(),
    }

    inMemoryAdmins.unshift(newAdmin)

    return HttpResponse.json(
      {
        status: 'success',
        data: {
          admin: newAdmin,
          emailDispatched: true,
        },
      },
      { status: 201 }
    )
  }),

  http.put(`${ADMIN_ENDPOINTS.ADMINS}/:id`, async ({ params, request }) => {
    const { id } = params as { id: string }
    const body = (await request.clone().json()) as { fullName?: string; phone?: string }
    const adminIndex = inMemoryAdmins.findIndex((a) => a.id === id)

    if (adminIndex === -1) {
      return HttpResponse.json(
        {
          status: 'error',
          code: 'NOT_FOUND',
          message: 'Admin not found.',
        },
        { status: 404 }
      )
    }

    const updated = {
      ...inMemoryAdmins[adminIndex],
      fullName: body.fullName?.trim() || inMemoryAdmins[adminIndex].fullName,
      name: body.fullName?.trim() || inMemoryAdmins[adminIndex].name,
      phone: body.phone !== undefined ? body.phone.trim() : inMemoryAdmins[adminIndex].phone,
    }

    inMemoryAdmins[adminIndex] = updated

    return HttpResponse.json({
      status: 'success',
      data: updated,
    })
  }),

  http.patch(`${ADMIN_ENDPOINTS.ADMINS}/:id/status`, async ({ params, request }) => {
    const { id } = params as { id: string }
    const body = (await request.clone().json()) as { isActive?: boolean; deactivationReason?: string }
    const adminIndex = inMemoryAdmins.findIndex((a) => a.id === id)

    if (adminIndex === -1) {
      return HttpResponse.json(
        {
          status: 'error',
          code: 'NOT_FOUND',
          message: 'Admin not found.',
        },
        { status: 404 }
      )
    }

    const target = inMemoryAdmins[adminIndex]

    if (body.isActive === false) {
      // Check last active super admin
      if (target.isSuperAdmin) {
        const activeSuperAdmins = inMemoryAdmins.filter((a) => a.isSuperAdmin && a.isActive)
        if (activeSuperAdmins.length <= 1) {
          return HttpResponse.json(
            {
              status: 'error',
              code: 'CANNOT_DEACTIVATE_LAST_SUPER_ADMIN',
              message: 'Cannot deactivate the last active Super Admin.',
            },
            { status: 400 }
          )
        }
      }

      if (!body.deactivationReason || !body.deactivationReason.trim()) {
        return HttpResponse.json(
          {
            status: 'error',
            code: 'VALIDATION_ERROR',
            message: 'Deactivation reason is required.',
          },
          { status: 422 }
        )
      }
    }

    const updated = {
      ...target,
      isActive: Boolean(body.isActive),
    }

    inMemoryAdmins[adminIndex] = updated

    return HttpResponse.json({
      status: 'success',
      data: updated,
    })
  }),

  http.post(`${ADMIN_ENDPOINTS.ADMINS}/:id/password-reset`, async ({ params }) => {
    const { id } = params as { id: string }
    const exists = inMemoryAdmins.some((a) => a.id === id)

    if (!exists) {
      return HttpResponse.json(
        {
          status: 'error',
          code: 'NOT_FOUND',
          message: 'Admin not found.',
        },
        { status: 404 }
      )
    }

    return HttpResponse.json({
      status: 'success',
      message: 'Reset link sent.',
    })
  }),

  // --- B2B CORPORATE PARTNER ENDPOINTS ---
  http.get(COMPANY_ENDPOINTS.COMPANIES, ({ request }) => {
    const url = new URL(request.url)
    const search = url.searchParams.get('search')?.toLowerCase().trim()
    const status = url.searchParams.get('status')
    const isSuspendedParam = url.searchParams.get('isSuspended')
    const page = parseInt(url.searchParams.get('page') || '1', 10)
    const limit = parseInt(url.searchParams.get('limit') || '10', 10)

    let filtered = [...inMemoryCompanies]

    if (search) {
      filtered = filtered.filter(
        (c) =>
          c.name.toLowerCase().includes(search) ||
          c.gstin.toLowerCase().includes(search) ||
          c.spoc?.email.toLowerCase().includes(search) ||
          c.spoc?.name.toLowerCase().includes(search)
      )
    }

    if (status && status !== 'ALL') {
      filtered = filtered.filter((c) => c.status === status)
    } else if (isSuspendedParam !== null) {
      const wantSuspended = isSuspendedParam === 'true'
      filtered = filtered.filter((c) => Boolean(c.isSuspended ?? (c.status === 'SUSPENDED')) === wantSuspended)
    }

    const start = (page - 1) * limit
    const paged = filtered.slice(start, start + limit)

    const totalActive = inMemoryCompanies.filter((c) => c.status === 'ACTIVE').length
    const totalPending = inMemoryCompanies.filter((c) => c.status === 'PENDING').length
    const totalSuspended = inMemoryCompanies.filter((c) => c.status === 'SUSPENDED').length
    const avgSplit =
      inMemoryCompanies.length > 0
        ? Math.round(
          (inMemoryCompanies.reduce(
            (acc, c) => acc + (c.activeCommissionConfig?.driverSharePct ?? 30),
            0
          ) /
            inMemoryCompanies.length) *
          10
        ) / 10
        : 30

    return HttpResponse.json({
      status: 'success',
      data: {
        items: paged,
        pagination: {
          page,
          limit,
          total: filtered.length,
          totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
        },
        summary: {
          totalCompanies: inMemoryCompanies.length,
          activeCompanies: totalActive,
          pendingCompanies: totalPending,
          suspendedCompanies: totalSuspended,
          avgDriverSplit: avgSplit,
        },
      },
    })
  }),

  http.get(`${COMPANY_ENDPOINTS.COMPANIES}/:id/details`, ({ params }) => {
    const { id } = params as { id: string }
    const company = inMemoryCompanies.find((c) => c.id === id)
    if (!company) {
      return HttpResponse.json(
        {
          success: false,
          statusCode: 404,
          message: 'Company does not exist',
        },
        { status: 404 }
      )
    }

    const driverPercent = Number(company.activeCommissionConfig?.driverSharePct ?? 70)
    const companyPercent = Number(company.activeCommissionConfig?.hiredSharePct ?? 30)

    return HttpResponse.json({
      success: true,
      statusCode: 200,
      message: 'Company details retrieved successfully.',
      data: {
        company: {
          id: company.id,
          companyName: company.name,
          contactPerson: company.spoc?.name || 'Fayas A.',
          contactEmail: company.spoc?.email || 'fayas@apexlogistics.com',
          contactPhone: company.spoc?.phone || '+919876543210',
          address: company.billingAddress || 'Infopark Phase 2, Kochi',
          notes: company.notes || null,
          driverSplitPercent: driverPercent,
          companySplitPercent: companyPercent,
          isActive: company.status === 'ACTIVE',
          createdAt: company.createdAt,
          updatedAt: company.updatedAt || company.createdAt,
          billingAddress: company.billingAddress || 'Infopark Phase 2, Kochi',
          contactName: company.spoc?.name || 'Fayas A.',
          contactNumber: company.spoc?.phone || '+919876543210',
          payoutSplit: {
            driverPercent,
            companyPercent,
          },
          totalOrders: company.totalOrdersCount ?? (company.id === 'cmp_001' ? 142 : 12),
          completedOrders: company.id === 'cmp_001' ? 135 : 8,
          rejectedOrders: company.id === 'cmp_001' ? 1 : 1,
          cancelledOrders: company.id === 'cmp_001' ? 1 : 2,
          totalTripAmount: company.id === 'cmp_001' ? 320000 : 12500,
          averageTripAmount: company.id === 'cmp_001' ? 2253.52 : 1562.5,
          vehicles: [
            {
              name: 'Toyota Innova Crysta',
              number: 'KL-07-AB-1234',
            },
          ],
        },
      },
      meta: {
        timestamp: new Date().toISOString(),
        requestId: 'example-request-id',
      },
    })
  }),

  http.get(`${COMPANY_ENDPOINTS.COMPANIES}/:id`, ({ params }) => {
    const { id } = params as { id: string }
    const company = inMemoryCompanies.find((c) => c.id === id)
    if (!company) {
      return HttpResponse.json(
        {
          status: 'error',
          code: 'COMPANY_NOT_FOUND',
          message: 'Corporate partner account not found.',
        },
        { status: 404 }
      )
    }
    return HttpResponse.json({
      status: 'success',
      data: company,
    })
  }),

  http.post(COMPANY_ENDPOINTS.ADMIN_COMPANIES, async ({ request }) => {
    const body = (await request.clone().json()) as {
      companyName?: string
      name?: string
      contactPerson?: string
      spocName?: string
      contactEmail?: string
      spocEmail?: string
      contactPhone?: string
      spocPhone?: string
      address?: string
      billingAddress?: string
      driverSplitPercent?: number
      driverSharePct?: number
      companySplitPercent?: number
      hiredSharePct?: number
      notes?: string
      gstin?: string
      gstn?: string
    }

    const email = (body.contactEmail || body.spocEmail || '').toLowerCase().trim()
    const driverSplit = Number(body.driverSplitPercent ?? body.driverSharePct ?? 70)
    const companySplit = Number(body.companySplitPercent ?? body.hiredSharePct ?? 30)

    // Duplicate email check
    const emailExists = inMemoryCompanies.some(
      (c) => c.spoc?.email.toLowerCase() === email
    )
    if (emailExists) {
      return HttpResponse.json(
        {
          success: false,
          statusCode: 409,
          error: {
            code: 'DUPLICATE_EMAIL',
            message: 'A corporate account with this email already exists.',
          },
        },
        { status: 409 }
      )
    }

    // Split check
    if (Math.abs(driverSplit + companySplit - 100) > 0.001) {
      return HttpResponse.json(
        {
          success: false,
          statusCode: 400,
          error: {
            code: 'INVALID_SPLIT',
            message: 'Split percentages must sum to exactly 100.00%',
          },
        },
        { status: 400 }
      )
    }

    const companyId = `cmp_${Date.now()}`
    const userId = `usr_${Date.now()}`
    const configId = `cfg_${Date.now()}`

    const companyName = (body.companyName || body.name || '').trim()
    const address = (body.address || body.billingAddress || '').trim()
    const spocName = (body.contactPerson || body.spocName || '').trim()
    const phone = (body.contactPhone || body.spocPhone || '').trim()

    const newCompany: Company = {
      id: companyId,
      name: companyName,
      gstin: body.gstin || '',
      billingAddress: address,
      isActive: false,
      isSuspended: false,
      mustChangePassword: true,
      status: 'PENDING',
      notes: body.notes?.trim() || undefined,
      createdAt: new Date().toISOString(),
      spoc: {
        id: userId,
        name: spocName,
        email,
        phone,
        role: 'COMPANY_USER',
        isActive: true,
      },
      activeCommissionConfig: {
        id: configId,
        companyId,
        driverSharePct: driverSplit,
        hiredSharePct: companySplit,
        effectiveFrom: new Date().toISOString(),
        status: 'ACTIVE',
        rationale: 'Initial contract onboarding',
      },
      commissionHistory: [
        {
          id: configId,
          companyId,
          driverSharePct: driverSplit,
          hiredSharePct: companySplit,
          effectiveFrom: new Date().toISOString(),
          status: 'ACTIVE',
          rationale: 'Initial contract onboarding',
        },
      ],
      totalOrdersCount: 0,
      activeTripsCount: 0,
    }

    inMemoryCompanies.unshift(newCompany)

    return HttpResponse.json(
      {
        status: 'success',
        data: {
          company: newCompany,
          spocUser: newCompany.spoc,
        },
      },
      { status: 201 }
    )
  }),

  http.put(`${COMPANY_ENDPOINTS.COMPANIES}/:id`, async ({ params, request }) => {
    const { id } = params as { id: string }
    const body = (await request.clone().json()) as UpdateCompanyPayload
    const companyIndex = inMemoryCompanies.findIndex((c) => c.id === id)

    if (companyIndex === -1) {
      return HttpResponse.json(
        {
          status: 'error',
          code: 'NOT_FOUND',
          message: 'Company not found.',
        },
        { status: 404 }
      )
    }

    const current = inMemoryCompanies[companyIndex]
    const legalChanged =
      (body.name !== undefined && body.name.trim() !== current.name) ||
      (body.gstin !== undefined && body.gstin.trim().toUpperCase() !== current.gstin)

    if (legalChanged && (!body.auditReason || body.auditReason.trim().length < 10)) {
      return HttpResponse.json(
        {
          success: false,
          statusCode: 400,
          error: {
            code: 'AUDIT_REASON_REQUIRED',
            message: 'Audit reason is required when modifying corporate legal name or GSTIN',
          },
        },
        { status: 400 }
      )
    }

    const updated: Company = {
      ...current,
      name: body.name?.trim() || current.name,
      gstin: body.gstin?.trim().toUpperCase() || current.gstin,
      billingAddress: body.billingAddress?.trim() || current.billingAddress,
      notes: body.notes !== undefined ? body.notes.trim() : current.notes,
      spoc: {
        ...current.spoc,
        name: body.spocName?.trim() || current.spoc.name,
        email: body.spocEmail?.trim().toLowerCase() || current.spoc.email,
        phone: body.spocPhone?.trim() || current.spoc.phone,
      },
      updatedAt: new Date().toISOString(),
    }

    inMemoryCompanies[companyIndex] = updated

    return HttpResponse.json({
      status: 'success',
      data: updated,
    })
  }),

  http.patch(`${COMPANY_ENDPOINTS.COMPANIES}/:id`, async ({ params, request }) => {
    const { id } = params as { id: string }
    type ExtendedUpdateCompanyPayload = UpdateCompanyPayload & {
      companyName?: string
      address?: string
      contactPerson?: string
      contactPhone?: string
    }
    const body = (await request.clone().json()) as ExtendedUpdateCompanyPayload
    const companyIndex = inMemoryCompanies.findIndex((c) => c.id === id)

    if (companyIndex === -1) {
      return HttpResponse.json(
        {
          status: 'error',
          code: 'NOT_FOUND',
          message: 'Company not found.',
        },
        { status: 404 }
      )
    }

    const current = inMemoryCompanies[companyIndex]
    const updatedName = body.companyName !== undefined ? body.companyName.trim() : (body.name !== undefined ? body.name.trim() : current.name)
    const updatedGstin = body.gstin !== undefined ? body.gstin.trim().toUpperCase() : current.gstin
    const updatedAddress = body.address !== undefined ? body.address.trim() : (body.billingAddress !== undefined ? body.billingAddress.trim() : current.billingAddress)
    const updatedContactPerson = body.contactPerson !== undefined ? body.contactPerson.trim() : (body.spocName !== undefined ? body.spocName.trim() : current.spoc.name)
    const updatedContactPhone = body.contactPhone !== undefined ? body.contactPhone.trim() : (body.spocPhone !== undefined ? body.spocPhone.trim() : current.spoc.phone)
    const updatedNotes = body.notes !== undefined ? (body.notes ? body.notes.trim() : undefined) : current.notes

    const legalChanged =
      (updatedName !== current.name) ||
      (body.gstin !== undefined && updatedGstin !== current.gstin)

    if (body.auditReason !== undefined && body.auditReason.trim().length < 10 && legalChanged) {
      return HttpResponse.json(
        {
          success: false,
          statusCode: 400,
          error: {
            code: 'AUDIT_REASON_REQUIRED',
            message: 'Audit reason is required when modifying corporate legal name or GSTIN',
          },
        },
        { status: 400 }
      )
    }

    const updated: Company = {
      ...current,
      name: updatedName,
      companyName: updatedName,
      gstin: updatedGstin,
      billingAddress: updatedAddress,
      address: updatedAddress,
      contactPerson: updatedContactPerson,
      contactPhone: updatedContactPhone,
      notes: updatedNotes,
      spoc: {
        ...current.spoc,
        name: updatedContactPerson,
        phone: updatedContactPhone,
      },
      updatedAt: new Date().toISOString(),
    }

    inMemoryCompanies[companyIndex] = updated

    return HttpResponse.json({
      status: 'success',
      data: updated,
    })
  }),

  http.patch(`${COMPANY_ENDPOINTS.COMPANIES}/:id/status`, async ({ params, request }) => {
    const { id } = params as { id: string }
    const body = (await request.clone().json()) as { reason?: string; status?: 'ACTIVE' | 'SUSPENDED'; isActive?: boolean; isSuspended?: boolean }
    const companyIndex = inMemoryCompanies.findIndex((c) => c.id === id)

    if (companyIndex === -1) {
      return HttpResponse.json(
        {
          status: 'error',
          code: 'NOT_FOUND',
          message: 'Company not found.',
        },
        { status: 404 }
      )
    }

    if (!body.reason || body.reason.trim().length < 10) {
      return HttpResponse.json(
        {
          success: false,
          statusCode: 400,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Mandatory reason must be at least 10 characters',
          },
        },
        { status: 400 }
      )
    }

    const isSuspending = body.isSuspended !== undefined ? body.isSuspended : (body.status === 'SUSPENDED' || body.isActive === false)
    const current = inMemoryCompanies[companyIndex]
    const nextIsActive = isSuspending ? false : (body.isActive !== undefined ? body.isActive : !current.mustChangePassword)
    const newStatus = isSuspending ? 'SUSPENDED' : nextIsActive ? 'ACTIVE' : 'PENDING'
    const updated: Company = {
      ...current,
      status: newStatus,
      isActive: nextIsActive,
      isSuspended: isSuspending,
      updatedAt: new Date().toISOString(),
    }

    inMemoryCompanies[companyIndex] = updated

    return HttpResponse.json({
      status: 'success',
      data: updated,
    })
  }),

  http.patch(`${COMPANY_ENDPOINTS.COMPANIES}/:id/splits`, async ({ params, request }) => {
    const { id } = params as { id: string }
    const body = (await request.clone().json()) as ScheduleCommissionPayload & { driverSplitPercent?: number; companySplitPercent?: number }
    const companyIndex = inMemoryCompanies.findIndex((c) => c.id === id)

    if (companyIndex === -1) {
      return HttpResponse.json(
        {
          status: 'error',
          code: 'NOT_FOUND',
          message: 'Company not found.',
        },
        { status: 404 }
      )
    }

    const driverSharePct = body.driverSplitPercent ?? body.driverSharePct
    const hiredSharePct = body.companySplitPercent ?? body.hiredSharePct

    if (Math.abs(driverSharePct + hiredSharePct - 100) > 0.001) {
      return HttpResponse.json(
        {
          success: false,
          statusCode: 400,
          error: {
            code: 'INVALID_SPLIT',
            message: 'Split percentages must sum to exactly 100.00%',
          },
        },
        { status: 400 }
      )
    }

    const effTime = body.effectiveFrom ? new Date(body.effectiveFrom).getTime() : NaN
    if (!isNaN(effTime) && effTime <= Date.now()) {
      return HttpResponse.json(
        {
          success: false,
          statusCode: 400,
          error: {
            code: 'INVALID_EFFECTIVE_TIME',
            message: 'Effective timestamp must be in the future',
          },
        },
        { status: 400 }
      )
    }

    const newConfig = {
      id: `cfg_${Date.now()}`,
      companyId: id,
      driverSharePct,
      hiredSharePct,
      effectiveFrom: body.effectiveFrom || new Date().toISOString(),
      status: 'SCHEDULED' as const,
      rationale: body.rationale || 'Commission split update',
      createdAt: new Date().toISOString(),
    }

    const history = inMemoryCompanies[companyIndex].commissionHistory || []
    const updated: Company = {
      ...inMemoryCompanies[companyIndex],
      activeCommissionConfig: {
        ...inMemoryCompanies[companyIndex].activeCommissionConfig,
        driverSharePct,
        hiredSharePct,
      },
      commissionHistory: [newConfig, ...history],
      updatedAt: new Date().toISOString(),
    }

    inMemoryCompanies[companyIndex] = updated

    return HttpResponse.json({
      status: 'success',
      data: updated,
    })
  }),

  http.post(`${COMPANY_ENDPOINTS.COMPANIES}/:id/commission-config/update`, async ({ params, request }) => {
    const { id } = params as { id: string }
    const body = (await request.clone().json()) as ScheduleCommissionPayload
    const companyIndex = inMemoryCompanies.findIndex((c) => c.id === id)

    if (companyIndex === -1) {
      return HttpResponse.json(
        {
          status: 'error',
          code: 'NOT_FOUND',
          message: 'Company not found.',
        },
        { status: 404 }
      )
    }

    if (Math.abs(body.driverSharePct + body.hiredSharePct - 100) > 0.001) {
      return HttpResponse.json(
        {
          success: false,
          statusCode: 400,
          error: {
            code: 'INVALID_SPLIT',
            message: 'Split percentages must sum to exactly 100.00%',
          },
        },
        { status: 400 }
      )
    }

    const effTime = new Date(body.effectiveFrom).getTime()
    if (isNaN(effTime) || effTime <= Date.now()) {
      return HttpResponse.json(
        {
          success: false,
          statusCode: 400,
          error: {
            code: 'INVALID_EFFECTIVE_TIME',
            message: 'Effective timestamp must be in the future',
          },
        },
        { status: 400 }
      )
    }

    const newConfig = {
      id: `cfg_${Date.now()}`,
      companyId: id,
      driverSharePct: body.driverSharePct,
      hiredSharePct: body.hiredSharePct,
      effectiveFrom: body.effectiveFrom,
      status: 'SCHEDULED' as const,
      rationale: body.rationale,
      createdAt: new Date().toISOString(),
    }

    const history = inMemoryCompanies[companyIndex].commissionHistory || []
    const updated: Company = {
      ...inMemoryCompanies[companyIndex],
      commissionHistory: [newConfig, ...history],
      updatedAt: new Date().toISOString(),
    }

    inMemoryCompanies[companyIndex] = updated

    return HttpResponse.json({
      status: 'success',
      data: updated,
    })
  }),

  // --- CLIENT PRICE CHARTS & REVOLVING CREDIT (Workstream 3: FR-1001 to FR-1010) ---
  http.get('/api/v1/staff/price-charts/client', ({ request }) => {
    const url = new URL(request.url)
    const companyId = url.searchParams.get('companyId')

    if (companyId && inMemoryCompanyClientPriceCharts[companyId]) {
      return HttpResponse.json({
        success: true,
        data: inMemoryCompanyClientPriceCharts[companyId],
      })
    }

    return HttpResponse.json({
      success: true,
      data: inMemoryGlobalClientPriceChart,
    })
  }),

  http.post('/api/v1/staff/price-charts/client', async ({ request }) => {
    const body = (await request.json()) as { name?: string; bands?: MockPriceChartBand[] }
    const role = currentActiveAdmin?.role || 'ADMIN'
    const isMakerCheckerRequired = ['HR', 'ACCOUNTS', 'LEAD_HEAD', 'OPERATIONS_EXECUTIVE'].includes(role)

    if (isMakerCheckerRequired) {
      const approvalId = `appr-chart-${Date.now()}`
      inMemoryApprovals.unshift({
        id: approvalId,
        requestType: 'CLIENT_PRICE_CHART',
        targetType: 'PRICE_CHART',
        targetId: inMemoryGlobalClientPriceChart.id,
        requestedById: currentActiveAdmin?.id || 'admin-user',
        reviewedById: null,
        status: 'PENDING',
        payloadJson: {
          name: body.name || inMemoryGlobalClientPriceChart.name,
          bands: body.bands || inMemoryGlobalClientPriceChart.bands,
        },
        rejectionReason: null,
        reviewedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })

      return HttpResponse.json({
        success: true,
        data: {
          isPendingApproval: true,
          approvalRequestId: approvalId,
          message: 'Price chart changes submitted for Admin approval.',
          chart: inMemoryGlobalClientPriceChart,
        },
      })
    }

    inMemoryGlobalClientPriceChart = {
      ...inMemoryGlobalClientPriceChart,
      name: body.name || inMemoryGlobalClientPriceChart.name,
      bands: body.bands || inMemoryGlobalClientPriceChart.bands,
    }

    return HttpResponse.json({
      success: true,
      data: {
        isPendingApproval: false,
        message: 'Global client price chart updated successfully.',
        chart: inMemoryGlobalClientPriceChart,
      },
    })
  }),

  http.put('/api/v1/staff/price-charts/client/:id', async ({ params, request }) => {
    const companyId = String(params.id)
    const body = (await request.json()) as { name?: string; bands?: MockPriceChartBand[] }
    const role = currentActiveAdmin?.role || 'ADMIN'
    const isMakerCheckerRequired = ['HR', 'ACCOUNTS', 'LEAD_HEAD', 'OPERATIONS_EXECUTIVE'].includes(role)

    if (isMakerCheckerRequired) {
      const approvalId = `appr-chart-${companyId}-${Date.now()}`
      inMemoryApprovals.unshift({
        id: approvalId,
        requestType: 'CLIENT_PRICE_CHART',
        targetType: 'PRICE_CHART',
        targetId: companyId,
        requestedById: currentActiveAdmin?.id || 'admin-user',
        reviewedById: null,
        status: 'PENDING',
        payloadJson: {
          companyId,
          name: body.name || `${companyId} Custom Price Chart`,
          bands: body.bands || [],
        },
        rejectionReason: null,
        reviewedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })

      return HttpResponse.json({
        success: true,
        data: {
          isPendingApproval: true,
          approvalRequestId: approvalId,
          message: 'Company price chart changes submitted for Admin approval.',
          chart: inMemoryCompanyClientPriceCharts[companyId] || inMemoryGlobalClientPriceChart,
        },
      })
    }

    const updatedChart = {
      id: inMemoryCompanyClientPriceCharts[companyId]?.id || `chart-${companyId}`,
      companyId,
      isDefault: false,
      name: body.name || `${companyId} Custom Price Chart`,
      bands: body.bands || [],
    }

    inMemoryCompanyClientPriceCharts[companyId] = updatedChart

    return HttpResponse.json({
      success: true,
      data: {
        isPendingApproval: false,
        message: 'Company price chart updated successfully.',
        chart: updatedChart,
      },
    })
  }),

  http.get('/api/v1/staff/price-charts/credit/:id', ({ params }) => {
    const companyId = String(params.id)
    if (!inMemoryCompanyCreditLimits[companyId]) {
      inMemoryCompanyCreditLimits[companyId] = {
        companyId,
        creditLimit: 50000,
        usedCredit: 0,
        reservedCredit: 0,
        availableCredit: 50000,
        isCreditExceeded: false,
      }
    }

    return HttpResponse.json({
      success: true,
      data: inMemoryCompanyCreditLimits[companyId],
    })
  }),

  http.put('/api/v1/staff/price-charts/credit/:id', async ({ params, request }) => {
    const companyId = String(params.id)
    const body = (await request.json()) as { creditLimit?: number }
    const creditLimit = Number(body.creditLimit ?? 0)
    const role = currentActiveAdmin?.role || 'ADMIN'
    const isMakerCheckerRequired = ['HR', 'ACCOUNTS', 'LEAD_HEAD', 'OPERATIONS_EXECUTIVE'].includes(role)

    const existing = inMemoryCompanyCreditLimits[companyId] || {
      companyId,
      creditLimit: 50000,
      usedCredit: 0,
      reservedCredit: 0,
      availableCredit: 50000,
      isCreditExceeded: false,
    }

    if (isMakerCheckerRequired) {
      const approvalId = `appr-credit-${companyId}-${Date.now()}`
      inMemoryApprovals.unshift({
        id: approvalId,
        requestType: 'COMPANY_CREDIT_LIMIT',
        targetType: 'COMPANY',
        targetId: companyId,
        requestedById: currentActiveAdmin?.id || 'admin-user',
        reviewedById: null,
        status: 'PENDING',
        payloadJson: {
          companyId,
          previousCreditLimit: existing.creditLimit,
          newCreditLimit: creditLimit,
        },
        rejectionReason: null,
        reviewedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })

      return HttpResponse.json({
        success: true,
        data: {
          isPendingApproval: true,
          approvalRequestId: approvalId,
          message: 'Credit limit change submitted for Admin approval.',
          record: existing,
        },
      })
    }

    const used = Number(existing.usedCredit ?? 0)
    const reserved = Number(existing.reservedCredit ?? 0)
    const available = Math.max(0, creditLimit - (used + reserved))
    const isCreditExceeded = (used + reserved) > creditLimit

    const updated = {
      ...existing,
      creditLimit,
      availableCredit: available,
      isCreditExceeded,
    }

    inMemoryCompanyCreditLimits[companyId] = updated

    return HttpResponse.json({
      success: true,
      data: {
        isPendingApproval: false,
        message: 'Company credit limit updated successfully.',
        record: updated,
      },
    })
  }),

  // --- STATEMENTS & INVOICES DESK ---
  http.get('/api/v1/staff/statements', ({ request }) => {
    const url = new URL(request.url)
    const search = url.searchParams.get('search')?.toLowerCase().trim() || ''
    const status = url.searchParams.get('status')?.trim() || ''
    const month = url.searchParams.get('month')?.trim() || ''
    const companyId = url.searchParams.get('companyId')?.trim() || ''
    const page = parseInt(url.searchParams.get('page') || '1', 10)
    const limit = parseInt(url.searchParams.get('limit') || '20', 10)

    let filtered = [...inMemoryStatements]
    if (status && status !== 'ALL') {
      if (status === 'DRAFT' || status === 'PENDING_MY_VERIFICATION') {
        filtered = filtered.filter((s) => s.status === 'DRAFT')
      } else if (status === 'PENDING_VERIFICATION' || status === 'PENDING_2ND_VERIFICATION') {
        filtered = filtered.filter((s) => s.status === 'PENDING_VERIFICATION')
      } else if (status === 'PUBLISHED' || status === 'APPROVED_FOR_SETTLEMENT') {
        filtered = filtered.filter((s) => s.status === 'PUBLISHED' || s.status === 'VERIFIED')
      } else if (status === 'PAID' || status === 'SETTLED') {
        filtered = filtered.filter((s) => s.status === 'PAID' || s.status === 'SETTLED')
      } else if (status === 'VERIFIED') {
        filtered = filtered.filter((s) => s.status === 'VERIFIED')
      } else if (status === 'REJECTED') {
        filtered = filtered.filter((s) => s.status === 'REJECTED' || (s.status === 'DRAFT' && Boolean(s.rejectionReason)))
      } else {
        filtered = filtered.filter((s) => s.status === status)
      }
    }
    if (month) {
      filtered = filtered.filter((s) => s.month === month)
    }
    if (companyId && companyId !== 'ALL') {
      filtered = filtered.filter((s) => s.companyId === companyId)
    }
    if (search) {
      filtered = filtered.filter(
        (s) =>
          s.statementNumber.toLowerCase().includes(search) ||
          s.companyName.toLowerCase().includes(search)
      )
    }

    const total = filtered.length
    const totalPages = Math.max(1, Math.ceil(total / limit))
    const start = (page - 1) * limit
    const paginated = filtered.slice(start, start + limit)

    return HttpResponse.json({
      status: 'success',
      data: {
        statements: paginated,
        total,
        page,
        limit,
        totalPages,
      },
    })
  }),

  http.get('/api/v1/staff/statements/:id/line-items', ({ params }) => {
    const stmt = inMemoryStatements.find((s) => s.id === params.id)
    const lineItems = stmt?.lineItems || []
    return HttpResponse.json({
      status: 'success',
      data: {
        lineItems,
        total: lineItems.length,
      },
    })
  }),

  http.get('/api/v1/staff/statements/export', ({ request }) => {
    const url = new URL(request.url)
    const format = url.searchParams.get('format') || 'csv'
    if (format === 'excel' || format === 'xlsx') {
      return new HttpResponse('<?xml version="1.0"?><Workbook></Workbook>', {
        headers: {
          'Content-Type': 'application/vnd.ms-excel',
          'Content-Disposition': 'attachment; filename="statements_ledger.xlsx"',
        },
      })
    }
    return new HttpResponse('Statement Number,Company,Month,Status,Total\nSTM-001,Apex,2026-10,PUBLISHED,25000', {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="statements_ledger.csv"',
      },
    })
  }),

  http.get('/api/v1/staff/statements/:id/export/pdf', ({ params }) => {
    const stmt = inMemoryStatements.find((s) => s.id === params.id)
    if (!stmt) {
      return HttpResponse.json({ status: 'error', message: 'Statement not found' }, { status: 404 })
    }
    return new HttpResponse('%PDF-1.4 Mock PDF Invoice for ' + stmt.statementNumber, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="invoice_${stmt.statementNumber}.pdf"`,
      },
    })
  }),

  http.get('/api/v1/staff/statements/:id/export/csv', ({ params }) => {
    const stmt = inMemoryStatements.find((s) => s.id === params.id)
    if (!stmt) {
      return HttpResponse.json({ status: 'error', message: 'Statement not found' }, { status: 404 })
    }
    return new HttpResponse(`Statement Number,${stmt.statementNumber}\nTotal,${stmt.totalTripAmount}`, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="invoice_${stmt.statementNumber}.csv"`,
      },
    })
  }),

  http.get('/api/v1/staff/statements/:id/export/excel', ({ params }) => {
    const stmt = inMemoryStatements.find((s) => s.id === params.id)
    if (!stmt) {
      return HttpResponse.json({ status: 'error', message: 'Statement not found' }, { status: 404 })
    }
    return new HttpResponse('<?xml version="1.0"?><Workbook><Worksheet ss:Name="Invoice"></Worksheet></Workbook>', {
      headers: {
        'Content-Type': 'application/vnd.ms-excel',
        'Content-Disposition': `attachment; filename="invoice_${stmt.statementNumber}.xlsx"`,
      },
    })
  }),

  http.get('/api/v1/staff/statements/:id/export', ({ params, request }) => {
    const stmt = inMemoryStatements.find((s) => s.id === params.id)
    if (!stmt) {
      return HttpResponse.json({ status: 'error', message: 'Statement not found' }, { status: 404 })
    }
    const url = new URL(request.url)
    const format = url.searchParams.get('format') || 'pdf'
    if (format === 'csv') {
      return new HttpResponse(`Statement Number,${stmt.statementNumber}`, {
        headers: { 'Content-Type': 'text/csv; charset=utf-8' },
      })
    }
    if (format === 'excel' || format === 'xlsx') {
      return new HttpResponse('<?xml version="1.0"?><Workbook></Workbook>', {
        headers: { 'Content-Type': 'application/vnd.ms-excel' },
      })
    }
    return new HttpResponse('%PDF-1.4 Mock PDF Invoice', {
      headers: { 'Content-Type': 'application/pdf' },
    })
  }),

  http.get('/api/v1/staff/statements/:id', ({ params }) => {
    const stmt = inMemoryStatements.find((s) => s.id === params.id)
    if (!stmt) {
      return HttpResponse.json({ status: 'error', message: 'Statement not found' }, { status: 404 })
    }
    return HttpResponse.json({ status: 'success', data: stmt })
  }),

  http.post('/api/v1/staff/statements/generate', async ({ request }) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const body = (await request.json()) as any as { companyId: string; month: string; notes?: string }
    const duplicate = inMemoryStatements.find(
      (s) => s.companyId === body.companyId && s.month === body.month
    )
    if (duplicate) {
      return HttpResponse.json(
        { status: 'error', message: `Statement draft already exists for this company and month (${body.month}).` },
        { status: 400 }
      )
    }
    const cleanMonth = (body.month || '2026-10').replace('-', '')
    const newStatement: Statement = {
      id: `stmt-${Date.now()}`,
      statementNumber: `STMT-${cleanMonth}-TEST`,
      companyId: body.companyId,
      companyName: body.companyId.includes('delta')
        ? 'Delta Freight Logistics'
        : body.companyId.includes('venkitesh')
          ? 'Venkitesh Logistics'
          : 'Corporate Partner Ltd',
      companyContactPerson: 'Finance SPOC',
      companyContactEmail: 'billing@partner.com',
      companyContactPhone: '+919876543210',
      month: body.month,
      status: 'DRAFT',
      totalTripAmount: 15000,
      totalDriverShare: 10500,
      totalCompanyShare: 4500,
      tripsCount: 2,
      creatorAdminId: 'adm_001',
      creatorAdminEmail: 'admin@hired.com',
      verifierAdminId: null,
      verifierAdminEmail: null,
      firstVerifiedAt: null,
      secondVerifiedAt: null,
      publishedAt: null,
      notes: body.notes || 'Generated statement draft',
      createdAt: new Date().toISOString(),
      lineItems: [],
    }
    inMemoryStatements.unshift(newStatement)
    return HttpResponse.json({ status: 'success', data: newStatement }, { status: 201 })
  }),

  http.post('/api/v1/staff/statements/:id/sign-off', async ({ params, request }) => {
    const body = (await request.json().catch(() => ({}))) as { notes?: string }
    const stmtIndex = inMemoryStatements.findIndex((s) => s.id === params.id)
    if (stmtIndex === -1) {
      return HttpResponse.json({ status: 'error', message: 'Statement not found' }, { status: 404 })
    }
    inMemoryStatements[stmtIndex] = {
      ...inMemoryStatements[stmtIndex],
      status: 'PENDING_VERIFICATION',
      firstApproverAdminId: currentActiveAdmin?.id || 'adm_akash',
      firstApproverAdminEmail: currentActiveAdmin?.email || 'akash@hired.com',
      firstVerifiedAt: new Date().toISOString(),
      notes: body.notes || inMemoryStatements[stmtIndex].notes,
    }
    return HttpResponse.json({ status: 'success', data: inMemoryStatements[stmtIndex] })
  }),

  http.post('/api/v1/staff/statements/:id/verify', async ({ params, request }) => {
    const body = (await request.json().catch(() => ({}))) as { action?: string; notes?: string }
    const stmtIndex = inMemoryStatements.findIndex((s) => s.id === params.id)
    if (stmtIndex === -1) {
      return HttpResponse.json({ status: 'error', message: 'Statement not found' }, { status: 404 })
    }
    const current = inMemoryStatements[stmtIndex]
    if (body.action === 'APPROVE') {
      inMemoryStatements[stmtIndex] = {
        ...current,
        status: 'PUBLISHED',
        verifierAdminId: currentActiveAdmin?.id || 'adm_fathima',
        verifierAdminEmail: currentActiveAdmin?.email || 'fathima@hired.com',
        secondVerifiedAt: new Date().toISOString(),
        publishedAt: new Date().toISOString(),
        emailDispatched: true,
        emailRecipient: current.companyContactEmail || 'billing@partner.com',
        notes: body.notes || current.notes,
      }
    } else {
      inMemoryStatements[stmtIndex] = {
        ...current,
        status: 'DRAFT',
        firstApproverAdminId: null,
        firstApproverAdminEmail: null,
        firstVerifiedAt: null,
        verifierAdminId: null,
        verifierAdminEmail: null,
        secondVerifiedAt: null,
        rejectionReason: body.notes || 'Discrepancy in calculations',
        rejectedAt: new Date().toISOString(),
        notes: body.notes || current.notes,
      }
    }
    return HttpResponse.json({ status: 'success', data: inMemoryStatements[stmtIndex] })
  }),

  http.post('/api/v1/staff/statements/:id/publish', async ({ params, request }) => {
    const body = (await request.json().catch(() => ({}))) as { notes?: string }
    const stmtIndex = inMemoryStatements.findIndex((s) => s.id === params.id)
    if (stmtIndex === -1) {
      return HttpResponse.json({ status: 'error', message: 'Statement not found' }, { status: 404 })
    }
    inMemoryStatements[stmtIndex] = {
      ...inMemoryStatements[stmtIndex],
      status: 'PUBLISHED',
      publishedAt: new Date().toISOString(),
      notes: body.notes || inMemoryStatements[stmtIndex].notes,
    }
    return HttpResponse.json({ status: 'success', data: inMemoryStatements[stmtIndex] })
  }),

  http.post('/api/v1/staff/statements/:id/settle-bank-payment', async ({ params, request }) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const body = (await request.json().catch(() => ({}))) as any as {
      utrNumber: string
      paymentDate: string
      bankName: string
      amountPaid: number
      notes?: string
    }
    const stmtIndex = inMemoryStatements.findIndex((s) => s.id === params.id)
    if (stmtIndex === -1) {
      return HttpResponse.json({ status: 'error', message: 'Statement not found' }, { status: 404 })
    }
    inMemoryStatements[stmtIndex] = {
      ...inMemoryStatements[stmtIndex],
      status: 'PAID',
      utrNumber: body.utrNumber,
      paymentDate: body.paymentDate,
      bankName: body.bankName,
      amountPaid: body.amountPaid,
      settledAt: new Date().toISOString(),
      settledByAdminId: 'adm_super',
      settledByAdminEmail: 'superadmin@hired.com',
      notes: body.notes || inMemoryStatements[stmtIndex].notes,
    }
    return HttpResponse.json({ status: 'success', data: inMemoryStatements[stmtIndex] })
  }),

  // --- OPERATIONAL REPORTS DESK ---
  http.get('/api/v1/staff/reports/trips-summary', () => {
    return HttpResponse.json({ status: 'success', data: REFERENCE_TRIPS_SUMMARY })
  }),
  http.get('/api/v1/staff/reports/fleet-kpis', () => {
    return HttpResponse.json({ status: 'success', data: REFERENCE_TRIPS_SUMMARY })
  }),
  http.get('/api/v1/staff/reports/orders-summary', () => {
    return HttpResponse.json({ status: 'success', data: REFERENCE_ORDERS_SUMMARY })
  }),
  http.get('/api/v1/staff/reports/order-channels', () => {
    return HttpResponse.json({ status: 'success', data: REFERENCE_ORDERS_SUMMARY })
  }),
  http.get('/api/v1/staff/reports/billing-issues', ({ request }) => {
    const url = new URL(request.url)
    const issueType = url.searchParams.get('issueType')
    let items = [...REFERENCE_BILLING_ISSUES.items]
    if (issueType && issueType !== 'ALL') {
      items = items.filter((it) => it.issueType === issueType)
    }
    return HttpResponse.json({
      status: 'success',
      data: {
        ...REFERENCE_BILLING_ISSUES,
        items,
        pagination: { ...REFERENCE_BILLING_ISSUES.pagination, total: items.length },
      },
    })
  }),
  http.get('/api/v1/staff/reports/billing-discrepancies', () => {
    return HttpResponse.json({ status: 'success', data: REFERENCE_BILLING_ISSUES })
  }),
  http.get('/api/v1/staff/reports/driver-delays', ({ request }) => {
    const url = new URL(request.url)
    const severity = url.searchParams.get('severity')
    let items = [...REFERENCE_DRIVER_DELAYS.items]
    if (severity && severity !== 'ALL') {
      items = items.filter((it) => it.severity === severity)
    }
    return HttpResponse.json({
      status: 'success',
      data: {
        ...REFERENCE_DRIVER_DELAYS,
        items,
        pagination: { ...REFERENCE_DRIVER_DELAYS.pagination, total: items.length },
      },
    })
  }),
  http.get('/api/v1/staff/reports/client-performance', () => {
    return HttpResponse.json({ status: 'success', data: REFERENCE_CLIENT_PERFORMANCE })
  }),
  http.get('/api/v1/staff/reports/client-volumes', () => {
    return HttpResponse.json({ status: 'success', data: REFERENCE_CLIENT_PERFORMANCE })
  }),
  http.get('/api/v1/staff/reports/driver-payouts', ({ request }) => {
    const url = new URL(request.url)
    const payoutStatus = url.searchParams.get('payoutStatus')
    let items = [...REFERENCE_DRIVER_PAYOUTS.items]
    if (payoutStatus && payoutStatus !== 'ALL') {
      items = items.filter((it) => it.payoutStatus === payoutStatus)
    }
    return HttpResponse.json({
      status: 'success',
      data: {
        ...REFERENCE_DRIVER_PAYOUTS,
        items,
        pagination: { ...REFERENCE_DRIVER_PAYOUTS.pagination, total: items.length },
      },
    })
  }),
  // --- Admin Profile API Endpoints (PRD) ---
  http.get(PROFILE_ENDPOINTS.PROFILE, () => {
    return HttpResponse.json({
      success: true,
      statusCode: 200,
      message: 'Profile retrieved successfully.',
      data: {
        profile: inMemoryAdminProfile,
      },
      meta: { timestamp: new Date().toISOString() },
    })
  }),

  http.post(PROFILE_ENDPOINTS.ZONES, async ({ request }) => {
    const body = (await request.json()) as CreateZonePayload
    if (!body.name || !body.status) {
      return HttpResponse.json(
        { success: false, statusCode: 400, message: 'Name and status are required' },
        { status: 400 }
      )
    }
    const phone = body.phone ? body.phone.trim() : inMemoryPointOfContact.primaryPhone || '+919847012345'
    const newZone: AdminZone = {
      id: `00000000-0000-4000-8000-${Date.now().toString().padStart(12, '0')}`,
      name: body.name.trim(),
      phone,
      status: body.status,
      address: body.address ? body.address.trim() : null,
    }
    inMemoryAdminProfile.zones = [newZone, ...inMemoryAdminProfile.zones]

    // Sync inMemoryLocations for legacy adapter compatibility
    const loc: OperatingLocation = {
      id: newZone.id,
      name: newZone.name || 'Zone',
      region: `${newZone.name || 'Zone'} Operational Zone`,
      hubAddress: newZone.address || '',
      operatingRadiusKm: 30,
      contactPhone: newZone.phone || undefined,
      status: newZone.status || 'ACTIVE',
      fleetCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    inMemoryLocations = [loc, ...inMemoryLocations]

    return HttpResponse.json(
      {
        success: true,
        statusCode: 201,
        message: 'Zone added successfully.',
        data: {
          zone: newZone,
        },
      },
      { status: 201 }
    )
  }),

  http.patch('/api/v1/staff/profile/zones/:zoneId/status', async ({ params, request }) => {
    const { zoneId } = params as { zoneId: string }
    const body = (await request.json()) as UpdateZoneStatusPayload
    const zoneIndex = inMemoryAdminProfile.zones.findIndex((z) => z.id === zoneId)
    if (zoneIndex === -1) {
      return HttpResponse.json(
        { success: false, statusCode: 404, message: 'Zone not found' },
        { status: 404 }
      )
    }
    inMemoryAdminProfile.zones[zoneIndex].status = body.status
    const locIndex = inMemoryLocations.findIndex((l) => l.id === zoneId)
    if (locIndex !== -1) {
      inMemoryLocations[locIndex].status = body.status
    }
    return HttpResponse.json({
      success: true,
      statusCode: 200,
      message: 'Zone status updated successfully.',
      data: {
        profile: inMemoryAdminProfile,
      },
    })
  }),

  http.patch(PROFILE_ENDPOINTS.CONTACT, async ({ request }) => {
    const body = (await request.json()) as UpdateContactPayload
    inMemoryAdminProfile.contact = {
      supportEmail:
        body.supportEmail !== undefined
          ? body.supportEmail
          : (inMemoryAdminProfile.contact?.supportEmail ?? null),
      supportPhone:
        body.supportPhone !== undefined
          ? body.supportPhone
          : (inMemoryAdminProfile.contact?.supportPhone ?? null),
      whatsappOperationsNumber:
        body.whatsappOperationsNumber !== undefined
          ? body.whatsappOperationsNumber
          : (inMemoryAdminProfile.contact?.whatsappOperationsNumber ?? null),
      emergencyNumber:
        body.emergencyNumber !== undefined
          ? body.emergencyNumber
          : (inMemoryAdminProfile.contact?.emergencyNumber ?? null),
    }

    // Sync inMemoryPointOfContact for legacy compatibility
    inMemoryPointOfContact = {
      ...inMemoryPointOfContact,
      email: inMemoryAdminProfile.contact.supportEmail || inMemoryPointOfContact.email,
      primaryPhone: inMemoryAdminProfile.contact.supportPhone || inMemoryPointOfContact.primaryPhone,
      whatsappNumber:
        inMemoryAdminProfile.contact.whatsappOperationsNumber || inMemoryPointOfContact.whatsappNumber,
      emergencyHotline: inMemoryAdminProfile.contact.emergencyNumber || inMemoryPointOfContact.emergencyHotline,
      updatedAt: new Date().toISOString(),
    }

    return HttpResponse.json({
      success: true,
      statusCode: 200,
      message: 'Contact updated successfully.',
      data: {
        profile: inMemoryAdminProfile,
      },
    })
  }),

  // Super Admin Profile & Configuration Endpoints
  http.get(PROFILE_ENDPOINTS.LOCATIONS, () => {
    return HttpResponse.json({
      status: 'success',
      data: inMemoryLocations,
    })
  }),

  http.post(PROFILE_ENDPOINTS.LOCATIONS, async ({ request }) => {
    const body = (await request.json()) as CreateLocationPayload
    const newLoc: OperatingLocation = {
      id: `loc-${Date.now()}`,
      name: body.name,
      region: body.region,
      hubAddress: body.hubAddress,
      operatingRadiusKm: Number(body.operatingRadiusKm) || 25,
      contactPhone: body.contactPhone,
      status: body.status || 'ACTIVE',
      fleetCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    inMemoryLocations.unshift(newLoc)
    return HttpResponse.json(
      {
        status: 'success',
        data: newLoc,
      },
      { status: 201 }
    )
  }),

  http.put(`${PROFILE_ENDPOINTS.LOCATIONS}/:id`, async ({ params, request }) => {
    const id = params.id as string
    const body = (await request.json()) as UpdateLocationPayload
    const idx = inMemoryLocations.findIndex((l) => l.id === id)
    if (idx === -1) {
      return HttpResponse.json({ status: 'error', message: 'Location not found' }, { status: 404 })
    }
    const updated: OperatingLocation = {
      ...inMemoryLocations[idx],
      ...body,
      updatedAt: new Date().toISOString(),
    }
    inMemoryLocations[idx] = updated
    const zIdx = inMemoryAdminProfile.zones.findIndex((z) => z.id === id)
    if (zIdx !== -1) {
      inMemoryAdminProfile.zones[zIdx] = {
        ...inMemoryAdminProfile.zones[zIdx],
        name: body.name ?? inMemoryAdminProfile.zones[zIdx].name,
        address: body.hubAddress ?? inMemoryAdminProfile.zones[zIdx].address,
        phone: body.contactPhone ?? inMemoryAdminProfile.zones[zIdx].phone,
        status: body.status ?? inMemoryAdminProfile.zones[zIdx].status,
      }
    }
    return HttpResponse.json({
      status: 'success',
      data: updated,
    })
  }),

  http.delete(`${PROFILE_ENDPOINTS.LOCATIONS}/:id`, ({ params }) => {
    const id = params.id as string
    inMemoryLocations = inMemoryLocations.filter((l) => l.id !== id)
    inMemoryAdminProfile.zones = inMemoryAdminProfile.zones.filter((z) => z.id !== id)
    return HttpResponse.json({
      status: 'success',
      data: { id },
    })
  }),

  http.get(PROFILE_ENDPOINTS.CONTACT, () => {
    return HttpResponse.json({
      status: 'success',
      data: {
        ...inMemoryPointOfContact,
        phone: inMemoryPointOfContact.primaryPhone,
        whatsapp: inMemoryPointOfContact.whatsappNumber,
      },
    })
  }),

  http.get(PROFILE_ENDPOINTS.LEGACY_CONTACT, () => {
    return HttpResponse.json({
      status: 'success',
      data: inMemoryPointOfContact,
    })
  }),

  http.put(PROFILE_ENDPOINTS.ADMIN_CONTACT, async ({ request }) => {
    const body = (await request.json()) as { phone?: string; whatsapp?: string; email?: string }
    inMemoryPointOfContact = {
      ...inMemoryPointOfContact,
      email: body.email || inMemoryPointOfContact.email,
      primaryPhone: body.phone || inMemoryPointOfContact.primaryPhone,
      whatsappNumber: body.whatsapp || inMemoryPointOfContact.whatsappNumber,
      updatedAt: new Date().toISOString(),
      updatedBy: 'Super Admin',
    }
    return HttpResponse.json({
      status: 'success',
      data: {
        phone: inMemoryPointOfContact.primaryPhone,
        whatsapp: inMemoryPointOfContact.whatsappNumber,
        email: inMemoryPointOfContact.email,
      },
    })
  }),

  http.put(PROFILE_ENDPOINTS.LEGACY_CONTACT, async ({ request }) => {
    const body = (await request.json()) as UpdatePointOfContactPayload
    inMemoryPointOfContact = {
      ...inMemoryPointOfContact,
      ...body,
      updatedAt: new Date().toISOString(),
      updatedBy: 'Super Admin',
    }
    return HttpResponse.json({
      status: 'success',
      data: inMemoryPointOfContact,
    })
  }),

  http.get('/api/v1/staff/reports/driver-work-activity', ({ request }) => {
    const url = new URL(request.url)
    const vehicleType = url.searchParams.get('vehicleType')?.toLowerCase()
    let items = REFERENCE_DRIVER_WORK_ACTIVITY.items
    if (vehicleType) {
      items = items.filter((d) => d.vehicleType.toLowerCase().includes(vehicleType))
    }
    return HttpResponse.json({
      status: 'success',
      data: {
        ...REFERENCE_DRIVER_WORK_ACTIVITY,
        items,
      },
    })
  }),

  // Monthly Driver Payouts
  http.get('/api/v1/staff/drivers/payouts/monthly', ({ request }) => {
    const url = new URL(request.url)
    const month = url.searchParams.get('month') || '2026-10'
    const search = url.searchParams.get('search')?.toLowerCase()
    const status = url.searchParams.get('status')
    const page = parseInt(url.searchParams.get('page') || '1', 10)
    const limit = parseInt(url.searchParams.get('limit') || '20', 10)

    let items = [
      {
        driverId: 'drv-001',
        driverCode: 'DRV-1001',
        driverName: 'Kiran Kumar',
        phone: '+919876543210',
        vehicleType: 'TATA_ACE',
        period: month,
        totalTrips: 12,
        totalTripEarnings: '14500.00',
        totalExpenses: '1200.00',
        netPayoutAmount: '14500.00',
        outstandingAmount: '14500.00',
        status: 'PENDING',
        walletBalance: '16800.00',
        settlementAudit: null,
        holdAudit: null,
      },
      {
        driverId: 'drv-002',
        driverCode: 'DRV-1002',
        driverName: 'Ramesh Singh',
        phone: '+919876543211',
        vehicleType: 'EICHER_PRO',
        period: month,
        totalTrips: 8,
        totalTripEarnings: '9800.00',
        totalExpenses: '450.00',
        netPayoutAmount: '9800.00',
        outstandingAmount: '0.00',
        status: 'SETTLED',
        walletBalance: '25000.00',
        settlementAudit: {
          settledAt: '2026-10-28T10:00:00.000Z',
          settledByAdminId: 'adm-001',
          settledByAdminName: 'Super Admin',
          batchId: 'PO-202610-001',
        },
        holdAudit: null,
      },
      {
        driverId: 'drv-003',
        driverCode: 'DRV-1003',
        driverName: 'Sunil Verma',
        phone: '+919876543212',
        vehicleType: 'TATA_ACE',
        period: month,
        totalTrips: 4,
        totalTripEarnings: '4200.00',
        totalExpenses: '0.00',
        netPayoutAmount: '4200.00',
        outstandingAmount: '4200.00',
        status: 'ON_HOLD',
        walletBalance: '5000.00',
        settlementAudit: null,
        holdAudit: {
          heldAt: '2026-10-27T14:30:00.000Z',
          heldByAdminId: 'adm-001',
          heldByAdminName: 'Super Admin',
          reason: 'Review required for missing log verification',
        },
      },
    ]

    if (status && status !== 'ALL') {
      items = items.filter((d) => d.status === status)
    }
    if (search) {
      items = items.filter(
        (d) =>
          d.driverName.toLowerCase().includes(search) ||
          d.driverCode.toLowerCase().includes(search)
      )
    }

    const total = items.length
    const totalPages = Math.max(1, Math.ceil(total / limit))
    const pagedItems = items.slice((page - 1) * limit, page * limit)

    return HttpResponse.json({
      status: 'success',
      data: {
        items: pagedItems,
        pagination: { page, limit, total, totalPages },
      },
    })
  }),

  http.get('/api/v1/staff/drivers/payouts/monthly/:driverId', ({ params, request }) => {
    const url = new URL(request.url)
    const month = url.searchParams.get('month') || '2026-10'
    const driverId = params.driverId as string

    return HttpResponse.json({
      status: 'success',
      data: {
        driverId,
        driverCode: 'DRV-1001',
        driverName: 'Kiran Kumar',
        phone: '+919876543210',
        vehicleType: 'TATA_ACE',
        period: month,
        totalTrips: 2,
        totalTripEarnings: '2400.00',
        totalExpenses: '350.00',
        netPayoutAmount: '2400.00',
        outstandingAmount: '2400.00',
        status: 'PENDING',
        walletBalance: '5000.00',
        settlementAudit: null,
        holdAudit: null,
        trips: [
          {
            tripId: 'TRP-001',
            tripCode: 'TRP-101',
            orderId: 'ORD-901',
            completionTime: `${month}-05T12:00:00.000Z`,
            driverEarnings: '1200.00',
            earningsSource: 'walletCreditAmount',
            expenses: [
              {
                id: 'exp-1',
                expenseType: 'TOLL',
                amount: '150.00',
                approvedAmount: '150.00',
                status: 'APPROVED',
                submittedAt: `${month}-05T12:30:00.000Z`,
              },
            ],
            totalExpenses: '150.00',
            netContribution: '1200.00',
            closureOutcome: 'COMPLETED',
          },
          {
            tripId: 'TRP-002',
            tripCode: 'TRP-102',
            orderId: 'ORD-902',
            completionTime: `${month}-12T16:00:00.000Z`,
            driverEarnings: '1200.00',
            earningsSource: 'walletCreditAmount',
            expenses: [
              {
                id: 'exp-2',
                expenseType: 'FUEL',
                amount: '200.00',
                approvedAmount: '200.00',
                status: 'APPROVED',
                submittedAt: `${month}-12T16:45:00.000Z`,
              },
            ],
            totalExpenses: '200.00',
            netContribution: '1200.00',
            closureOutcome: 'COMPLETED',
          },
        ],
      },
    })
  }),

  http.post('/api/v1/staff/drivers/payouts/monthly/:driverId/settle', async ({ params, request }) => {
    const body = (await request.json()) as { month: string }
    return HttpResponse.json({
      status: 'success',
      data: {
        driverId: params.driverId,
        driverName: 'Kiran Kumar',
        period: body.month,
        status: 'SETTLED',
        settlementAudit: {
          settledAt: new Date().toISOString(),
          settledByAdminId: 'adm-001',
          settledByAdminName: 'Super Admin',
        },
      },
    })
  }),

  http.post('/api/v1/staff/drivers/payouts/monthly/:driverId/hold', async ({ params, request }) => {
    const body = (await request.json()) as { month: string; reason?: string }
    return HttpResponse.json({
      status: 'success',
      data: {
        driverId: params.driverId,
        driverName: 'Kiran Kumar',
        period: body.month,
        status: 'ON_HOLD',
        holdAudit: {
          heldAt: new Date().toISOString(),
          heldByAdminId: 'adm-001',
          heldByAdminName: 'Super Admin',
          reason: body.reason,
        },
      },
    })
  }),

  // Platform Staff - Regions Management API (docs/api/platform/regions.md & roles-and-rbac.md)
  http.get('/api/v1/staff/regions', ({ request }) => {
    const url = new URL(request.url)
    const search = url.searchParams.get('search')?.toLowerCase()
    const isActiveParam = url.searchParams.get('isActive')
    const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10))
    const limit = Math.max(1, parseInt(url.searchParams.get('limit') || '20', 10))

    let filtered = [...inMemoryRegions]
    if (search) {
      filtered = filtered.filter(
        (r) => r.name.toLowerCase().includes(search) || r.code.toLowerCase().includes(search)
      )
    }
    if (isActiveParam !== null && isActiveParam !== undefined) {
      const boolVal = isActiveParam === 'true'
      filtered = filtered.filter((r) => r.isActive === boolVal)
    }

    const start = (page - 1) * limit
    const items = filtered.slice(start, start + limit)

    return HttpResponse.json({
      success: true,
      statusCode: 200,
      message: 'Regions retrieved successfully.',
      data: {
        items,
        page,
        limit,
        total: filtered.length,
      },
    })
  }),

  // Backward compatibility alias for /api/v1/admin/regions
  http.get('/api/v1/staff/regions', ({ request }) => {
    const url = new URL(request.url)
    const search = url.searchParams.get('search')?.toLowerCase()
    const isActiveParam = url.searchParams.get('isActive')
    const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10))
    const limit = Math.max(1, parseInt(url.searchParams.get('limit') || '20', 10))

    let filtered = [...inMemoryRegions]
    if (search) {
      filtered = filtered.filter(
        (r) => r.name.toLowerCase().includes(search) || r.code.toLowerCase().includes(search)
      )
    }
    if (isActiveParam !== null && isActiveParam !== undefined) {
      const boolVal = isActiveParam === 'true'
      filtered = filtered.filter((r) => r.isActive === boolVal)
    }

    const start = (page - 1) * limit
    const items = filtered.slice(start, start + limit)

    return HttpResponse.json({
      success: true,
      statusCode: 200,
      message: 'Regions retrieved successfully.',
      data: {
        items,
        page,
        limit,
        total: filtered.length,
      },
    })
  }),

  http.get('/api/v1/staff/regions/:id', ({ params }) => {
    const region = inMemoryRegions.find((r) => r.id === params.id)
    if (!region) {
      return HttpResponse.json(
        {
          success: false,
          statusCode: 404,
          error: { code: 'NOT_FOUND', message: 'Region not found' },
        },
        { status: 404 }
      )
    }
    return HttpResponse.json({
      success: true,
      statusCode: 200,
      message: 'Region retrieved successfully.',
      data: region,
    })
  }),

  http.get('/api/v1/staff/regions/:id', ({ params }) => {
    const region = inMemoryRegions.find((r) => r.id === params.id)
    if (!region) {
      return HttpResponse.json(
        {
          success: false,
          statusCode: 404,
          error: { code: 'NOT_FOUND', message: 'Region not found' },
        },
        { status: 404 }
      )
    }
    return HttpResponse.json({
      success: true,
      statusCode: 200,
      message: 'Region retrieved successfully.',
      data: region,
    })
  }),

  http.post('/api/v1/staff/regions', async ({ request }) => {
    const body = (await request.json()) as { name?: string; code?: string; isActive?: boolean }
    const name = body.name?.trim() || ''
    const code = body.code?.trim().toUpperCase() || ''

    if (inMemoryRegions.some((r) => r.name.toLowerCase() === name.toLowerCase())) {
      return HttpResponse.json(
        {
          success: false,
          statusCode: 409,
          error: { code: 'DUPLICATE_ENTITY', message: `Region with name '${name}' already exists` },
        },
        { status: 409 }
      )
    }

    if (inMemoryRegions.some((r) => r.code.toLowerCase() === code.toLowerCase())) {
      return HttpResponse.json(
        {
          success: false,
          statusCode: 409,
          error: { code: 'DUPLICATE_ENTITY', message: `Region with code '${code}' already exists` },
        },
        { status: 409 }
      )
    }

    const newRegion: MockRegionRecord = {
      id: `reg-${Date.now()}`,
      name,
      code,
      isActive: body.isActive ?? true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    inMemoryRegions.unshift(newRegion)

    return HttpResponse.json(
      {
        success: true,
        statusCode: 201,
        message: 'Region created successfully.',
        data: newRegion,
      },
      { status: 201 }
    )
  }),

  http.post('/api/v1/staff/regions', async ({ request }) => {
    const body = (await request.json()) as { name?: string; code?: string; isActive?: boolean }
    const name = body.name?.trim() || ''
    const code = body.code?.trim().toUpperCase() || ''

    if (inMemoryRegions.some((r) => r.name.toLowerCase() === name.toLowerCase())) {
      return HttpResponse.json(
        {
          success: false,
          statusCode: 409,
          error: { code: 'DUPLICATE_ENTITY', message: `Region with name '${name}' already exists` },
        },
        { status: 409 }
      )
    }

    if (inMemoryRegions.some((r) => r.code.toLowerCase() === code.toLowerCase())) {
      return HttpResponse.json(
        {
          success: false,
          statusCode: 409,
          error: { code: 'DUPLICATE_ENTITY', message: `Region with code '${code}' already exists` },
        },
        { status: 409 }
      )
    }

    const newRegion: MockRegionRecord = {
      id: `reg-${Date.now()}`,
      name,
      code,
      isActive: body.isActive ?? true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    inMemoryRegions.unshift(newRegion)

    return HttpResponse.json(
      {
        success: true,
        statusCode: 201,
        message: 'Region created successfully.',
        data: newRegion,
      },
      { status: 201 }
    )
  }),

  http.patch('/api/v1/staff/regions/:id', async ({ params, request }) => {
    const region = inMemoryRegions.find((r) => r.id === params.id)
    if (!region) {
      return HttpResponse.json(
        {
          success: false,
          statusCode: 404,
          error: { code: 'NOT_FOUND', message: 'Region not found' },
        },
        { status: 404 }
      )
    }
    const body = (await request.json()) as { name?: string; code?: string; isActive?: boolean }
    if (body.name !== undefined) region.name = body.name.trim()
    if (body.code !== undefined) region.code = body.code.trim().toUpperCase()
    if (body.isActive !== undefined) region.isActive = body.isActive
    region.updatedAt = new Date().toISOString()

    return HttpResponse.json({
      success: true,
      statusCode: 200,
      message: 'Region updated successfully.',
      data: region,
    })
  }),

  http.patch('/api/v1/staff/regions/:id', async ({ params, request }) => {
    const region = inMemoryRegions.find((r) => r.id === params.id)
    if (!region) {
      return HttpResponse.json(
        {
          success: false,
          statusCode: 404,
          error: { code: 'NOT_FOUND', message: 'Region not found' },
        },
        { status: 404 }
      )
    }
    const body = (await request.json()) as { name?: string; code?: string; isActive?: boolean }
    if (body.name !== undefined) region.name = body.name.trim()
    if (body.code !== undefined) region.code = body.code.trim().toUpperCase()
    if (body.isActive !== undefined) region.isActive = body.isActive
    region.updatedAt = new Date().toISOString()

    return HttpResponse.json({
      success: true,
      statusCode: 200,
      message: 'Region updated successfully.',
      data: region,
    })
  }),

  http.put('/api/v1/staff/regions/:id', async ({ params, request }) => {
    const region = inMemoryRegions.find((r) => r.id === params.id)
    if (!region) {
      return HttpResponse.json(
        {
          success: false,
          statusCode: 404,
          error: { code: 'NOT_FOUND', message: 'Region not found' },
        },
        { status: 404 }
      )
    }
    const body = (await request.json()) as { name?: string; code?: string; isActive?: boolean }
    if (body.name !== undefined) region.name = body.name.trim()
    if (body.code !== undefined) region.code = body.code.trim().toUpperCase()
    if (body.isActive !== undefined) region.isActive = body.isActive
    region.updatedAt = new Date().toISOString()

    return HttpResponse.json({
      success: true,
      statusCode: 200,
      message: 'Region updated successfully.',
      data: region,
    })
  }),

  http.put('/api/v1/staff/regions/:id', async ({ params, request }) => {
    const region = inMemoryRegions.find((r) => r.id === params.id)
    if (!region) {
      return HttpResponse.json(
        {
          success: false,
          statusCode: 404,
          error: { code: 'NOT_FOUND', message: 'Region not found' },
        },
        { status: 404 }
      )
    }
    const body = (await request.json()) as { name?: string; code?: string; isActive?: boolean }
    if (body.name !== undefined) region.name = body.name.trim()
    if (body.code !== undefined) region.code = body.code.trim().toUpperCase()
    if (body.isActive !== undefined) region.isActive = body.isActive
    region.updatedAt = new Date().toISOString()

    return HttpResponse.json({
      success: true,
      statusCode: 200,
      message: 'Region updated successfully.',
      data: region,
    })
  }),

  // --- STAFF NOTIFICATIONS ---
  http.get(NOTIFICATION_ENDPOINTS.BASE, ({ request }) => {
    const url = new URL(request.url)
    const isUnreadOnly = url.searchParams.get('isMarkAsRead') === 'false'
    const isReadOnly = url.searchParams.get('isMarkAsRead') === 'true'

    let filtered = [...inMemoryAdminNotifications]
    if (isUnreadOnly) {
      filtered = filtered.filter((n) => !n.isMarkAsRead && !n.isRead)
    } else if (isReadOnly) {
      filtered = filtered.filter((n) => n.isMarkAsRead || n.isRead)
    }

    const unreadCount = inMemoryAdminNotifications.filter((n) => !n.isMarkAsRead && !n.isRead).length

    return HttpResponse.json({
      status: 'success',
      data: {
        notifications: filtered,
        totalCount: inMemoryAdminNotifications.length,
        unreadCount,
        page: 1,
        limit: 20,
        hasMore: false,
      },
    })
  }),

  http.get(NOTIFICATION_ENDPOINTS.UNREAD, () => {
    const unread = inMemoryAdminNotifications.filter((n) => !n.isMarkAsRead && !n.isRead)
    return HttpResponse.json({
      status: 'success',
      data: {
        notifications: unread,
        totalCount: unread.length,
        unreadCount: unread.length,
        page: 1,
        limit: 20,
        hasMore: false,
      },
    })
  }),

  http.get(NOTIFICATION_ENDPOINTS.READ, () => {
    const read = inMemoryAdminNotifications.filter((n) => n.isMarkAsRead || n.isRead)
    const unreadCount = inMemoryAdminNotifications.filter((n) => !n.isMarkAsRead && !n.isRead).length
    return HttpResponse.json({
      status: 'success',
      data: {
        notifications: read,
        totalCount: read.length,
        unreadCount,
        page: 1,
        limit: 20,
        hasMore: false,
      },
    })
  }),

  http.patch('/api/v1/staff/notifications/mark-all-read', () => {
    const now = new Date().toISOString()
    let count = 0
    inMemoryAdminNotifications = inMemoryAdminNotifications.map((n) => {
      if (!n.isMarkAsRead && !n.isRead) {
        count++
        return { ...n, isMarkAsRead: true, isRead: true, readAt: now }
      }
      return n
    })

    return HttpResponse.json({
      status: 'success',
      data: { affectedCount: count },
    })
  }),

  http.patch('/api/v1/staff/notifications/:id/read', ({ params }) => {
    const { id } = params
    const notif = inMemoryAdminNotifications.find((n) => n.id === id)
    const now = new Date().toISOString()
    if (notif) {
      notif.isMarkAsRead = true
      notif.isRead = true
      notif.readAt = now
    }

    return HttpResponse.json({
      status: 'success',
      data: {
        id,
        isMarkAsRead: true,
        readAt: now,
      },
    })
  }),

  // Universal Maker-Checker Approvals (Workstream 1: FR-102, FR-103, FR-1202)
  http.post(APPROVALS_ENDPOINTS.BASE, async ({ request }) => {
    const body = (await request.json()) as {
      requestType: MockApprovalRecord['requestType']
      targetType: string
      targetId: string
      payloadJson: Record<string, unknown>
    }

    const newApproval: MockApprovalRecord = {
      id: `appr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      requestType: body.requestType || 'GENERAL',
      targetType: body.targetType || 'GENERAL',
      targetId: body.targetId || `TRG-${Date.now()}`,
      requestedById: currentActiveAdmin?.id || 'admin-creator-1',
      reviewedById: null,
      status: 'PENDING',
      payloadJson: body.payloadJson || {},
      rejectionReason: null,
      reviewedAt: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    inMemoryApprovals.unshift(newApproval)

    return HttpResponse.json(
      {
        status: 'success',
        data: newApproval,
        message: 'Approval request submitted successfully.',
      },
      { status: 201 }
    )
  }),

  http.get(APPROVALS_ENDPOINTS.BASE, ({ request }) => {
    const url = new URL(request.url)
    const status = url.searchParams.get('status')
    const page = Number(url.searchParams.get('page') || '1')
    const limit = Number(url.searchParams.get('limit') || '10')

    let filtered = inMemoryApprovals
    if (status) {
      filtered = filtered.filter((item) => item.status === status)
    }

    const startIndex = (page - 1) * limit
    const paginated = filtered.slice(startIndex, startIndex + limit)

    return HttpResponse.json({
      status: 'success',
      data: {
        items: paginated,
        page,
        limit,
        total: filtered.length,
      },
      message: 'Approval requests retrieved successfully.',
    })
  }),

  http.get('/api/v1/staff/approvals/:id', ({ params }) => {
    const item = inMemoryApprovals.find((a) => a.id === params.id)
    if (!item) {
      return HttpResponse.json(
        { status: 'error', message: 'Approval request not found', statusCode: 404 },
        { status: 404 }
      )
    }
    return HttpResponse.json({
      status: 'success',
      data: item,
      message: 'Approval request retrieved successfully.',
    })
  }),

  http.post('/api/v1/staff/approvals/:id/decide', async ({ params, request }) => {
    const item = inMemoryApprovals.find((a) => a.id === params.id)
    if (!item) {
      return HttpResponse.json(
        { status: 'error', message: 'Approval request not found', statusCode: 404 },
        { status: 404 }
      )
    }

    if (item.status !== 'PENDING') {
      return HttpResponse.json(
        {
          status: 'error',
          message: `Approval request is already resolved with status ${item.status}`,
          statusCode: 400,
        },
        { status: 400 }
      )
    }

    const body = (await request.json()) as { decision: 'APPROVE' | 'REJECT'; rejectionReason?: string }

    if (body.decision === 'REJECT' && (!body.rejectionReason || !body.rejectionReason.trim())) {
      return HttpResponse.json(
        {
          status: 'error',
          message: 'Rejection reason is mandatory when rejecting an approval request',
          statusCode: 400,
        },
        { status: 400 }
      )
    }

    item.status = body.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED'
    item.rejectionReason = body.rejectionReason || null
    item.reviewedAt = new Date().toISOString()
    item.updatedAt = new Date().toISOString()

    return HttpResponse.json({
      status: 'success',
      data: item,
      message: 'Approval decision recorded successfully.',
    })
  }),

  // ==============================================================================
  // B2C Packages & Trips Handlers (FR-805, FR-806, FR-807, FR-1201)
  // ==============================================================================
  http.get('/api/v1/staff/b2c/packages', ({ request }) => {
    const url = new URL(request.url)
    const includeInactive = url.searchParams.get('includeInactive') === 'true'
    const pkgs = includeInactive
      ? inMemoryB2CPackages
      : inMemoryB2CPackages.filter((p) => p.isActive)
    return HttpResponse.json({
      success: true,
      data: pkgs,
    })
  }),

  http.post('/api/v1/staff/b2c/packages', async ({ request }) => {
    const body = (await request.json()) as CreateB2CPackageInput
    const newPkg = {
      id: `pkg-${Date.now()}`,
      name: body.name,
      description: body.description ?? null,
      fixedPrice: Number(body.fixedPrice),
      includedKm: Number(body.includedKm),
      extraKmRate: Number(body.extraKmRate),
      includedWaitingMinutes: body.includedWaitingMinutes ?? null,
      excessWaitingRatePerMin: body.excessWaitingRatePerMin ?? null,
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    inMemoryB2CPackages.push(newPkg)
    return HttpResponse.json(
      {
        success: true,
        message: 'B2C package created successfully',
        data: newPkg,
      },
      { status: 201 }
    )
  }),

  http.put('/api/v1/staff/b2c/packages/:id', async ({ params, request }) => {
    const id = params.id as string
    const body = (await request.json()) as UpdateB2CPackageInput
    const idx = inMemoryB2CPackages.findIndex((p) => p.id === id)
    if (idx === -1) {
      return HttpResponse.json({ success: false, message: 'Package not found' }, { status: 404 })
    }
    const updated = {
      ...inMemoryB2CPackages[idx],
      ...body,
      updatedAt: new Date().toISOString(),
    }
    inMemoryB2CPackages[idx] = updated
    return HttpResponse.json({
      success: true,
      message: 'B2C package updated successfully',
      data: updated,
    })
  }),

  http.post('/api/v1/staff/b2c/trips', async ({ request }) => {
    const body = (await request.json()) as CreateB2CTripInput
    const tripId = `b2c-trip-${Date.now()}`
    const tripCode = `B2C-${Date.now().toString().slice(-6)}-101`
    const otp = '7890'
    const trackingToken = `token-${tripId}`

    inMemoryB2COtpMap[tripId] = { otp, trackingToken }

    const pkg = inMemoryB2CPackages.find((p) => p.id === body.packageId) || null

    const newTrip: Trip = {
      id: tripId,
      tripCode,
      clientName: `${body.customerName} (Retail)`,
      contactPersonName: body.customerName,
      contactPersonPhone: body.customerPhone,
      pickupAddress: body.pickupAddress,
      pickupLatitude: 9.9816,
      pickupLongitude: 76.2755,
      dropAddress: body.dropAddress || body.pickupAddress,
      dropLatitude: 10.0104,
      dropLongitude: 76.3639,
      scheduledDatetime: body.scheduledAt || new Date().toISOString(),
      vehicleType: 'Car',
      tripAmount: pkg ? pkg.fixedPrice : 500,
      driverSplitPercent: 70,
      driverShareAmount: pkg ? Math.round(pkg.fixedPrice * 0.7) : 350,
      companyShareAmount: pkg ? Math.round(pkg.fixedPrice * 0.3) : 150,
      status: 'ASSIGNED',
      otpCode: otp,
      driverId: body.driverId,
      driverName: 'Rahul K',
      driverPhone: '+919876543210',
      driverVehicleNumber: 'KL-07-CD-1234',
      entityType: 'B2C',
      b2cType: body.tripType || 'ONE_WAY',
      b2cDetail: {
        customerName: body.customerName,
        customerPhone: body.customerPhone,
        customerEmail: body.customerEmail || null,
        extraContactPhone: body.extraContactPhone || null,
        trackingToken,
        customerRating: null,
        customerFeedback: null,
        invoicedAt: null,
        package: pkg,
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    inMemoryTrips.unshift(newTrip)

    return HttpResponse.json(
      {
        success: true,
        message: 'B2C trip booked successfully. Tracking token and SMS OTP dispatched.',
        data: newTrip,
      },
      { status: 201 }
    )
  }),

  http.get('/api/v1/staff/b2c/trips', () => {
    const b2cTrips = inMemoryTrips.filter((t) => t.entityType === 'B2C')
    return HttpResponse.json({
      success: true,
      data: {
        items: b2cTrips,
        total: b2cTrips.length,
        page: 1,
        limit: 20,
      },
    })
  }),

  http.get('/api/v1/staff/b2c/trips/:tripId/otp-link', ({ params }) => {
    const tripId = params.tripId as string
    const trip = inMemoryTrips.find((t) => t.id === tripId)
    const otpEntry = inMemoryB2COtpMap[tripId] || { otp: '4829', trackingToken: `token-${tripId}` }

    return HttpResponse.json({
      success: true,
      data: {
        tripId,
        tripCode: trip?.tripCode || 'B2C-1001',
        status: trip?.status || 'ASSIGNED',
        tripType: trip?.b2cType || 'ONE_WAY',
        customerName: trip?.b2cDetail?.customerName || trip?.contactPersonName || 'Customer',
        customerPhone: trip?.b2cDetail?.customerPhone || trip?.contactPersonPhone || '+919876543210',
        trackingToken: otpEntry.trackingToken,
        trackingUrl: `https://track.hired.com/t/${otpEntry.trackingToken}`,
        otp: otpEntry.otp,
      },
    })
  }),

  http.post('/api/v1/staff/b2c/trips/:tripId/invoice', ({ params }) => {
    const tripId = params.tripId as string
    const trip = inMemoryTrips.find((t) => t.id === tripId)
    const pkg = trip?.b2cDetail?.package || inMemoryB2CPackages[0]

    const basePrice = pkg ? pkg.fixedPrice : 800
    const includedKm = pkg ? pkg.includedKm : 40
    const extraKmRate = pkg ? pkg.extraKmRate : 20
    const actualKm = 52
    const extraKm = Math.max(0, actualKm - includedKm)
    const extraKmAmount = extraKm * extraKmRate
    const totalAmount = basePrice + extraKmAmount
    const taxAmount = Number((totalAmount * 0.18).toFixed(2))
    const netPayable = Number((totalAmount + taxAmount).toFixed(2))
    const invoicedAt = new Date().toISOString()

    if (trip && trip.b2cDetail) {
      trip.b2cDetail.invoicedAt = invoicedAt
    }

    return HttpResponse.json({
      success: true,
      message: 'B2C invoice generated successfully',
      data: {
        invoiceNumber: `INV-B2C-${trip?.tripCode || 'TRP-101'}`,
        tripId,
        tripCode: trip?.tripCode || 'TRP-101',
        customerName: trip?.b2cDetail?.customerName || trip?.contactPersonName || 'Customer',
        customerPhone: trip?.b2cDetail?.customerPhone || trip?.contactPersonPhone || '+919876543210',
        packageName: pkg ? pkg.name : 'Standard Retail Package',
        basePrice,
        includedKm,
        actualKm,
        extraKm,
        extraKmRate,
        extraKmAmount,
        totalAmount,
        taxAmount,
        netPayable,
        invoicedAt,
      },
    })
  }),

  // Odometer & Distance Variance Review Desk (Workstream 4: FR-601-610, FR-904)
  http.get('/api/v1/staff/odometer/discrepancies', ({ request }) => {
    const url = new URL(request.url)
    const isHeld = url.searchParams.get('isDiscrepancyHeld')
    const page = Number(url.searchParams.get('page') || '1')
    const limit = Number(url.searchParams.get('limit') || '20')

    let filtered = inMemoryOdometer
    if (isHeld !== null) {
      const boolVal = isHeld === 'true'
      filtered = filtered.filter((item: MockOdometerRecord) => item.isDiscrepancyHeld === boolVal)
    }

    const startIndex = (page - 1) * limit
    const paginated = filtered.slice(startIndex, startIndex + limit)

    return HttpResponse.json({
      success: true,
      data: {
        items: paginated,
        total: filtered.length,
        page,
        limit,
      },
    })
  }),

  http.get('/api/v1/staff/odometer/:tripId', ({ params }) => {
    const record = inMemoryOdometer.find((o: MockOdometerRecord) => o.tripId === params.tripId)
    if (!record) {
      return HttpResponse.json(
        { success: false, message: 'Odometer verification not found', statusCode: 404 },
        { status: 404 }
      )
    }
    return HttpResponse.json({
      success: true,
      data: record,
    })
  }),

  http.post('/api/v1/staff/odometer/:tripId/resolve', async ({ params, request }) => {
    const record = inMemoryOdometer.find((o: MockOdometerRecord) => o.tripId === params.tripId)
    if (!record) {
      return HttpResponse.json(
        { success: false, message: 'Odometer verification not found', statusCode: 404 },
        { status: 404 }
      )
    }

    const body = (await request.json()) as {
      action: 'ACCEPT' | 'ADJUST'
      resolutionNotes: string
      adjustedDistanceKm?: number
    }

    if (!body.resolutionNotes || body.resolutionNotes.trim().length < 5) {
      return HttpResponse.json(
        {
          success: false,
          message: 'Resolution notes are required and must be at least 5 characters',
          statusCode: 400,
        },
        { status: 400 }
      )
    }

    if (body.action === 'ADJUST' && (!body.adjustedDistanceKm || body.adjustedDistanceKm <= 0)) {
      return HttpResponse.json(
        {
          success: false,
          message: 'adjustedDistanceKm must be positive when action is ADJUST',
          statusCode: 400,
        },
        { status: 400 }
      )
    }

    record.isDiscrepancyHeld = false
    record.resolutionNote = body.resolutionNotes
    record.resolvedAt = new Date().toISOString()
    record.resolvedById = currentActiveAdmin?.id || 'admin-test-resolver'
    if (body.action === 'ADJUST' && body.adjustedDistanceKm) {
      record.odometerDistanceKm = body.adjustedDistanceKm
    }
    record.updatedAt = new Date().toISOString()

    return HttpResponse.json({
      success: true,
      message: 'Odometer discrepancy resolved and payout status released',
      data: record,
    })
  }),

  // Phase 2 Role-Based Operations Dashboard endpoints
  http.get('*/api/v1/staff/dashboard/overview', ({ request }) => {
    const url = new URL(request.url)
    const date = url.searchParams.get('date') || '2026-11-27'
    const regionId = url.searchParams.get('regionId')
    return HttpResponse.json({
      success: true,
      data: {
        date,
        generatedAt: '2026-11-27T10:00:00.000Z',
        role: 'SUPER_ADMIN',
        canViewPrices: true,
        regionScope: {
          mode: regionId ? 'SCOPED' : 'ALL',
          activeRegionId: regionId || null,
          assignedRegionIds: [],
        },
        summary: {
          operations: {
            todaysOrders: 14,
            activeTrips: 6,
            delayedTrips: 2,
            availableDrivers: 18,
            pendingOrders: 3,
            heldCreditOrders: 1,
            completedTripsToday: 5,
          },
          hr: {
            driverLeads: 9,
            pendingDocVerification: 4,
            underReviewLeads: 5,
            availableDrivers: 18,
            pendingLeaveRequests: 3,
          },
          finance: {
            pendingStatements: 2,
            payoutsHeldCount: 3,
            creditWarningCompanies: 2,
            creditExceededCompanies: 1,
            unbilledB2cTrips: 4,
            totalCreditExposure: 125000,
          },
          governance: {
            pendingApprovals: 5,
            overdueEscalations: 1,
            pendingBackdatedReviews: 2,
          },
        },
      },
    })
  }),

  http.get('*/api/v1/staff/dashboard/alerts', ({ request }) => {
    const url = new URL(request.url)
    const date = url.searchParams.get('date') || '2026-11-27'
    return HttpResponse.json({
      success: true,
      data: {
        date,
        generatedAt: '2026-11-27T10:00:00.000Z',
        totalAlerts: 10,
        items: [
          {
            id: 'delayed-trips',
            type: 'DELAYED_TRIPS',
            severity: 'critical',
            category: 'operations',
            title: 'Delayed Trips',
            description: '2 active trips past schedule or with active ETA concerns',
            count: 2,
            route: '/trips?delayed=true',
          },
          {
            id: 'odometer-discrepancies',
            type: 'ODOMETER_DISCREPANCIES',
            severity: 'critical',
            category: 'operations',
            title: 'Odometer / GPS Discrepancies',
            description: '3 trips held for distance discrepancy review',
            count: 3,
            route: '/trips?discrepancy=true',
          },
          {
            id: 'pending-approvals',
            type: 'PENDING_APPROVALS',
            severity: 'warning',
            category: 'governance',
            title: 'Pending Maker-Checker Approvals',
            description: '5 price chart, credit limit, or payout requests awaiting review',
            count: 5,
            route: 'approvals:drawer',
          },
        ],
      },
    })
  }),

  http.get('*/api/v1/staff/dashboard/trips', ({ request }) => {
    const url = new URL(request.url)
    const date = url.searchParams.get('date') || '2026-11-27'
    const includeCompleted = url.searchParams.get('includeCompleted') === 'true'
    const entityType = url.searchParams.get('entityType')

    const allTrips = [
      {
        id: 'trip-active-1',
        code: 'TRP-2026-101',
        entityType: 'B2B',
        category: 'DELIVERY',
        b2cType: null,
        companyName: 'Acme Motors',
        driverName: 'Ramesh Kumar',
        driverCode: 'DRV-01',
        pickupAddress: 'Noida Yard',
        dropAddress: 'Gurugram Hub',
        pickupRegionId: '11111111-1111-4111-8111-111111111111',
        pickupRegionName: 'NCR',
        scheduledAt: '2026-11-27T04:00:00.000Z',
        etaMinutes: 45,
        status: 'ONGOING',
        isDelayed: true,
        hasOpenConcern: true,
        isBackdated: false,
        manualEvidence: false,
        distanceVerificationStatus: 'DISCREPANCY_HELD',
        discrepancyPercent: 14.5,
        evidenceReviewStatus: 'HELD_FOR_REVIEW',
        payoutHoldStatus: 'PENDING_REVIEW',
        tripAmount: 2450,
      },
      {
        id: 'trip-closed-1',
        code: 'TRP-2026-102',
        entityType: 'B2C',
        category: 'B2C',
        b2cType: 'ONE_WAY',
        companyName: 'Priya Sharma',
        driverName: 'Suresh Singh',
        driverCode: 'DRV-02',
        pickupAddress: 'Indiranagar',
        dropAddress: 'BLR Airport',
        pickupRegionId: '22222222-2222-4222-8222-222222222222',
        pickupRegionName: 'Bengaluru',
        scheduledAt: '2026-11-27T02:30:00.000Z',
        etaMinutes: 35,
        status: 'CLOSED',
        isDelayed: false,
        hasOpenConcern: false,
        isBackdated: false,
        manualEvidence: false,
        distanceVerificationStatus: 'CLEAN',
        discrepancyPercent: 1.2,
        evidenceReviewStatus: 'COMPLETE',
        payoutHoldStatus: 'NONE',
        tripAmount: 950,
      },
    ]

    const filtered = allTrips.filter((t) => {
      if (!includeCompleted && t.status === 'CLOSED') return false
      if (entityType && t.entityType !== entityType) return false
      return true
    })

    return HttpResponse.json({
      success: true,
      data: {
        date,
        includeCompleted,
        page: 1,
        limit: 20,
        total: filtered.length,
        totalPages: filtered.length > 0 ? 1 : 0,
        items: filtered,
      },
    })
  }),

  http.get('*/api/v1/staff/dashboard/driver-availability', ({ request }) => {
    const url = new URL(request.url)
    const date = url.searchParams.get('date') || '2026-11-27'
    return HttpResponse.json({
      success: true,
      data: {
        date,
        generatedAt: '2026-11-27T10:00:00.000Z',
        totalActiveDrivers: 30,
        available: 18,
        unavailable: 4,
        notMarked: 8,
        pendingLeaveRequests: 3,
        escalatedLeaveRequests: 1,
      },
    })
  }),
]


