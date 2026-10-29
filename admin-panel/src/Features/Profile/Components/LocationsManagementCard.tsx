import React, { useState } from 'react'
import {
  MapPin,
  Plus,
  Pencil,
  Trash2,
  Search,
  CheckCircle2,
  XCircle,
  Phone,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { ConfirmDialog } from '@/Components/Ui/ConfirmDialog'
import { toast } from '@/Store/UseToastStore'
import { LocationModal } from './LocationModal'
import {
  useOperatingLocationsQuery,
  useCreateLocationMutation,
  useUpdateLocationMutation,
  useDeleteLocationMutation,
  useUpdateZoneStatusMutation,
} from '../Hooks/UseProfileQueries'
import type { OperatingLocation, CreateLocationPayload } from '../Types'

export const LocationsManagementCard: React.FC = () => {
  const { data: locations = [], isLoading } = useOperatingLocationsQuery()
  const createMutation = useCreateLocationMutation()
  const updateMutation = useUpdateLocationMutation()
  const deleteMutation = useDeleteLocationMutation()
  const updateZoneStatusMutation = useUpdateZoneStatusMutation()

  const [search, setSearch] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingLocation, setEditingLocation] = useState<OperatingLocation | null>(null)

  const [deleteLocationTarget, setDeleteLocationTarget] = useState<OperatingLocation | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const handleToggleStatus = async (loc: OperatingLocation) => {
    const nextStatus = loc.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    try {
      await updateZoneStatusMutation.mutateAsync({
        zoneId: loc.id,
        status: nextStatus,
      })
      toast.success(`Zone "${loc.name}" status updated to ${nextStatus.toLowerCase()}`)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update zone status'
      toast.error(msg)
    }
  }

  const filteredLocations = locations.filter((loc) => {
    const q = search.toLowerCase().trim()
    if (!q) return true
    return (
      loc.name.toLowerCase().includes(q) ||
      loc.region.toLowerCase().includes(q) ||
      loc.hubAddress.toLowerCase().includes(q)
    )
  })

  const handleOpenAdd = () => {
    setEditingLocation(null)
    setIsModalOpen(true)
  }

  const handleOpenEdit = (loc: OperatingLocation) => {
    setEditingLocation(loc)
    setIsModalOpen(true)
  }

  const handleModalSubmit = async (payload: CreateLocationPayload) => {
    try {
      if (editingLocation) {
        await updateMutation.mutateAsync({
          id: editingLocation.id,
          payload,
        })
        toast.success(`Zone "${payload.name}" updated successfully`)
      } else {
        await createMutation.mutateAsync(payload)
        toast.success(`Operating zone "${payload.name}" added successfully`)
      }
      setIsModalOpen(false)
      setEditingLocation(null)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save zone'
      toast.error(msg)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteLocationTarget) return
    setIsDeleting(true)
    try {
      await deleteMutation.mutateAsync(deleteLocationTarget.id)
      toast.success(`Operating zone "${deleteLocationTarget.name}" deleted successfully`)
      setDeleteLocationTarget(null)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete zone'
      toast.error(msg)
    } finally {
      setIsDeleting(false)
    }
  }

  const formatStateName = (region: string) => {
    return region.replace(/\s*-\s*.*Zone/i, '').trim() || region
  }

  return (
    <div className="bg-surface border border-border rounded-2xl p-4 sm:p-6 shadow-sm space-y-5">
      {/* Header and Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-base sm:text-lg font-bold text-foreground">
              Available Operating Zones
            </h2>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20 select-none">
              {locations.length} {locations.length === 1 ? 'Zone' : 'Zones'}
            </span>
          </div>
          <p className="text-xs text-foreground-muted mt-1">
            Zones and regions where HireD on-demand chauffeurs and fleet transport operate.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={handleOpenAdd}
          aria-label="Add Operating Zone"
          className="shrink-0 rounded-lg h-7.5 px-2.5 py-1 text-[11px] sm:text-xs font-medium gap-1 cursor-pointer shadow-2xs hover:shadow-xs transition-all"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Zone</span>
        </Button>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-sm">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-foreground-muted" />
        <Input
          placeholder="Search by zone, region, or address..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9 rounded-xl"
        />
      </div>

      {/* Locations Display as Cards */}
      {isLoading ? (
        <div className="border border-border rounded-2xl p-8 text-center text-sm text-foreground-muted">
          Loading operating zones...
        </div>
      ) : filteredLocations.length === 0 ? (
        <div className="border border-border rounded-2xl p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-surface-muted text-foreground-muted mx-auto flex items-center justify-center">
            <MapPin className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">
              {search ? 'No matching zones found' : 'No operating zones configured'}
            </p>
            <p className="text-xs text-foreground-muted mt-1">
              {search
                ? `No zones match "${search}". Try adjusting your query.`
                : 'Get started by adding your first active operating zone.'}
            </p>
          </div>
          {!search && (
            <Button
              variant="secondary"
              size="sm"
              onClick={handleOpenAdd}
              aria-label="Add Operating Zone"
              className="rounded-lg mt-2 h-7.5 px-3 py-1 text-[11px] sm:text-xs font-medium gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Zone</span>
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredLocations.map((loc) => (
            <div
              key={loc.id}
              className="bg-surface-muted/20 hover:bg-surface-muted/40 border border-border rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 transition-all shadow-2xs hover:shadow-xs group"
            >
              {/* Card Header: Icon, Name, Region & Status */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-foreground text-sm sm:text-base leading-snug">
                      {loc.name}
                    </h3>
                    {loc.region && loc.region !== loc.name && (
                      <p className="text-xs text-foreground-muted mt-0.5 font-medium">
                        {formatStateName(loc.region)}
                      </p>
                    )}
                  </div>
                </div>

                {/* Status Badge Toggle */}
                <div>
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(loc)}
                    disabled={updateZoneStatusMutation.isPending}
                    title={`Click to mark zone ${loc.status === 'ACTIVE' ? 'Inactive' : 'Active'}`}
                    className="cursor-pointer focus:outline-none transition-transform active:scale-95"
                  >
                    {loc.status === 'ACTIVE' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0 transition-colors">
                        <CheckCircle2 className="w-3 h-3" />
                        Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-foreground-muted/10 hover:bg-foreground-muted/20 text-foreground-muted border border-border shrink-0 transition-colors">
                        <XCircle className="w-3 h-3" />
                        Inactive
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {/* Zonal Office Address */}
              {loc.hubAddress && (
                <div className="bg-surface border border-border/70 rounded-xl p-3 text-xs flex-1">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-foreground-muted block mb-1">
                    Zonal Office Address
                  </span>
                  <p className="text-foreground leading-relaxed break-words" title={loc.hubAddress}>
                    {loc.hubAddress}
                  </p>
                </div>
              )}

              {/* Card Footer: Regional Contact & Actions */}
              <div className="flex items-center justify-between pt-2.5 border-t border-border/60 mt-auto">
                {loc.contactPhone ? (
                  <div className="flex items-center gap-1.5 text-xs text-foreground font-medium">
                    <Phone className="w-3.5 h-3.5 text-foreground-muted shrink-0" />
                    <span className="text-foreground-muted text-[11px]">{loc.contactPhone}</span>
                  </div>
                ) : (
                  <span className="text-[11px] text-foreground-muted">Zone Hub</span>
                )}

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(loc)}
                    title="Edit Zone"
                    aria-label={`Edit ${loc.name}`}
                    className="p-1.5 rounded-lg text-foreground-muted hover:text-foreground hover:bg-surface-muted transition-colors cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteLocationTarget(loc)}
                    title="Delete Zone"
                    aria-label={`Delete ${loc.name}`}
                    className="p-1.5 rounded-lg text-red-500 hover:text-red-600 hover:bg-red-500/10 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Location Modal */}
      <LocationModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false)
          setEditingLocation(null)
        }}
        onSubmit={handleModalSubmit}
        initialData={editingLocation}
        isLoading={createMutation.isPending || updateMutation.isPending}
      />

      {/* Delete Location Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteLocationTarget)}
        onClose={() => setDeleteLocationTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Operating Zone"
        variant="danger"
        confirmText="Delete Zone"
        loading={isDeleting}
        message={
          deleteLocationTarget ? (
            <div className="space-y-2">
              <p>
                Are you sure you want to remove <strong>{deleteLocationTarget.name}</strong> from HireD available operating zones?
              </p>
              {deleteLocationTarget.hubAddress && (
                <p className="text-xs text-foreground-muted">
                  Address: {deleteLocationTarget.hubAddress}.
                  Drivers and corporate clients will no longer see this zone listed as an active service zone.
                </p>
              )}
            </div>
          ) : null
        }
      />
    </div>
  )
}
