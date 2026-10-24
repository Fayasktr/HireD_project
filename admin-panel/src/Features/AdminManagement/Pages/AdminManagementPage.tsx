import { useState, useEffect } from 'react'
import {
  Users,
  UserCheck,
  UserX,
  Search,
  Plus,
  Edit2,
  KeyRound,
  UserMinus,
  RefreshCw,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { Button, Input, Badge, ConfirmDialog, Alert } from '@/Components/Ui'
import {
  useAdmins,
  useAdminStats,
  useUpdateAdminStatus,
  useResetAdminPassword,
} from '@/Features/AdminManagement/Hooks/UseAdmins'
import { AdminStatCard } from '@/Features/AdminManagement/Components/AdminStatCard'
import { CreateAdminModal } from '@/Features/AdminManagement/Components/CreateAdminModal'
import { EditAdminModal } from '@/Features/AdminManagement/Components/EditAdminModal'
import { DeactivateAdminModal } from '@/Features/AdminManagement/Components/DeactivateAdminModal'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import type { AdminUser } from '@/Features/AdminManagement/Types'
import type { ApiError } from '@/Lib/Http/Errors'

export function AdminManagementPage() {
  const currentAdmin = useAuthStore((state) => state.admin)

  // Filters and pagination state
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL')
  const [page, setPage] = useState(1)
  const limit = 10

  // 300ms Search Debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  // Queries
  const { data, isLoading, isError, error, refetch } = useAdmins({
    search: debouncedSearch || undefined,
    status: statusFilter === 'ALL' ? undefined : statusFilter,
    page,
    limit,
  })

  const stats = useAdminStats()

  // Modal states
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [editingAdmin, setEditingAdmin] = useState<AdminUser | null>(null)
  const [deactivatingAdmin, setDeactivatingAdmin] = useState<AdminUser | null>(null)
  const [reactivatingAdmin, setReactivatingAdmin] = useState<AdminUser | null>(null)
  const [resettingAdmin, setResettingAdmin] = useState<AdminUser | null>(null)

  // Notifications
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  const updateStatusMutation = useUpdateAdminStatus()
  const resetPasswordMutation = useResetAdminPassword()

  function formatDate(isoString?: string) {
    if (!isoString) return '-'
    try {
      const d = new Date(isoString)
      return d.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    } catch {
      return isoString
    }
  }

  function getInitials(name: string) {
    return name
      .split(' ')
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase()
  }

  async function handleConfirmReactivate() {
    if (!reactivatingAdmin) return
    try {
      await updateStatusMutation.mutateAsync({
        id: reactivatingAdmin.id,
        payload: { isActive: true },
      })
      setToastMessage(`${reactivatingAdmin.fullName} has been reactivated.`)
      setReactivatingAdmin(null)
    } catch (err) {
      setToastMessage((err as ApiError).message || 'Failed to reactivate admin.')
    }
  }

  async function handleConfirmResetPassword() {
    if (!resettingAdmin) return
    try {
      const res = await resetPasswordMutation.mutateAsync(resettingAdmin.id)
      setToastMessage(res.message || 'Reset link sent.')
      setResettingAdmin(null)
    } catch (err) {
      setToastMessage((err as ApiError).message || 'Failed to send reset link.')
    }
  }

  const items = data?.items || []
  const total = data?.total || 0
  const totalPages = Math.max(1, Math.ceil(total / limit))

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 font-sans">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">Admin Management</h1>
          <p className="text-sm text-text-muted mt-1">
            Create and manage administrator accounts and platform permissions.
          </p>
        </div>
        <Button
          variant="primary"
          size="md"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => setIsCreateOpen(true)}
        >
          Create Admin
        </Button>
      </div>

      {/* Toast banner */}
      {toastMessage && (
        <Alert variant="info" className="py-2.5 flex items-center justify-between">
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-xs font-semibold underline cursor-pointer ml-4"
          >
            Dismiss
          </button>
        </Alert>
      )}

      {/* 3 Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <AdminStatCard
          label="Total Admins"
          value={stats.total}
          loading={stats.isLoading}
          icon={<Users className="h-5 w-5 text-primary" />}
        />
        <AdminStatCard
          label="Active Admins"
          value={stats.active}
          loading={stats.isLoading}
          icon={<UserCheck className="h-5 w-5 text-success-text" />}
        />
        <AdminStatCard
          label="Inactive Admins"
          value={stats.inactive}
          loading={stats.isLoading}
          icon={<UserX className="h-5 w-5 text-danger-text" />}
        />
      </div>

      {/* Controls Bar: Search & Status Pills Card */}
      <div className="bg-surface rounded-2xl border border-border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
        <div className="w-full sm:w-80">
          <Input
            placeholder="Search by name or email..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            leftIcon={<Search className="h-4 w-4" />}
          />
        </div>

        {/* Status Filter Pills */}
        <div className="flex items-center gap-1.5 p-1 bg-page rounded-xl border border-border">
          {(['ALL', 'ACTIVE', 'INACTIVE'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStatusFilter(st)
                setPage(1)
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer capitalize ${
                statusFilter === st
                  ? 'bg-primary text-white shadow-xs font-bold'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              {st.toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Admin Cards List */}
      {isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-surface rounded-2xl border border-border p-5 sm:p-6 animate-pulse flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-gray-200" />
                <div className="space-y-2">
                  <div className="h-4 w-32 bg-gray-200 rounded" />
                  <div className="h-3 w-48 bg-gray-100 rounded" />
                </div>
              </div>
              <div className="h-4 w-24 bg-gray-200 rounded" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="bg-surface rounded-2xl border border-border p-12 text-center space-y-4">
          <div className="h-12 w-12 rounded-full bg-danger-bg text-danger-text flex items-center justify-center mx-auto">
            <AlertCircle className="h-6 w-6" />
          </div>
          <div>
            <p className="text-base font-bold text-text">Failed to load administrators</p>
            <p className="text-sm text-text-muted mt-1">
              {(error as ApiError)?.message || 'An error occurred while fetching the admin list.'}
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="bg-surface rounded-2xl border border-border p-16 text-center space-y-3">
          <div className="h-12 w-12 rounded-full bg-page text-text-muted flex items-center justify-center mx-auto">
            <Users className="h-6 w-6" />
          </div>
          <p className="text-base font-semibold text-text">No administrators found</p>
          <p className="text-xs text-text-muted max-w-sm mx-auto">
            {debouncedSearch || statusFilter !== 'ALL'
              ? 'Try adjusting your search criteria or clearing your filters.'
              : 'Click "+ Create Admin" to invite your first team member.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4" data-testid="admin-list">
          {items.map((admin) => {
            const isCurrentAdmin = currentAdmin?.id === admin.id || currentAdmin?.email === admin.email
            const canManage = !admin.isSuperAdmin && !isCurrentAdmin

            return (
              <div
                key={admin.id}
                data-testid={`admin-row-${admin.id}`}
                className="w-full bg-surface border border-border hover:border-primary/40 hover:shadow-md rounded-2xl p-5 sm:p-6 transition-all flex flex-col xl:flex-row xl:items-center justify-between gap-5 group"
              >
                {/* Grid of Essential Admin Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 flex-1 items-center">
                  {/* 1. Admin Avatar & Identity */}
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="h-11 w-11 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center text-sm shrink-0 select-none border border-primary/20">
                      {getInitials(admin.fullName)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-text text-base truncate">
                          {admin.fullName}
                        </span>
                      </div>
                      <span className="text-xs text-text-muted truncate block mt-0.5">
                        {admin.email}
                      </span>
                    </div>
                  </div>

                  {/* 2. Role & Access Type */}
                  <div>
                    <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
                      Role & Permissions
                    </span>
                    <div className="mt-1 flex items-center gap-2">
                      {admin.isSuperAdmin ? (
                        <Badge variant="super-admin">Super Admin</Badge>
                      ) : (
                        <Badge variant="admin">Admin</Badge>
                      )}
                      {admin.isActive ? (
                        <Badge variant="active">Active</Badge>
                      ) : (
                        <Badge variant="inactive">Inactive</Badge>
                      )}
                    </div>
                    <span className="text-xs text-text-muted block mt-1">
                      Phone: {admin.phone || '—'}
                    </span>
                  </div>

                  {/* 3. Account Activity */}
                  <div>
                    <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
                      Account Activity
                    </span>
                    <span className="text-xs text-text font-medium block mt-1">
                      Last Login: {formatDate(admin.lastLoginAt)}
                    </span>
                    <span className="text-[11px] text-text-muted block mt-0.5">
                      Created: {formatDate(admin.createdAt)}
                    </span>
                  </div>

                  {/* 4. Security Status */}
                  <div>
                    <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
                      Access Scope
                    </span>
                    <span className="text-xs text-text-muted block mt-1">
                      {admin.isSuperAdmin
                        ? 'Full Platform & System Control'
                        : isCurrentAdmin
                        ? 'Your Active Admin Account'
                        : 'Standard Operations Console'}
                    </span>
                  </div>
                </div>

                {/* Actions on the Right */}
                <div className="flex items-center justify-end gap-2 shrink-0 pt-3 xl:pt-0 border-t xl:border-t-0 border-border">
                  {canManage ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingAdmin(admin)}
                        title="Edit admin"
                        aria-label={`Edit ${admin.fullName}`}
                        className="p-2 rounded-xl text-text-muted hover:text-text hover:bg-gray-100 transition-colors cursor-pointer"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setResettingAdmin(admin)}
                        title="Reset password"
                        aria-label={`Reset password for ${admin.fullName}`}
                        className="p-2 rounded-xl text-text-muted hover:text-text hover:bg-gray-100 transition-colors cursor-pointer"
                      >
                        <KeyRound className="h-4 w-4" />
                      </button>

                      {admin.isActive ? (
                        <button
                          type="button"
                          onClick={() => setDeactivatingAdmin(admin)}
                          title="Deactivate admin"
                          aria-label={`Deactivate ${admin.fullName}`}
                          className="p-2 rounded-xl text-text-muted hover:text-danger-text hover:bg-danger-bg transition-colors cursor-pointer"
                        >
                          <UserMinus className="h-4 w-4" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setReactivatingAdmin(admin)}
                          title="Reactivate admin"
                          aria-label={`Reactivate ${admin.fullName}`}
                          className="p-2 rounded-xl text-text-muted hover:text-success-text hover:bg-success-bg transition-colors cursor-pointer"
                        >
                          <RefreshCw className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <span className="text-xs text-text-muted/60 px-3 py-1.5">—</span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Pagination Bar */}
      {total > 0 && (
        <div className="p-4 sm:px-6 bg-surface rounded-2xl border border-border flex items-center justify-between text-xs text-text-muted shadow-2xs">
          <div>
            Showing <span className="font-semibold text-text">{(page - 1) * limit + 1}</span> to{' '}
            <span className="font-semibold text-text">{Math.min(page * limit, total)}</span> of{' '}
            <span className="font-semibold text-text">{total}</span> administrators
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || isLoading}
              leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
            >
              Previous
            </Button>
            <span className="px-2 font-medium text-text">
              {page} / {totalPages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages || isLoading}
            >
              Next
              <ChevronRight className="h-3.5 w-3.5 ml-1" />
            </Button>
          </div>
        </div>
      )}

      {/* Modals & Dialogs */}
      <CreateAdminModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
      />

      <EditAdminModal
        isOpen={Boolean(editingAdmin)}
        onClose={() => setEditingAdmin(null)}
        admin={editingAdmin}
      />

      <DeactivateAdminModal
        isOpen={Boolean(deactivatingAdmin)}
        onClose={() => setDeactivatingAdmin(null)}
        admin={deactivatingAdmin}
      />

      {/* Reactivate Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(reactivatingAdmin)}
        onClose={() => setReactivatingAdmin(null)}
        onConfirm={handleConfirmReactivate}
        title="Reactivate Administrator"
        message={`Reactivate ${reactivatingAdmin?.fullName}? They will regain access to the platform immediately.`}
        confirmText="Reactivate"
        variant="primary"
        loading={updateStatusMutation.isPending}
      />

      {/* Reset Password Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(resettingAdmin)}
        onClose={() => setResettingAdmin(null)}
        onConfirm={handleConfirmResetPassword}
        title="Reset Password"
        message={`Send a password reset link to ${resettingAdmin?.email}?`}
        confirmText="Send Reset Link"
        variant="primary"
        loading={resetPasswordMutation.isPending}
      />
    </div>
  )
}
