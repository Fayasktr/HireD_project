export type DashboardTimeFilter = 'day' | 'month' | 'custom'

export interface DashboardFilterState {
  filterType: DashboardTimeFilter
  selectedDate: string // YYYY-MM-DD
  selectedMonth: string // YYYY-MM
  startDate: string // YYYY-MM-DD
  endDate: string // YYYY-MM-DD
}

export interface DashboardStatCardsData {
  totalOrders: number
  totalRevenue: number
  totalCompanies: number
  activeDrivers: number
  totalDrivers: number
  completedOrders: number
  inTransitOrders: number
  receivedOrders: number
  rejectedOrders: number
  averageOrderValue: number
}

export interface OrderChartDataPoint {
  slot: string // e.g. "09:00" or "Oct 24"
  label: string
  totalOrders: number
  completedOrders: number
  pendingOrders: number
  revenue: number
}

export interface OrdersChartSummary {
  peakSlot: string
  peakVolume: number
  totalWindowOrders: number
  totalWindowRevenue: number
  averageVolumePerSlot: number
}
