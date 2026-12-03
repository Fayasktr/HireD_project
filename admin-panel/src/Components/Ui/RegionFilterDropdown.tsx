import { useState, useRef, useEffect } from 'react'
import { MapPin, ChevronDown, Check } from 'lucide-react'
import { useSafeRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'

export interface RegionFilterDropdownProps {
  selectedRegionIds: string[]
  onChange: (regionIds: string[]) => void
  label?: string
  ariaLabel?: string
  forceVisible?: boolean
  regions?: Array<{ id: string; name: string; code?: string }>
}

export function RegionFilterDropdown({
  selectedRegionIds,
  onChange,
  label = 'Filter by Region',
  ariaLabel = 'Filter staff by region',
  forceVisible = false,
  regions,
}: RegionFilterDropdownProps) {
  const admin = useAuthStore((s) => s.admin)
  const isSuperAdmin = Boolean(
    admin?.isSuperAdmin ||
    admin?.role === 'SUPER_ADMIN' ||
    admin?.role === 'super_admin'
  )

  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const { data: regionsData, isLoading, isError, isFetching, refetch } = useSafeRegionsQuery(
    regions ? undefined : { isActive: true, limit: 100 }
  )
  const availableRegions = regions ?? regionsData?.items ?? []

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const isAllSelected =
    availableRegions.length > 0 && selectedRegionIds.length === availableRegions.length

  const handleToggle = (id: string) => {
    if (selectedRegionIds.includes(id)) {
      onChange(selectedRegionIds.filter((item) => item !== id))
    } else {
      onChange([...selectedRegionIds, id])
    }
  }

  const handleSelectAll = () => {
    onChange(availableRegions.map((r) => r.id))
  }

  const handleReset = () => {
    onChange([])
  }

  // Trigger button label
  const triggerLabel = (() => {
    if (isLoading) return 'Loading regions...'
    if (availableRegions.length === 0) return 'All Regions'
    if (selectedRegionIds.length === 0 || isAllSelected) return 'All Regions'
    const firstSelected = availableRegions.find((r) => r.id === selectedRegionIds[0])
    const firstName = firstSelected?.name || 'Region'
    if (selectedRegionIds.length === 1) return firstName
    return `${firstName} +${selectedRegionIds.length - 1}`
  })()

  // As only Super Admin has global multi-region access, hide region filter for other users
  if (!isSuperAdmin && !forceVisible) {
    return null
  }

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label={ariaLabel}
        title={ariaLabel}
        className={`flex items-center gap-2 h-9 px-3 rounded-xl border transition-colors cursor-pointer text-xs font-semibold shadow-2xs select-none ${
          selectedRegionIds.length > 0
            ? 'border-primary/40 bg-primary/5 text-primary'
            : 'border-border bg-surface hover:bg-surface-muted text-text'
        }`}
      >
        <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
        <span className="truncate max-w-[130px] sm:max-w-[160px]">{triggerLabel}</span>
        {selectedRegionIds.length > 0 && (
          <span className="px-1.5 py-0.5 rounded-full bg-primary text-white text-[10px] font-bold leading-none">
            {selectedRegionIds.length}
          </span>
        )}
        <ChevronDown
          className={`w-3.5 h-3.5 text-text-muted transition-transform duration-150 shrink-0 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute left-0 mt-2 w-64 bg-surface border border-border rounded-2xl shadow-xl py-2.5 z-40 animate-in fade-in slide-in-from-top-2 duration-150">
          <div className="px-3 pb-2 border-b border-border flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              {label}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSelectAll}
                disabled={availableRegions.length === 0}
                className="text-[10px] font-medium text-primary hover:underline cursor-pointer disabled:opacity-50"
              >
                All
              </button>
              <span className="text-border text-xs">|</span>
              <button
                type="button"
                onClick={handleReset}
                disabled={selectedRegionIds.length === 0}
                className="text-[10px] font-medium text-text-muted hover:text-text cursor-pointer disabled:opacity-50"
              >
                Reset
              </button>
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto py-1 divide-y divide-border/40">
            {isError ? (
              <div className="space-y-1 px-3 py-2 text-xs">
                <p role="alert">Couldn’t load regions.</p>
                <button type="button" className="font-semibold text-primary" onClick={() => void refetch()} disabled={isFetching}>
                  Retry
                </button>
              </div>
            ) : isLoading ? (
              <p className="px-3 py-3 text-xs text-text-muted">Loading regions...</p>
            ) : availableRegions.length === 0 ? (
              <p className="px-3 py-3 text-xs text-text-muted italic">No active regions found.</p>
            ) : (
              availableRegions.map((region) => {
                const isChecked = selectedRegionIds.includes(region.id)
                return (
                  <button
                    key={region.id}
                    type="button"
                    role="checkbox"
                    aria-checked={isChecked}
                    onClick={() => handleToggle(region.id)}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-surface-muted focus-visible:bg-surface-muted"
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-4 h-4 rounded-md border flex items-center justify-center transition-colors ${
                          isChecked
                            ? 'bg-primary border-primary text-white'
                            : 'border-border bg-surface'
                        }`}
                      >
                        {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                      <span className={isChecked ? 'font-semibold text-text' : 'text-text'}>
                        {region.name}
                      </span>
                    </div>
                    {region.code && (
                      <span className="text-[10px] font-mono text-text-muted bg-surface-muted px-1.5 py-0.5 rounded border border-border/60">
                        {region.code}
                      </span>
                    )}
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
