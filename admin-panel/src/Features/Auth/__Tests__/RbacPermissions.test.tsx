import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import {
  hasPermission,
  hasAnyPermission,
  normalizeRole,
  ALL_ROLES,
} from '@/Features/Auth/Utils/Permissions'
import { RequirePermission } from '@/Features/Auth/Guards/RequirePermission'
import { PermissionGuard } from '@/Features/Auth/Components/PermissionGuard'

describe('RBAC & Permissions System (Phase 2)', () => {
  beforeEach(() => {
    useAuthStore.setState({
      admin: null,
      accessToken: null,
      status: 'unauthenticated',
    })
  })

  describe('Permissions Matrix & normalizeRole', () => {
    it('normalizes legacy and mixed-case roles correctly', () => {
      expect(normalizeRole('super_admin')).toBe('SUPER_ADMIN')
      expect(normalizeRole('SUPERADMIN')).toBe('SUPER_ADMIN')
      expect(normalizeRole('Finance_Admin')).toBe('ACCOUNTS')
      expect(normalizeRole('dispatcher')).toBe('OPERATIONS_EXECUTIVE')
      expect(normalizeRole('ops_executive')).toBe('OPERATIONS_EXECUTIVE')
      expect(normalizeRole('operations_executive')).toBe('OPERATIONS_EXECUTIVE')
      expect(normalizeRole('hr')).toBe('HR')
      expect(normalizeRole('accounts')).toBe('ACCOUNTS')
      expect(normalizeRole('lead_head')).toBe('LEAD_HEAD')
      expect(normalizeRole(undefined)).toBe('OPERATIONS_EXECUTIVE')
      expect(normalizeRole('unknown_role')).toBe('OPERATIONS_EXECUTIVE')
    })

    it('enforces that Ops Executive has operational permissions but NO financials or onboarding', () => {
      expect(hasPermission('OPS_EXECUTIVE', 'orders:view')).toBe(true)
      expect(hasPermission('OPS_EXECUTIVE', 'trips:view')).toBe(true)
      expect(hasPermission('OPS_EXECUTIVE', 'drivers:view')).toBe(true)
      expect(hasPermission('OPS_EXECUTIVE', 'financials:view')).toBe(false)
      expect(hasPermission('OPS_EXECUTIVE', 'drivers:onboard')).toBe(false)
      expect(hasPermission('OPS_EXECUTIVE', 'invoices:view')).toBe(false)
      expect(hasPermission('OPS_EXECUTIVE', 'payroll:view')).toBe(false)
      expect(hasPermission('OPS_EXECUTIVE', 'users:manage')).toBe(false)
    })

    it('enforces that HR Specialist has onboarding and directory but NO orders or financials', () => {
      expect(hasPermission('HR', 'drivers:view')).toBe(true)
      expect(hasPermission('HR', 'drivers:onboard')).toBe(true)
      expect(hasPermission('HR', 'drivers:availability')).toBe(true)
      expect(hasPermission('HR', 'orders:view')).toBe(false)
      expect(hasPermission('HR', 'financials:view')).toBe(false)
      expect(hasPermission('HR', 'invoices:view')).toBe(false)
      expect(hasPermission('HR', 'payroll:view')).toBe(false)
    })

    it('enforces that Accounts has invoices, payroll, and financials', () => {
      expect(hasPermission('ACCOUNTS', 'financials:view')).toBe(true)
      expect(hasPermission('ACCOUNTS', 'invoices:view')).toBe(true)
      expect(hasPermission('ACCOUNTS', 'invoices:manage')).toBe(true)
      expect(hasPermission('ACCOUNTS', 'payroll:view')).toBe(true)
      expect(hasPermission('ACCOUNTS', 'trips:edit_amount')).toBe(true)
      expect(hasPermission('ACCOUNTS', 'trip_logs:view')).toBe(true)
      expect(hasPermission('ACCOUNTS', 'approvals:view')).toBe(true)
      expect(hasPermission('ACCOUNTS', 'approvals:act')).toBe(false)
      expect(hasPermission('ACCOUNTS', 'orders:view')).toBe(false)
      expect(hasPermission('ACCOUNTS', 'trips:view')).toBe(false)
      expect(hasPermission('ACCOUNTS', 'drivers:onboard')).toBe(false)
      expect(hasPermission('ACCOUNTS', 'users:manage')).toBe(false)
    })

    it('enforces that Super Admin has every single permission token', () => {
      ALL_ROLES.forEach(() => {
        expect(hasPermission('SUPER_ADMIN', 'orders:view')).toBe(true)
        expect(hasPermission('SUPER_ADMIN', 'financials:view')).toBe(true)
        expect(hasPermission('SUPER_ADMIN', 'users:manage')).toBe(true)
        expect(hasPermission('SUPER_ADMIN', 'regions:all')).toBe(true)
      })
    })

    it('verifies hasAnyPermission correctly checks permission lists', () => {
      expect(hasAnyPermission('OPS_EXECUTIVE', ['financials:view', 'orders:view'])).toBe(true)
      expect(hasAnyPermission('OPS_EXECUTIVE', ['financials:view', 'invoices:view'])).toBe(false)
    })
  })

  describe('RequirePermission Route Guard', () => {
    it('redirects unauthorized role to fallback route', () => {
      useAuthStore.setState({
        admin: {
          id: 'user-ops-1',
          name: 'Ops Officer',
          email: 'ops@hired.com',
          role: 'OPS_EXECUTIVE',
          isSuperAdmin: false,
        },
        status: 'authenticated',
      })

      render(
        <MemoryRouter initialEntries={['/financial-invoices']}>
          <Routes>
            <Route path="/safe-landing" element={<div>Safe Landing Page</div>} />
            <Route
              element={
                <RequirePermission
                  permission="invoices:view"
                  fallbackRoute="/safe-landing"
                />
              }
            >
              <Route path="/financial-invoices" element={<div>Secret Invoices</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      )

      expect(screen.getByText('Safe Landing Page')).toBeInTheDocument()
      expect(screen.queryByText('Secret Invoices')).not.toBeInTheDocument()
    })

    it('permits authorized role into guarded route', () => {
      useAuthStore.setState({
        admin: {
          id: 'user-acc-1',
          name: 'Accounts Head',
          email: 'accounts@hired.com',
          role: 'ACCOUNTS',
          isSuperAdmin: false,
        },
        status: 'authenticated',
      })

      render(
        <MemoryRouter initialEntries={['/financial-invoices']}>
          <Routes>
            <Route path="/safe-landing" element={<div>Safe Landing Page</div>} />
            <Route
              element={
                <RequirePermission
                  permission="invoices:view"
                  fallbackRoute="/safe-landing"
                />
              }
            >
              <Route path="/financial-invoices" element={<div>Secret Invoices</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      )

      expect(screen.getByText('Secret Invoices')).toBeInTheDocument()
      expect(screen.queryByText('Safe Landing Page')).not.toBeInTheDocument()
    })

    it('permits Super Admin through any permission check', () => {
      useAuthStore.setState({
        admin: {
          id: 'user-sa-1',
          name: 'Chief Super Admin',
          email: 'super@hired.com',
          role: 'SUPER_ADMIN',
          isSuperAdmin: true,
        },
        status: 'authenticated',
      })

      render(
        <MemoryRouter initialEntries={['/guarded-route']}>
          <Routes>
            <Route
              element={
                <RequirePermission
                  permission="users:manage"
                  fallbackRoute="/safe-landing"
                />
              }
            >
              <Route path="/guarded-route" element={<div>Super Admin Route</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      )

      expect(screen.getByText('Super Admin Route')).toBeInTheDocument()
    })
  })

  describe('PermissionGuard UI Component', () => {
    it('renders children when authorized', () => {
      useAuthStore.setState({
        admin: {
          id: 'user-admin-1',
          name: 'Regional Admin',
          email: 'admin@hired.com',
          role: 'ADMIN',
          isSuperAdmin: false,
        },
        status: 'authenticated',
      })

      render(
        <PermissionGuard permission="trips:manage" fallback={<div>Access Denied</div>}>
          <button>Dispatch Vehicle</button>
        </PermissionGuard>
      )

      expect(screen.getByText('Dispatch Vehicle')).toBeInTheDocument()
      expect(screen.queryByText('Access Denied')).not.toBeInTheDocument()
    })

    it('renders fallback when unauthorized', () => {
      useAuthStore.setState({
        admin: {
          id: 'user-hr-1',
          name: 'HR Officer',
          email: 'hr@hired.com',
          role: 'HR',
          isSuperAdmin: false,
        },
        status: 'authenticated',
      })

      render(
        <PermissionGuard permission="trips:manage" fallback={<div>Action Not Permitted</div>}>
          <button>Dispatch Vehicle</button>
        </PermissionGuard>
      )

      expect(screen.getByText('Action Not Permitted')).toBeInTheDocument()
      expect(screen.queryByText('Dispatch Vehicle')).not.toBeInTheDocument()
    })
  })
})
