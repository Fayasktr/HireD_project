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

  // Clean region by removing " - ... Zone" suffix
  const formatStateName = (region: string) => {
    return region.replace(/\s*-\s*.*Zone/i, '').trim() || region
  }

  return (
    <div className="bg-surface border border-border rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
      {/* Header and Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg font-bold text-foreground">
              Available Operating Locations
            </h2>
            <Badge variant="primary" className="text-xs">
              {locations.length} Cities
            </Badge>
          </div>
          <p className="text-xs text-foreground-muted mt-1">
            Cities and regions where HireD on-demand chauffeurs and fleet transport operate.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={handleOpenAdd}
          className="shrink-0 rounded-xl"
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
          className="pl-9 rounded-xl"
        />
      </div>

      {/* Locations Table / List */}
      <div className="border border-border rounded-2xl overflow-hidden shadow-2xs">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-foreground-muted">
            Loading operating locations...
          </div>
        ) : filteredLocations.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-surface-muted text-foreground-muted mx-auto flex items-center justify-center">
              <MapPin className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                {search ? 'No matching locations found' : 'No operating locations configured'}
              </p>
              <p className="text-xs text-foreground-muted mt-1">
                {search
                  ? `No locations match "${search}". Try adjusting your query.`
                  : 'Get started by adding your first active operating city.'}
              </p>
            </div>
            {!search && (
              <Button variant="secondary" size="sm" onClick={handleOpenAdd} className="rounded-xl mt-2">
                <Plus className="w-4 h-4 mr-1" />
                Add Location
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-muted/50 text-foreground-muted uppercase tracking-wider font-semibold border-b border-border">
                <tr>
                  <th className="py-3.5 px-5">City & Base Address</th>
                  <th className="py-3.5 px-5">State</th>
                  <th className="py-3.5 px-5">Service Radius</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredLocations.map((loc) => (
                  <tr
                    key={loc.id}
                    className="hover:bg-surface-muted/30 transition-colors"
                  >
                    <td className="py-4 px-5">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                          <MapPin className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="font-semibold text-foreground text-sm block">
                            {loc.name}
                          </span>
                          {loc.hubAddress && (
                            <span
                              className="text-xs text-foreground-muted block truncate max-w-xs sm:max-w-md mt-0.5"
                              title={loc.hubAddress}
                            >
                              {loc.hubAddress}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-5 font-medium text-foreground">
                      {formatStateName(loc.region)}
                    </td>
                    <td className="py-4 px-5 text-foreground font-medium">
                      {loc.operatingRadiusKm} km
                    </td>
                    <td className="py-4 px-5">
                      {loc.status === 'ACTIVE' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                          <CheckCircle2 className="w-3 h-3" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-foreground-muted/10 text-foreground-muted border border-border">
                          <XCircle className="w-3 h-3" />
                          Inactive
                        </span>
                      )}
                    </td>
                    <td className="py-4 px-5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(loc)}
                          title="Edit Location"
                          aria-label={`Edit ${loc.name}`}
                          className="p-2 rounded-xl text-foreground-muted hover:text-foreground hover:bg-surface-muted transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteLocationTarget(loc)}
                          title="Delete Location"
                          aria-label={`Delete ${loc.name}`}
                          className="p-2 rounded-xl text-red-500 hover:text-red-600 hover:bg-red-500/10 transition-colors cursor-pointer"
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
                Address: {deleteLocationTarget.hubAddress} ({formatStateName(deleteLocationTarget.region)}).
                Drivers and corporate clients will no longer see this location listed as an active service zone.
              </p>
            </div>
          ) : null
        }
      />
    </div>
  )
}
