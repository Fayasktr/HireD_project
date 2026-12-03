import React from 'react'
import { MapPin, Check } from 'lucide-react'
import { useSafeRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'

export interface RegionMultiSelectProps {
  selectedIds: string[]
  onChange: (nextIds: string[]) => void
  error?: string
  label?: string
  helperText?: string
}

/**
 * Shared multi-select pill picker for assigning active operational regions to a B2B partner.
 */
export const RegionMultiSelect: React.FC<RegionMultiSelectProps> = ({
  selectedIds,
  onChange,
  error,
  label = 'Operating Regions',
  helperText = 'Select one or more active operational regions for this partner.',
}) => {
  const { data: regionsData, isLoading } = useSafeRegionsQuery({ isActive: true, limit: 100 })
  const regions = regionsData?.items || []

  const toggleRegion = (regionId: string) => {
    if (selectedIds.includes(regionId)) {
      onChange(selectedIds.filter((id) => id !== regionId))
    } else {
      onChange([...selectedIds, regionId])
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-bold uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-[#6F2794]" />
          <span>{label}</span>
        </label>
        {selectedIds.length > 0 && (
          <span className="text-[11px] font-semibold text-[#6F2794] bg-[#F3E8FA] px-2 py-0.5 rounded-md">
            {selectedIds.length} selected
          </span>
        )}
      </div>

      {isLoading ? (
        <p className="text-xs text-gray-400">Loading active regions...</p>
      ) : regions.length === 0 ? (
        <p className="text-xs text-gray-400 italic">No active operational regions configured.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {regions.map((region) => {
            const isSelected = selectedIds.includes(region.id)
            return (
              <button
                key={region.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => toggleRegion(region.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#6F2794] text-white border-[#6F2794] shadow-2xs'
                    : 'bg-white text-gray-700 border-gray-200 hover:border-[#6F2794]/40 hover:bg-[#FAF5FF]'
                }`}
              >
                {isSelected && <Check className="w-3.5 h-3.5" />}
                <span>{region.name}</span>
                <span className={`text-[10px] font-mono ${isSelected ? 'text-purple-200' : 'text-gray-400'}`}>
                  {region.code}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {helperText && !error && <p className="text-[11px] text-gray-400">{helperText}</p>}
      {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}
    </div>
  )
}
