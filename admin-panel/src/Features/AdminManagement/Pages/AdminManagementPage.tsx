import { useState, useEffect, useMemo } from 'react'
import {
  Users,
  UserCheck,
  Mail,
  UserX,
  Search,
  Plus,
  Edit2,
  UserMinus,
  Trash2,
  RefreshCw,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { Button, Input, Badge, ConfirmDialog, Alert } from '@/Components/Ui'
import { toast } from '@/Store/UseToastStore'
import {
  useAdmins,
  useAdminStats,
  useUpdateAdminStatus,
} from '@/Features/AdminManagement/Hooks/UseAdmins'
import { AdminStatCard } from '@/Features/AdminManagement/Components/AdminStatCard'
import { CreateAdminModal } from '@/Features/AdminManagement/Components/CreateAdminModal'
import { EditAdminModal } from '@/Features/AdminManagement/Components/EditAdminModal'
import { DeactivateAdminModal } from '@/Features/AdminManagement/Components/DeactivateAdminModal'
import { RegionFilterDropdown } from '@/Features/AdminManagement/Components/RegionFilterDropdown'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import type { AdminUser } from '@/Features/AdminManagement/Types'
import type { ApiError } from '@/Lib/Http/Errors'
import { ROLE_PROFILES_METADATA, normalizeRole } from '@/Features/Auth/Utils/Permissions'

export function AdminManagementPage() {
  const currentAdmin = useAuthStore((state) => state.admin)

  // Filters and pagination state
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INVITED' | 'INACTIVE'>('ALL')
  const [selectedRegionIds, setSelectedRegionIds] = useState<string[]>([])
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
    regionId: selectedRegionIds.length === 1 ? selectedRegionIds[0] : undefined,
    page,
    limit,
  })

  const stats = useAdminStats()

  // Modal states
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [editingAdmin, setEditingAdmin] = useState<AdminUser | null>(null)
  const [deactivatingAdmin, setDeactivatingAdmin] = useState<AdminUser | null>(null)
  const [reactivatingAdmin, setReactivatingAdmin] = useState<AdminUser | null>(null)
  const [deletingAdmin, setDeletingAdmin] = useState<AdminUser | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // Notifications
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  const updateStatusMutation = useUpdateAdminStatus()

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
      toast.success(`${reactivatingAdmin.fullName} has been reactivated.`)
      setToastMessage(`${reactivatingAdmin.fullName} has been reactivated.`)
      setReactivatingAdmin(null)
    } catch (err) {
      const msg = (err as ApiError).message || 'Failed to reactivate admin.'
      setToastMessage(msg)
      toast.error(msg)
    }
  }

  async function handleConfirmDelete() {
    if (!deletingAdmin) return
    try {
      setIsDeleting(true)
      await updateStatusMutation.mutateAsync({
        id: deletingAdmin.id,
        payload: {
          isActive: false,
          deactivationReason: 'Administrator account deleted by Super Admin',
        },
      })
      toast.delete(`Admin ${deletingAdmin.fullName} deleted successfully.`)
      setToastMessage(`Admin ${deletingAdmin.fullName} deleted successfully.`)
      setDeletingAdmin(null)
    } catch (err) {
      const apiErr = err as ApiError
      const msg = apiErr.details?.[0]?.message || apiErr.message || 'Failed to delete admin.'
      setToastMessage(msg)
      toast.error(msg)
    } finally {
      setIsDeleting(false)
    }
  }

  const items = useMemo(() => {
    const rawItems = data?.items || []
    if (selectedRegionIds.length <= 1) return rawItems
    return rawItems.filter((admin) => {
      if (admin.isSuperAdmin) return true
      const adminRegIds =
        admin.regionIds ||
        admin.regions
          ?.map((r) => (typeof r === 'string' ? r : r.id))
          .filter((id): id is string => Boolean(id)) ||
        []
      return adminRegIds.some((id) => selectedRegionIds.includes(id))
    })
  }, [data?.items, selectedRegionIds])

  const total = selectedRegionIds.length > 1 ? items.length : data?.total || 0
  const totalPages = Math.max(1, Math.ceil(total / limit))

  return (
    <div className="space-y-6 font-sans">
      {/* Action Header */}
      <div className="flex items-center justify-end">
        <Button
          variant="primary"
          size="md"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => setIsCreateOpen(true)}
        >
          Add Staff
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

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
        <AdminStatCard
          label="Total Admins"
          value={stats.total}
          loading={stats.isLoading}
          icon={<Users className="h-4 w-4 text-primary" />}
        />
        <AdminStatCard
          label="Active Admins"
          value={stats.active}
          loading={stats.isLoading}
          icon={<UserCheck className="h-4 w-4 text-success-text" />}
        />
        <AdminStatCard
          label="Invited Admins"
          value={stats.invited}
          loading={stats.isLoading}
          icon={<Mail className="h-4 w-4 text-warning-text" />}
        />
        <AdminStatCard
          label="Inactive Admins"
          value={stats.inactive}
          loading={stats.isLoading}
          icon={<UserX className="h-4 w-4 text-danger-text" />}
        />
      </div>

      {/* Controls Bar: Search, Region Filter & Status Pills */}
      <div className="bg-surface rounded-2xl border border-border p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-2xs">
        <div className="w-full lg:w-72">
          <Input
            placeholder="Search by name or email..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            leftIcon={<Search className="h-4 w-4" />}
          />
        </div>

        {/* Region & Status Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <RegionFilterDropdown
            selectedRegionIds={selectedRegionIds}
            onChange={(ids) => {
              setSelectedRegionIds(ids)
              setPage(1)
            }}
          />

          {/* Status Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-page rounded-xl border border-border">
            {(['ALL', 'ACTIVE', 'INVITED', 'INACTIVE'] as const).map((st) => (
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
            {debouncedSearch || statusFilter !== 'ALL' || selectedRegionIds.length > 0
              ? 'Try adjusting your search criteria or clearing your filters.'
              : 'Click "+ Add Staff" to invite your first team member.'}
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
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 flex-1 items-center">
                  {/* 1. Admin Avatar & Identity (Staff Details with Active/Inactive Status) */}
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="h-11 w-11 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center text-sm shrink-0 select-none border border-primary/20">
                      {getInitials(admin.fullName)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-text text-base truncate">
                          {admin.fullName}
                        </span>
                        {!admin.isActive ? (
                          <Badge variant="inactive">Inactive</Badge>
                        ) : admin.status === 'INVITED' ? (
                          <Badge variant="warning">Invited</Badge>
                        ) : (
                          <Badge variant="active">Active</Badge>
                        )}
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
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {(() => {
                        const profile = admin.isSuperAdmin
                          ? ROLE_PROFILES_METADATA.SUPER_ADMIN
                          : ROLE_PROFILES_METADATA[normalizeRole(admin.role)]
                        return (
                          <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${profile.badgeColor}`}>
                            {profile.label}
                          </span>
                        )
                      })()}
                    </div>
                    <span className="text-xs text-text-muted block mt-1">
                      Phone: {admin.phone || '—'}
                    </span>
                  </div>

                  {/* 3. Regions (Displayed in place of Created At) */}
                  <div>
                    <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
                      Regions
                    </span>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {admin.isSuperAdmin ? (
                        <span className="text-xs px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 font-medium">
                          All Regions
                        </span>
                      ) : admin.regions && admin.regions.length > 0 ? (
                        admin.regions.map((reg) => {
                          const name = typeof reg === 'string' ? reg : reg.name || reg.code || 'Region'
                          const id = typeof reg === 'string' ? reg : reg.id
                          return (
                            <span
                              key={id}
                              className="text-xs px-2 py-0.5 rounded-md bg-surface-muted text-text font-medium border border-border"
                            >
                              {name}
                            </span>
                          )
                        })
                      ) : (
                        <span className="text-xs text-text-muted italic">No regions assigned</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions on the Right */}
                <div className="flex items-center justify-end gap-2 shrink-0 pt-3 xl:pt-0 border-t xl:border-t-0 border-border">
                  {canManage ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingAdmin(admin)}
                        title="Edit staff member"
                        aria-label={`Edit ${admin.fullName}`}
                        className="p-2 rounded-xl text-text-muted hover:text-text hover:bg-gray-100 transition-colors cursor-pointer"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>

                      {/* Suspend / Reactivate Admin */}
                      {admin.isActive ? (
                        <button
                          type="button"
                          onClick={() => setDeactivatingAdmin(admin)}
                          title="Suspend admin"
                          aria-label={`Deactivate ${admin.fullName}`}
                          className="p-2 rounded-xl text-text-muted hover:text-amber-600 hover:bg-amber-500/10 transition-colors cursor-pointer"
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

                      {/* Delete Admin */}
                      <button
                        type="button"
                        onClick={() => setDeletingAdmin(admin)}
                        title="Delete admin"
                        aria-label={`Delete ${admin.fullName}`}
                        className="p-2 rounded-xl text-text-muted hover:text-danger-text hover:bg-danger-bg transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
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

      {/* Delete Admin Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deletingAdmin)}
        onClose={() => setDeletingAdmin(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Administrator"
        message={
          <div>
            <p>
              Are you sure you want to delete administrator <strong>{deletingAdmin?.fullName}</strong> ({deletingAdmin?.email})?
            </p>
            <p className="mt-2 text-xs text-danger-text">
              This action will revoke all session tokens and remove their administrator access.
            </p>
          </div>
        }
        confirmText="Delete Admin"
        variant="danger"
        loading={isDeleting}
      />
    </div>
  )
}

