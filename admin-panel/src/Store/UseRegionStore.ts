import { create } from 'zustand'

export const SYSTEM_REGIONS = [
  'NCR',
  'Mumbai',
  'Bengaluru',
  'Chennai',
  'Hyderabad',
  'Kolkata',
] as const

export type SystemRegion = (typeof SYSTEM_REGIONS)[number]

export interface RegionState {
  /**
   * The list of currently active regions selected by the user.
   * If empty, indicates all assigned regions are included.
   */
  selectedRegions: string[]
  setSelectedRegions: (regions: string[]) => void
  toggleRegion: (region: string) => void
  selectAll: (allAvailable: string[]) => void
  clearSelection: () => void
}

export const useRegionStore = create<RegionState>((set) => ({
  selectedRegions: [], // default to all assigned regions
  setSelectedRegions: (regions: string[]) => set({ selectedRegions: regions }),
  toggleRegion: (region: string) =>
    set((state) => {
      const exists = state.selectedRegions.includes(region)
      if (exists) {
        return { selectedRegions: state.selectedRegions.filter((r) => r !== region) }
      }
      return { selectedRegions: [...state.selectedRegions, region] }
    }),
  selectAll: (allAvailable: string[]) => set({ selectedRegions: [...allAvailable] }),
  clearSelection: () => set({ selectedRegions: [] }),
}))
