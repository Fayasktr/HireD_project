import { http, HttpResponse } from 'msw'
import { AUTH_ENDPOINTS } from '@/Features/Auth/Api/Endpoints'
import { ADMIN_ENDPOINTS } from '@/Features/AdminManagement/Api/Endpoints'
import { COMPANY_ENDPOINTS } from '@/Features/B2B/Api/Endpoints'
import { DRIVER_ENDPOINTS } from '@/Features/Drivers/Api/DriverEndpoints'
import { REFERENCE_ONBOARDING_DRIVERS, REFERENCE_ROSTER_DRIVERS } from '@/Features/Drivers/Api/ReferenceDrivers'
import { isVehicleTypeMatching } from '@/Features/Trips/Utils/DriverEligibility'
import { resetLocalOrders } from '@/Features/Orders/Api/OrderApi'
import type { Driver } from '@/Features/Drivers/Types'
import type { Company, UpdateCompanyPayload, UpdateCompanyStatusPayload, ScheduleCommissionPayload } from '@/Features/B2B/Types'

export interface MockAdminRecord {
  id: string
  email: string
  name: string
  fullName: string
  phone?: string
  role: string
  isSuperAdmin: boolean
  isActive: boolean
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
let currentActiveAdmin: MockAdminRecord | null = null

export function resetTestDatabase(): void {
  inMemoryAdmins = JSON.parse(JSON.stringify(INITIAL_ADMINS))
  inMemoryCompanies = JSON.parse(JSON.stringify(INITIAL_COMPANIES))
  inMemoryOnboardingDrivers = JSON.parse(JSON.stringify(REFERENCE_ONBOARDING_DRIVERS))
  inMemoryRosterDrivers = JSON.parse(JSON.stringify(REFERENCE_ROSTER_DRIVERS))
  currentActiveAdmin = null
  resetLocalOrders()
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

export function getInMemoryCompanies(): Company[] {
  return inMemoryCompanies
}

export function isPasswordStrong(pw: string): boolean {
  if (!pw || pw.length < 8) return false
  const hasNumber = /[0-9]/.test(pw)
  const hasSymbol = /[^A-Za-z0-9]/.test(pw)
  return hasNumber && hasSymbol
}

export const handlers = [
  // --- ORDERS DESK FALLBACKS (Handled via local simulated order store in tests) ---
  http.all('/api/v1/admin/orders*', () => {
    return HttpResponse.json({ status: 'error', message: 'In-memory desk mock fallback' }, { status: 404 })
  }),
  http.all('/api/v1/admin/trips*', () => {
    return HttpResponse.json({ status: 'error', message: 'In-memory desk mock fallback' }, { status: 404 })
  }),

  // --- DRIVER FLEET ROSTER ---
  http.get(DRIVER_ENDPOINTS.ROSTER, ({ request }) => {
    const url = new URL(request.url)
    const search = url.searchParams.get('search')?.toLowerCase().trim() || ''
    const status = url.searchParams.get('status')?.toUpperCase().trim() || ''
    const vehicleType = url.searchParams.get('vehicleType')?.toUpperCase().trim() || ''
    const page = parseInt(url.searchParams.get('page') || '1', 10)
    const limit = parseInt(url.searchParams.get('limit') || '10', 10)

    let filtered = [...inMemoryRosterDrivers]
    if (status && status !== 'ALL') {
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
    const page = parseInt(url.searchParams.get('page') || '1', 10)
    const limit = parseInt(url.searchParams.get('limit') || '10', 10)

    let filtered = [...inMemoryOnboardingDrivers]
    if (status && status !== 'ALL') {
      filtered = filtered.filter((d) => d.status === status)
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
        },
      },
    })
  }),

  // --- DRIVER BY ID ---
  http.get('/api/v1/admin/drivers/:id', ({ params }) => {
    const { id } = params
    const driver =
      inMemoryRosterDrivers.find((d) => d.id === id) ||
      inMemoryOnboardingDrivers.find((d) => d.id === id)
    if (!driver) {
      return HttpResponse.json({ status: 'error', message: 'Driver not found' }, { status: 404 })
    }
    return HttpResponse.json({ status: 'success', data: driver })
  }),

  // --- APPROVE DOCUMENT ---
  http.post('/api/v1/admin/driver-onboarding/:driverId/documents/approve', async ({ params, request }) => {
    const { driverId } = params
    const body = (await request.json()) as { documentId?: string; documentType?: string; side?: string }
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
  http.post('/api/v1/admin/driver-onboarding/:driverId/documents/reject', async ({ params, request }) => {
    const { driverId } = params
    const body = (await request.json()) as { documentId?: string; documentType?: string; side?: string; rejectionReason?: string }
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
  http.post('/api/v1/admin/driver-onboarding/:driverId/activate', ({ params }) => {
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
  http.post('/api/v1/admin/drivers/:id/suspend', async ({ params, request }) => {
    const { id } = params
    const body = (await request.json()) as { reason?: string }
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
  http.post('/api/v1/admin/drivers/:id/reactivate', ({ params }) => {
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

  http.get(AUTH_ENDPOINTS.ME, async () => {
    if (!currentActiveAdmin) {
      return HttpResponse.json(
        {
          status: 'error',
          code: 'UNAUTHORIZED',
          message: 'Unauthorized.',
        },
        { status: 401 }
      )
    }

    return HttpResponse.json({
      status: 'success',
      data: {
        user: currentActiveAdmin,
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

  // --- SUPER-ADMIN ADMIN MANAGEMENT ---
  http.get(ADMIN_ENDPOINTS.ADMINS, async ({ request }) => {
    const url = new URL(request.url)
    const search = url.searchParams.get('search')?.toLowerCase().trim() || ''
    const status = url.searchParams.get('status')
    const page = parseInt(url.searchParams.get('page') || '1', 10)
    const limit = parseInt(url.searchParams.get('limit') || '10', 10)

    let filtered = [...inMemoryAdmins]

    if (status === 'ACTIVE') {
      filtered = filtered.filter((a) => a.isActive)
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
    const body = (await request.clone().json()) as { fullName?: string; email?: string; phone?: string }
    const fullName = body?.fullName?.trim() || ''
    const email = body?.email?.toLowerCase().trim() || ''
    const phone = body?.phone?.trim()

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
      name: fullName,
      fullName,
      phone,
      role: 'admin',
      isSuperAdmin: false,
      isActive: true,
      createdAt: new Date().toISOString(),
    }

    inMemoryAdmins.unshift(newAdmin)

    return HttpResponse.json(
      {
        status: 'success',
        data: newAdmin,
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
    }

    const start = (page - 1) * limit
    const paged = filtered.slice(start, start + limit)

    const totalActive = inMemoryCompanies.filter((c) => c.status === 'ACTIVE').length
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
          suspendedCompanies: totalSuspended,
          avgDriverSplit: avgSplit,
        },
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
    const driverSplit = Number(body.driverSplitPercent ?? body.driverSharePct ?? 0)
    const companySplit = Number(body.companySplitPercent ?? body.hiredSharePct ?? 0)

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
      status: 'ACTIVE',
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

  http.patch(`${COMPANY_ENDPOINTS.COMPANIES}/:id/status`, async ({ params, request }) => {
    const { id } = params as { id: string }
    const body = (await request.clone().json()) as UpdateCompanyStatusPayload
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

    const updated: Company = {
      ...inMemoryCompanies[companyIndex],
      status: body.status,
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
  http.all('/api/v1/admin/statements*', () => { return HttpResponse.json({ status: 'error', message: 'Not implemented' }, { status: 404 }); }),
]

