import React, { useState } from 'react'
import {
  MapPin,
  Plus,
  Pencil,
  Trash2,
  Search,
  CheckCircle2,
  XCircle,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { Badge } from '@/Components/Ui/Badge'
import { ConfirmDialog } from '@/Components/Ui/ConfirmDialog'
import { toast } from '@/Store/UseToastStore'
import { LocationModal } from './LocationModal'
import {
  useOperatingLocationsQuery,
  useCreateLocationMutation,
  useUpdateLocationMutation,
  useDeleteLocationMutation,
} from '../Hooks/UseProfileQueries'
import type { OperatingLocation, CreateLocationPayload } from '../Types'

export const LocationsManagementCard: React.FC = () => {
  const { data: locations = [], isLoading } = useOperatingLocationsQuery()
  const createMutation = useCreateLocationMutation()
  const updateMutation = useUpdateLocationMutation()
  const deleteMutation = useDeleteLocationMutation()

  const [search, setSearch] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingLocation, setEditingLocation] = useState<OperatingLocation | null>(null)

  const [deleteLocationTarget, setDeleteLocationTarget] = useState<OperatingLocation | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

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
        toast.success(`Location "${payload.name}" updated successfully`)
      } else {
        await createMutation.mutateAsync(payload)
        toast.success(`Operating location "${payload.name}" added successfully`)
      }
      setIsModalOpen(false)
      setEditingLocation(null)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save location'
      toast.error(msg)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteLocationTarget) return
    setIsDeleting(true)
    try {
      await deleteMutation.mutateAsync(deleteLocationTarget.id)
      toast.success(`Operating location "${deleteLocationTarget.name}" deleted successfully`)
      setDeleteLocationTarget(null)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete location'
      toast.error(msg)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="bg-surface border border-border rounded-2xl p-6 shadow-sm space-y-5">
      {/* Header and Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-foreground">
              Available Operating Locations
            </h2>
            <Badge variant="primary">
              {locations.length} Locations
            </Badge>
          </div>
          <p className="text-xs text-foreground-muted mt-0.5">
            View, add, edit, or remove places and service regions where HireD fleet logistics and on-demand drivers operate.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={handleOpenAdd}
          className="shrink-0"
        >
          <Plus className="w-4 h-4 mr-1.5" />
          Add Operating Location
        </Button>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-sm">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-foreground-muted" />
        <Input
          placeholder="Search by city, region, or hub..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Locations Table / List */}
      <div className="border border-border rounded-xl overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-foreground-muted">
            Loading operating locations...
          </div>
        ) : filteredLocations.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-xl bg-surface-muted text-foreground-muted mx-auto flex items-center justify-center">
              <MapPin className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                {search ? 'No matching locations found' : 'No operating locations configured'}
              </p>
              <p className="text-xs text-foreground-muted mt-1">
                {search
                  ? `No locations match "${search}". Try adjusting your query.`
                  : 'Get started by adding your first active operating city or logistics hub.'}
              </p>
            </div>
            {!search && (
              <Button variant="secondary" size="sm" onClick={handleOpenAdd}>
                <Plus className="w-4 h-4 mr-1" />
                Add Location
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-muted/60 text-foreground-muted uppercase tracking-wider font-semibold border-b border-border">
                <tr>
                  <th className="py-3 px-4">Place / City</th>
                  <th className="py-3 px-4">Region / State</th>
                  <th className="py-3 px-4">Central Dispatch Hub</th>
                  <th className="py-3 px-4">Coverage Radius</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredLocations.map((loc) => (
                  <tr
                    key={loc.id}
                    className="hover:bg-surface-muted/30 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-semibold text-foreground flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <MapPin className="w-3.5 h-3.5" />
                      </div>
                      <span className="truncate max-w-[150px]">{loc.name}</span>
                    </td>
                    <td className="py-3.5 px-4 text-foreground-muted">
                      {loc.region}
                    </td>
                    <td className="py-3.5 px-4 text-foreground-muted max-w-[260px] truncate">
                      <span title={loc.hubAddress}>{loc.hubAddress}</span>
                    </td>
                    <td className="py-3.5 px-4 text-foreground font-medium">
                      {loc.operatingRadiusKm} km
                    </td>
                    <td className="py-3.5 px-4">
                      {loc.status === 'ACTIVE' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                          <CheckCircle2 className="w-3 h-3" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-foreground-muted/10 text-foreground-muted border border-border">
                          <XCircle className="w-3 h-3" />
                          Inactive
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(loc)}
                          title="Edit Location"
                          aria-label={`Edit ${loc.name}`}
                          className="p-1.5 rounded-lg text-foreground-muted hover:text-foreground hover:bg-surface-muted transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteLocationTarget(loc)}
                          title="Delete Location"
                          aria-label={`Delete ${loc.name}`}
                          className="p-1.5 rounded-lg text-red-500 hover:text-red-600 hover:bg-red-500/10 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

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
        title="Delete Operating Location"
        variant="danger"
        confirmText="Delete Location"
        loading={isDeleting}
        message={
          deleteLocationTarget ? (
            <div className="space-y-2">
              <p>
                Are you sure you want to remove <strong>{deleteLocationTarget.name}</strong> from HireD available operating places?
              </p>
              <p className="text-xs text-foreground-muted">
                Hub address: {deleteLocationTarget.hubAddress} ({deleteLocationTarget.region}).
                Drivers and corporate clients will no longer see this location listed as an active service zone.
              </p>
            </div>
          ) : null
        }
      />
    </div>
  )
}
