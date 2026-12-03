import React, { useState } from 'react'
import { X, SlidersHorizontal, RotateCcw, Calendar, Layers, Check, Activity } from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { Drawer } from '@/Components/Ui/Drawer'
import { Input } from '@/Components/Ui/Input'
import { Select } from '@/Components/Ui/Select'
import type { TripCategory, TripStatus } from '../Types'

export type TripsTabId = TripStatus | 'DELAYED' | 'VARIANCE_HOLDS'

export interface TripFilterValues {
  statusTab: TripsTabId
  entityType: 'ALL' | 'B2B' | 'B2C'
  category: TripCategory | 'ALL'
  b2cType: 'ALL' | 'ONE_WAY' | 'ROUND_TRIP'
  selectedDate: string
  includeCompleted: boolean
}

export interface TripFilterDrawerProps {
  isOpen: boolean
  onClose: () => void
  filters: TripFilterValues
  heldCount?: number
  onApply: (filters: TripFilterValues) => void
  onReset: () => void
}

const STATUS_OPTIONS: { id: TripsTabId; label: string }[] = [
  { id: 'ALL', label: 'All Trips' },
  { id: 'UNASSIGNED', label: 'Unassigned' },
  { id: 'ASSIGNED', label: 'Assigned' },
  { id: 'STARTED', label: 'Active' },
  { id: 'DELAYED', label: 'Delayed' },
  { id: 'COMPLETED', label: 'Completed' },
  { id: 'VARIANCE_HOLDS', label: 'Variance Holds' },
]

