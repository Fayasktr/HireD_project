import type { OrderAnalyticsResponse, OrderAnalyticsTimeframe } from '@/Features/Orders/Types/analytics.types'

export function getMockOrderAnalytics(timeframe: OrderAnalyticsTimeframe = 'WEEK'): OrderAnalyticsResponse {
  switch (timeframe) {
    case 'DAY': {
      const points = [
        { label: '02:00', timestamp: '2026-10-27T02:00:00.000Z', pending: 2, confirmed: 1, completed: 3, total: 6 },
        { label: '06:00', timestamp: '2026-10-27T06:00:00.000Z', pending: 5, confirmed: 6, completed: 8, total: 19 },
        { label: '10:00', timestamp: '2026-10-27T10:00:00.000Z', pending: 12, confirmed: 14, completed: 18, total: 44 },
        { label: '14:00', timestamp: '2026-10-27T14:00:00.000Z', pending: 9, confirmed: 16, completed: 22, total: 47 },
        { label: '18:00', timestamp: '2026-10-27T18:00:00.000Z', pending: 8, confirmed: 12, completed: 19, total: 39 },
        { label: '22:00', timestamp: '2026-10-27T22:00:00.000Z', pending: 3, confirmed: 5, completed: 7, total: 15 },
      ]
      const totalOrders = points.reduce((acc, p) => acc + p.total, 0)
      const pendingOrders = points.reduce((acc, p) => acc + p.pending, 0)
      const confirmedOrders = points.reduce((acc, p) => acc + p.confirmed, 0)
      const completedOrders = points.reduce((acc, p) => acc + p.completed, 0)
      const fulfillmentRate = totalOrders > 0 ? Number(((completedOrders / totalOrders) * 100).toFixed(1)) : 0

      return {
        timeframe: 'DAY',
        summary: {
          totalOrders,
          pendingOrders,
          confirmedOrders,
          completedOrders,
          fulfillmentRate,
          trendPercentage: 8.5,
          peakPeriod: {
            label: '14:00 (Peak Shift)',
            count: 47,
          },
        },
        points,
      }
    }

    case 'MONTH': {
      const points = [
        { label: 'Week 1', timestamp: '2026-10-01T00:00:00.000Z', pending: 28, confirmed: 54, completed: 92, total: 174 },
        { label: 'Week 2', timestamp: '2026-10-08T00:00:00.000Z', pending: 34, confirmed: 68, completed: 110, total: 212 },
        { label: 'Week 3', timestamp: '2026-10-15T00:00:00.000Z', pending: 39, confirmed: 76, completed: 128, total: 243 },
        { label: 'Week 4', timestamp: '2026-10-22T00:00:00.000Z', pending: 42, confirmed: 88, completed: 145, total: 275 },
      ]
      const totalOrders = points.reduce((acc, p) => acc + p.total, 0)
      const pendingOrders = points.reduce((acc, p) => acc + p.pending, 0)
      const confirmedOrders = points.reduce((acc, p) => acc + p.confirmed, 0)
      const completedOrders = points.reduce((acc, p) => acc + p.completed, 0)
      const fulfillmentRate = totalOrders > 0 ? Number(((completedOrders / totalOrders) * 100).toFixed(1)) : 0

      return {
        timeframe: 'MONTH',
        summary: {
          totalOrders,
          pendingOrders,
          confirmedOrders,
          completedOrders,
          fulfillmentRate,
          trendPercentage: 16.4,
          peakPeriod: {
            label: 'Week 4',
            count: 275,
          },
        },
        points,
      }
    }

    case 'YEAR': {
      const points = [
        { label: 'Jan', timestamp: '2026-01-01T00:00:00.000Z', pending: 85, confirmed: 180, completed: 320, total: 585 },
        { label: 'Feb', timestamp: '2026-02-01T00:00:00.000Z', pending: 92, confirmed: 195, completed: 340, total: 627 },
        { label: 'Mar', timestamp: '2026-03-01T00:00:00.000Z', pending: 110, confirmed: 230, completed: 410, total: 750 },
        { label: 'Apr', timestamp: '2026-04-01T00:00:00.000Z', pending: 105, confirmed: 220, completed: 395, total: 720 },
        { label: 'May', timestamp: '2026-05-01T00:00:00.000Z', pending: 124, confirmed: 250, completed: 460, total: 834 },
        { label: 'Jun', timestamp: '2026-06-01T00:00:00.000Z', pending: 130, confirmed: 270, completed: 490, total: 890 },
        { label: 'Jul', timestamp: '2026-07-01T00:00:00.000Z', pending: 145, confirmed: 290, completed: 520, total: 955 },
        { label: 'Aug', timestamp: '2026-08-01T00:00:00.000Z', pending: 160, confirmed: 310, completed: 580, total: 1050 },
        { label: 'Sep', timestamp: '2026-09-01T00:00:00.000Z', pending: 175, confirmed: 340, completed: 620, total: 1135 },
        { label: 'Oct', timestamp: '2026-10-01T00:00:00.000Z', pending: 190, confirmed: 380, completed: 690, total: 1260 },
      ]
      const totalOrders = points.reduce((acc, p) => acc + p.total, 0)
      const pendingOrders = points.reduce((acc, p) => acc + p.pending, 0)
      const confirmedOrders = points.reduce((acc, p) => acc + p.confirmed, 0)
      const completedOrders = points.reduce((acc, p) => acc + p.completed, 0)
      const fulfillmentRate = totalOrders > 0 ? Number(((completedOrders / totalOrders) * 100).toFixed(1)) : 0

      return {
        timeframe: 'YEAR',
        summary: {
          totalOrders,
          pendingOrders,
          confirmedOrders,
          completedOrders,
          fulfillmentRate,
          trendPercentage: 24.8,
          peakPeriod: {
            label: 'October',
            count: 1260,
          },
        },
        points,
      }
    }

    case 'WEEK':
    default: {
      const points = [
        { label: 'Mon 20', timestamp: '2026-10-20T00:00:00.000Z', pending: 6, confirmed: 11, completed: 19, total: 36 },
        { label: 'Tue 21', timestamp: '2026-10-21T00:00:00.000Z', pending: 8, confirmed: 14, completed: 23, total: 45 },
        { label: 'Wed 22', timestamp: '2026-10-22T00:00:00.000Z', pending: 5, confirmed: 16, completed: 26, total: 47 },
        { label: 'Thu 23', timestamp: '2026-10-23T00:00:00.000Z', pending: 9, confirmed: 18, completed: 30, total: 57 },
        { label: 'Fri 24', timestamp: '2026-10-24T00:00:00.000Z', pending: 12, confirmed: 22, completed: 34, total: 68 },
        { label: 'Sat 25', timestamp: '2026-10-25T00:00:00.000Z', pending: 7, confirmed: 15, completed: 28, total: 50 },
        { label: 'Sun 26', timestamp: '2026-10-26T00:00:00.000Z', pending: 4, confirmed: 9, completed: 18, total: 31 },
      ]
      const totalOrders = points.reduce((acc, p) => acc + p.total, 0)
      const pendingOrders = points.reduce((acc, p) => acc + p.pending, 0)
      const confirmedOrders = points.reduce((acc, p) => acc + p.confirmed, 0)
      const completedOrders = points.reduce((acc, p) => acc + p.completed, 0)
      const fulfillmentRate = totalOrders > 0 ? Number(((completedOrders / totalOrders) * 100).toFixed(1)) : 0

      return {
        timeframe: 'WEEK',
        summary: {
          totalOrders,
          pendingOrders,
          confirmedOrders,
          completedOrders,
          fulfillmentRate,
          trendPercentage: 12.3,
          peakPeriod: {
            label: 'Friday (68 Orders)',
            count: 68,
          },
        },
        points,
      }
    }
  }
}
