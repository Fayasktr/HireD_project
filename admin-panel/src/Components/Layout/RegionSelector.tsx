import { useState, useRef, useEffect } from 'react'
import { MapPin, ChevronDown, Check } from 'lucide-react'
import { useActiveRegions } from '@/Hooks/UseActiveRegions'

export function RegionSelector() {
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const {
    availableRegions,
    activeRegions,
    isAllSelected,
    toggleRegion,
    selectAll,
    clearSelection,
  } = useActiveRegions()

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

  // Label text for trigger pill
  const triggerLabel = isAllSelected
    ? `All Regions (${availableRegions.length})`
    : activeRegions.length === 1
      ? activeRegions[0]
      : `${activeRegions[0]} +${activeRegions.length - 1}`

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Trigger Pill */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label="Filter operations by region"
        title="Filter operations by region"
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-border bg-surface hover:bg-surface-muted transition-colors cursor-pointer text-xs font-semibold text-text shadow-2xs"
      >
        <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
        <span className="truncate max-w-[120px] sm:max-w-[150px]">{triggerLabel}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-text-muted transition-transform duration-150 shrink-0 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute right-0 sm:left-0 sm:right-auto mt-2 w-64 bg-surface border border-border rounded-2xl shadow-xl py-2.5 z-40 animate-in fade-in slide-in-from-top-2 duration-150">
          <div className="px-3 pb-2 border-b border-border flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              Operating Regions
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={selectAll}
                aria-label="Select all regions"
                className="text-[10px] font-medium text-primary hover:underline cursor-pointer"
              >
                All
              </button>
              <span className="text-border text-xs">|</span>
              <button
                type="button"
                onClick={clearSelection}
                className="text-[10px] font-medium text-text-muted hover:text-text cursor-pointer"
              >
                Reset
              </button>
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto py-1 divide-y divide-border/40">
            {availableRegions.map((region) => {
              const isChecked = activeRegions.includes(region)
              return (
                <div
                  key={region}
                  onClick={() => toggleRegion(region)}
                  className="px-3 py-2 flex items-center justify-between text-xs hover:bg-surface-muted transition-colors cursor-pointer select-none"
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
                    <span className={`font-medium ${isChecked ? 'text-text font-semibold' : 'text-text-muted'}`}>
                      {region}
                    </span>
                  </div>
                  <span className="text-[10px] text-text-muted font-mono">Hub</span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