export const TripFilterDrawer: React.FC<TripFilterDrawerProps> = ({
  isOpen,
  onClose,
  filters,
  heldCount = 0,
  onApply,
  onReset,
}) => {
  const [draft, setDraft] = useState<TripFilterValues>(filters)
  const [wasOpen, setWasOpen] = useState(isOpen)

  // Sync draft to currently applied filters whenever the drawer opens
  if (isOpen && !wasOpen) {
    setWasOpen(true)
    setDraft(filters)
  } else if (!isOpen && wasOpen) {
    setWasOpen(false)
  }

  const hasDraftFilters =
    draft.statusTab !== 'ALL' ||
    draft.entityType !== 'ALL' ||
    draft.category !== 'ALL' ||
    draft.b2cType !== 'ALL' ||
    Boolean(draft.selectedDate) ||
    draft.includeCompleted

  const handleApply = () => {
    onApply(draft)
    onClose()
  }

  const handleReset = () => {
    const cleared: TripFilterValues = {
      statusTab: 'ALL',
      entityType: 'ALL',
      category: 'ALL',
      b2cType: 'ALL',
      selectedDate: '',
      includeCompleted: false,
    }
    setDraft(cleared)
    onReset()
    onClose()
  }

  const showIncludeCompleted = draft.statusTab !== 'COMPLETED' && draft.statusTab !== 'DELAYED'

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel="Filter trips"
      widthClassName="w-full sm:w-[440px]"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-border bg-page/60 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
            <SlidersHorizontal className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-text tracking-tight">Filter Trips</h2>
            <p className="text-[11px] text-text-muted">Select filters and click Apply to load trips</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close filters drawer"
          className="p-1.5 rounded-lg text-text-muted hover:text-text hover:bg-surface-muted transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {/* Trip Status */}
        <div className="space-y-2.5">
          <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-text-muted">
            <Activity className="w-3.5 h-3.5 text-primary" />
            <span>Trip Status</span>
          </span>
          <div className="grid grid-cols-2 gap-2">
            {STATUS_OPTIONS.map((opt) => {
              const isSelected = draft.statusTab === opt.id
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setDraft((prev) => ({ ...prev, statusTab: opt.id }))}
                  className={`h-9 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center justify-between gap-1.5 ${
                    isSelected
                      ? 'bg-primary text-white border-primary shadow-2xs'
                      : 'bg-page text-text-muted border-border hover:text-text hover:border-primary/30'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {opt.id === 'VARIANCE_HOLDS' && heldCount > 0 && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums shrink-0 ${
                        isSelected ? 'bg-white text-primary' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {heldCount}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* Client Type */}
        <div className="space-y-2 pt-2 border-t border-border">
          <label
            htmlFor="filter-entity-type"
            className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-text-muted"
          >
            <Layers className="w-3.5 h-3.5 text-primary" />
            <span>Client Type</span>
          </label>
          <Select
            id="filter-entity-type"
            value={draft.entityType}
            onChange={(val) => {
              const nextEntity = val as 'ALL' | 'B2B' | 'B2C'
              setDraft((prev) => ({
                ...prev,
                entityType: nextEntity,
                b2cType: nextEntity === 'B2B' ? 'ALL' : prev.b2cType,
                category: nextEntity === 'B2C' ? 'ALL' : prev.category,
              }))
            }}
            options={[
              { value: 'ALL', label: 'All Clients' },
              { value: 'B2B', label: 'Company' },
              { value: 'B2C', label: 'Individual (Retail)' },
            ]}
          />
        </div>

        {/* Company Trip Category */}
        {draft.entityType !== 'B2C' && (
          <div className="space-y-2">
            <label
              htmlFor="filter-category"
              className="block text-xs font-semibold uppercase tracking-wider text-text-muted"
            >
              Company Trip Category
            </label>
            <Select
              id="filter-category"
              value={draft.category}
              onChange={(val) =>
                setDraft((prev) => ({ ...prev, category: val as TripCategory | 'ALL' }))
              }
              options={[
                { value: 'ALL', label: 'All Categories' },
                { value: 'DELIVERY', label: 'Delivery' },
                { value: 'RETURN', label: 'Return' },
                { value: 'VEHICLE_CHANGE', label: 'Vehicle Change' },
                { value: 'OTHER_WORKS', label: 'Other Works' },
              ]}
            />
          </div>
        )}

        {/* Retail Trip Type */}
        {draft.entityType !== 'B2B' && (
          <div className="space-y-2">
            <label
              htmlFor="filter-b2c-type"
              className="block text-xs font-semibold uppercase tracking-wider text-text-muted"
            >
              Retail Trip Type
            </label>
            <Select
              id="filter-b2c-type"
              value={draft.b2cType}
              onChange={(val) =>
                setDraft((prev) => ({
                  ...prev,
                  b2cType: val as 'ALL' | 'ONE_WAY' | 'ROUND_TRIP',
                }))
              }
              options={[
                { value: 'ALL', label: 'All Retail Types' },
                { value: 'ONE_WAY', label: 'One Way' },
                { value: 'ROUND_TRIP', label: 'Round Trip' },
              ]}
            />
          </div>
        )}

        {/* Execution Date */}
        <div className="space-y-2">
          <label
            htmlFor="filter-trip-date"
            className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-text-muted"
          >
            <Calendar className="w-3.5 h-3.5 text-primary" />
            <span>Execution Date</span>
          </label>
          <Input
            id="filter-trip-date"
            type="date"
            value={draft.selectedDate}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, selectedDate: e.target.value }))
            }
            className="h-10 text-xs bg-page"
          />
        </div>

        {/* Include Completed Toggle */}
        {showIncludeCompleted && (
          <div className="pt-2 border-t border-border">
            <label
              htmlFor="toggle-include-completed"
              className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border bg-page/70 hover:bg-page cursor-pointer select-none transition-colors"
            >
              <div>
                <span className="text-xs font-semibold text-text block">Include Completed Trips</span>
                <span className="text-[11px] text-text-muted">
                  Show trips already marked completed for the selected view
                </span>
              </div>
              <input
                id="toggle-include-completed"
                type="checkbox"
                checked={draft.includeCompleted}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, includeCompleted: e.target.checked }))
                }
                className="rounded border-gray-300 text-primary focus:ring-primary h-4 w-4 shrink-0"
              />
            </label>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-5 py-4 border-t border-border bg-page/60 flex items-center justify-between gap-3 shrink-0">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleReset}
          disabled={!hasDraftFilters}
          className="text-text-muted hover:text-text"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Filters</span>
        </Button>

        <div className="flex items-center gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" variant="primary" size="sm" onClick={handleApply}>
            <Check className="w-3.5 h-3.5" />
            <span>Apply</span>
          </Button>
        </div>
      </div>
    </Drawer>
  )
}
