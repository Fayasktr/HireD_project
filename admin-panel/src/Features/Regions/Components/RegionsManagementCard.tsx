import { useState, useMemo } from 'react'
import {
  Globe2,
  Plus,
  Pencil,
  Search,
  CheckCircle2,
  XCircle,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react'
import { Button, Input } from '@/Components/Ui'
import { useRegionsQuery, useUpdateRegionMutation } from '../Hooks/UseRegionQueries'
import { CreateRegionModal } from './CreateRegionModal'
import { EditRegionModal } from './EditRegionModal'
import { toast } from '@/Store/UseToastStore'
import type { Region } from '../Types'
import type { ApiError } from '@/Lib/Http/Errors'

type StatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE'

export function RegionsManagementCard() {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL')
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [editingRegion, setEditingRegion] = useState<Region | null>(null)

  const { data: regionsData, isLoading } = useRegionsQuery({
    limit: 100,
    isActive: statusFilter === 'ALL' ? undefined : statusFilter === 'ACTIVE',
  })

  const updateMutation = useUpdateRegionMutation()

  const regions = useMemo(() => {
    const list = regionsData?.items || []
    if (!search.trim()) return list
    const q = search.trim().toLowerCase()
    return list.filter(
      (r) => r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q)
    )
  }, [regionsData?.items, search])

  const handleToggleStatus = (region: Region) => {
    const nextActive = !region.isActive
    updateMutation.mutate(
      {
        id: region.id,
        payload: { isActive: nextActive },
      },
      {
        onSuccess: () => {
          toast.success(
            `Region "${region.name}" marked as ${nextActive ? 'Active' : 'Inactive'}.`
          )
        },
        onError: (err: unknown) => {
          const apiErr = err as ApiError
          toast.error(apiErr.message || 'Failed to update region status.')
        },
      }
    )
  }

  return (
    <div className="bg-surface rounded-2xl border border-border shadow-xs overflow-hidden">
      {/* Header */}
      <div className="p-5 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface-muted/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Globe2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-text">Operational Regions Management</h2>
            <p className="text-xs text-text-muted mt-0.5">
              Super Admin geographic territory configuration for dispatching and region scoping
            </p>
          </div>
        </div>

        <Button
          variant="primary"
          size="sm"
          leftIcon={<Plus className="w-4 h-4" />}
          onClick={() => setIsCreateOpen(true)}
        >
          Add Region
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 border-b border-border/60 flex flex-col sm:flex-row items-center justify-between gap-3 bg-surface">
        {/* Search */}
        <div className="w-full sm:w-72">
          <Input
            placeholder="Search by name or code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<Search className="w-4 h-4 text-text-muted" />}
          />
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-xl border border-border self-stretch sm:self-auto">
          {(['ALL', 'ACTIVE', 'INACTIVE'] as StatusFilter[]).map((tab) => {
            const isActive = statusFilter === tab
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer capitalize ${
                  isActive
                    ? 'bg-surface text-primary shadow-2xs'
                    : 'text-text-muted hover:text-text'
                }`}
              >
                {tab === 'ALL' ? 'All Regions' : tab.toLowerCase()}
              </button>
            )
          })}
        </div>
      </div>

      {/* Table Content */}
      <div className="overflow-x-auto">
        {isLoading ? (
          <div className="p-8 text-center text-xs text-text-muted">Loading operational regions...</div>
        ) : regions.length === 0 ? (
          <div className="p-12 text-center text-xs text-text-muted space-y-2">
            <Globe2 className="w-8 h-8 text-text-muted mx-auto opacity-40" />
            <p className="font-semibold text-text">No operational regions found</p>
            <p className="max-w-xs mx-auto">
              {search
                ? `No regions match "${search}". Try resetting your search query.`
                : 'Click "Add Region" to configure your first operating territory.'}
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-surface-muted/30 text-text-muted font-bold">
                <th className="py-3 px-4">Region Code</th>
                <th className="py-3 px-4">Region Name</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 hidden md:table-cell">Created Date</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {regions.map((region) => (
                <tr
                  key={region.id}
                  className="hover:bg-surface-muted/20 transition-colors group"
                >
                  <td className="py-3.5 px-4 font-mono font-bold text-primary">
                    <span className="px-2 py-0.5 rounded-md bg-primary/10 border border-primary/20">
                      {region.code}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-text">
                    {region.name}
                  </td>
                  <td className="py-3.5 px-4">
                    {region.isActive ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                        <CheckCircle2 className="w-3 h-3" />
                        Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-500/10 text-slate-500 border border-slate-500/20">
                        <XCircle className="w-3 h-3" />
                        Inactive
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 hidden md:table-cell text-text-muted font-mono text-[11px]">
                    {new Date(region.createdAt).toLocaleDateString('en-IN', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(region)}
                        title={region.isActive ? 'Deactivate region' : 'Activate region'}
                        disabled={updateMutation.isPending}
                        className="p-1.5 rounded-lg text-text-muted hover:text-text hover:bg-surface-muted transition-colors cursor-pointer"
                      >
                        {region.isActive ? (
                          <ToggleRight className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <ToggleLeft className="w-4 h-4 text-slate-400" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingRegion(region)}
                        title="Edit region details"
                        className="p-1.5 rounded-lg text-text-muted hover:text-text hover:bg-surface-muted transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Modals */}
      <CreateRegionModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
      />

      <EditRegionModal
        isOpen={Boolean(editingRegion)}
        onClose={() => setEditingRegion(null)}
        region={editingRegion}
      />
    </div>
  )
}
