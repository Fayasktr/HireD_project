export type OrderAnalyticsTimeframe = 'DAY' | 'WEEK' | 'MONTH' | 'YEAR'

export interface OrderAnalyticsPoint {
  label: string
  timestamp: string
  pending: number
  confirmed: number
  completed: number
  total: number
}

export interface OrderAnalyticsSummary {
  totalOrders: number
  pendingOrders: number
  confirmedOrders: number
  completedOrders: number
  fulfillmentRate: number
  trendPercentage: number
  peakPeriod: {
    label: string
    count: number
  }
}

export interface OrderAnalyticsResponse {
  timeframe: OrderAnalyticsTimeframe
  summary: OrderAnalyticsSummary
  points: OrderAnalyticsPoint[]
}
