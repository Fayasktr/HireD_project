import { http, HttpResponse } from 'msw'
import { AUTH_ENDPOINTS } from '@/features/auth/api/endpoints'
import { ADMIN_ENDPOINTS } from '@/features/admin-management/api/endpoints'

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

let inMemoryAdmins: MockAdminRecord[] = JSON.parse(JSON.stringify(INITIAL_ADMINS))
let currentActiveAdmin: MockAdminRecord | null = null

export function resetTestDatabase(): void {
  inMemoryAdmins = JSON.parse(JSON.stringify(INITIAL_ADMINS))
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

export function isPasswordStrong(pw: string): boolean {
  if (!pw || pw.length < 8) return false
  const hasNumber = /[0-9]/.test(pw)
  const hasSymbol = /[^A-Za-z0-9]/.test(pw)
  return hasNumber && hasSymbol
}

export const handlers = [
  // --- AUTH ENDPOINTS ---
  http.post(AUTH_ENDPOINTS.LOGIN, async ({ request }) => {
    const body = (await request.json()) as { email?: string; password?: string }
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
    const body = (await request.json()) as { token?: string; newPassword?: string }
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
    const body = (await request.json()) as { currentPassword?: string; newPassword?: string }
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
    const body = (await request.json()) as { fullName?: string; email?: string; phone?: string }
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
    const body = (await request.json()) as { fullName?: string; phone?: string }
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
    const body = (await request.json()) as { isActive?: boolean; deactivationReason?: string }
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
]
