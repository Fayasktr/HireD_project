import { useMemo } from 'react'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { useRegionStore, SYSTEM_REGIONS } from '@/Store/UseRegionStore'
import { useRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'

export function useActiveRegions() {
  const admin = useAuthStore((state) => state.admin)
  const { can, isSuperAdmin } = usePermission()
  const { selectedRegions, setSelectedRegions, toggleRegion, selectAll, clearSelection } =
    useRegionStore()

  // Dynamic regions query from backend: GET /api/v1/staff/regions is accessible to all staff roles
  const { data: regionsData, isLoading: isLoadingRegions } = useRegionsQuery(
    admin ? { isActive: true, limit: 100 } : undefined
  )

  const adminRegions = admin?.regions
  const adminRegionIds = admin?.regionIds
  const regionsItems = regionsData?.items

  // Available regions scoped by user permissions (PRD FR-201 to FR-203)
  const availableRegions = useMemo<string[]>(() => {
    if (isSuperAdmin || can('regions:all')) {
      if (regionsItems && regionsItems.length > 0) {
        return regionsItems.map((r) => r.name)
      }
      return [...SYSTEM_REGIONS]
    }
    if (adminRegions && adminRegions.length > 0) {
      return adminRegions
    }
    if (adminRegionIds && adminRegionIds.length > 0 && regionsItems) {
      const mapped = regionsItems
        .filter((r) => adminRegionIds.includes(r.id))
        .map((r) => r.name)
      if (mapped.length > 0) return mapped
    }
    return [SYSTEM_REGIONS[0]] // Fallback to primary hub
  }, [adminRegionIds, adminRegions, can, isSuperAdmin, regionsItems])

  // Active regions currently applied for data table filtering
  const activeRegions = useMemo<string[]>(() => {
    if (selectedRegions.length === 0) {
      return availableRegions
    }
    // Only return selected regions that are actually within user's permitted regions
    const filtered = selectedRegions.filter((r) => availableRegions.includes(r))
    return filtered.length > 0 ? filtered : availableRegions
  }, [selectedRegions, availableRegions])

  const isAllSelected = activeRegions.length === availableRegions.length

  const regionQueryParam = useMemo(() => {
    return activeRegions.join(',')
  }, [activeRegions])

  return {
    availableRegions,
    activeRegions,
    selectedRegions,
    isAllSelected,
    regionQueryParam,
    isLoadingRegions,
    setSelectedRegions,
    toggleRegion,
    selectAll: () => selectAll(availableRegions),
    clearSelection,
  }
}
