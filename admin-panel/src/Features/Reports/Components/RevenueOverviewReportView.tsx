import { Link } from 'react-router-dom'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import { Building2, IndianRupee, TrendingUp, Wallet, ArrowUpRight, BarChart3 } from 'lucide-react'
import { COMPANIES } from '@/Lib/Constants'
import type { RevenueSummaryReportResponse } from '../Types'

interface RevenueOverviewReportViewProps {
  data?: RevenueSummaryReportResponse
  isLoading?: boolean
  canViewPrices?: boolean
}

const formatInr = (value: number) =>
  `₹${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export function RevenueOverviewReportView({
  data,
  isLoading,
  canViewPrices = true,
}: RevenueOverviewReportViewProps) {
  if (isLoading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-center">
        <div className="w-8 h-8 border-3 border-primary/20 border-t-primary rounded-full animate-spin mb-3" />
        <span className="text-sm font-medium text-text-muted">
          Calculating gross revenue, driver payouts, and platform margin...
        </span>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="py-16 px-6 bg-surface rounded-2xl border border-border shadow-2xs flex flex-col items-center justify-center text-center">
        <div className="w-11 h-11 rounded-2xl bg-page border border-border flex items-center justify-center mb-3">
          <BarChart3 className="w-5 h-5 text-text-muted" />
        </div>
        <h3 className="text-sm font-bold text-text">No Revenue Data Available</h3>
        <p className="text-xs text-text-muted mt-1 max-w-sm">
          No billed trips or revenue entries were found for the selected date range or region.
        </p>
      </div>
    )
  }

  if (!canViewPrices) {
    return (
      <div className="py-16 text-center text-text-muted text-sm bg-surface rounded-2xl border border-border p-8">
        Financial revenue metrics are restricted to authorized accounts and leadership roles.
      </div>
    )
  }

  const { summary, trend, channelSplit, topClients } = data

  return (
    <div className="space-y-6">
      {/* 4 Core Financial KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-3 sm:p-4 rounded-2xl bg-surface border border-border shadow-2xs min-w-0">
          <div className="flex items-center justify-between gap-1.5 mb-1.5">
            <span className="text-[11px] sm:text-xs font-semibold text-text-muted truncate">Gross Revenue</span>
            <IndianRupee className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-primary shrink-0" />
          </div>
          <div className="text-base sm:text-xl font-bold text-text tracking-tight tabular-nums truncate">
            {formatInr(summary.grossRevenue)}
          </div>
          <p className="text-[10px] sm:text-[11px] text-text-muted mt-1 tabular-nums leading-snug">
            {summary.billedTripsCount} billed trips • Avg {formatInr(summary.averageRevenuePerTrip)}/trip
          </p>
        </div>

        <div className="p-3 sm:p-4 rounded-2xl bg-surface border border-border shadow-2xs min-w-0">
          <div className="flex items-center justify-between gap-1.5 mb-1.5">
            <span className="text-[11px] sm:text-xs font-semibold text-text-muted truncate">Driver Payouts & Expenses</span>
            <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-warning shrink-0" />
          </div>
          <div className="text-base sm:text-xl font-bold text-text tracking-tight tabular-nums truncate">
            {formatInr(summary.driverPayouts + summary.approvedExpenses)}
          </div>
          <p className="text-[10px] sm:text-[11px] text-text-muted mt-1 tabular-nums leading-snug">
            Payouts {formatInr(summary.driverPayouts)} • Expenses {formatInr(summary.approvedExpenses)}
          </p>
        </div>

        <div className="p-3 sm:p-4 rounded-2xl bg-success-bg/40 border border-success-border/60 shadow-2xs min-w-0">
          <div className="flex items-center justify-between gap-1.5 mb-1.5">
            <span className="text-[11px] sm:text-xs font-semibold text-success truncate">Net Platform Margin</span>
            <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-success-bg text-success border border-success-border tabular-nums shrink-0">
              {summary.marginPercent.toFixed(1)}%
            </span>
          </div>
          <div className="text-base sm:text-xl font-bold text-success tracking-tight tabular-nums truncate">
            {formatInr(summary.netMargin)}
          </div>
          <p className="text-[10px] sm:text-[11px] text-text-muted mt-1 flex items-center gap-1 leading-snug">
            <TrendingUp className="w-3 h-3 text-success shrink-0" />
            <span>Revenue minus payouts & expenses</span>
          </p>
        </div>

        <div className="p-3 sm:p-4 rounded-2xl bg-surface border border-border shadow-2xs min-w-0">
          <div className="flex items-center justify-between gap-1.5 mb-1.5">
            <span className="text-[11px] sm:text-xs font-semibold text-text-muted truncate">Payout Settlement</span>
          </div>
          <div className="text-base sm:text-xl font-bold text-text tracking-tight tabular-nums truncate">
            {formatInr(summary.pendingPayouts)}
          </div>
          <p className="text-[10px] sm:text-[11px] text-text-muted mt-1 tabular-nums leading-snug">
            Pending • Disbursed {formatInr(summary.disbursedPayouts)}
          </p>
        </div>
      </div>

      {/* Revenue Trend + Channel Mix */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-5 rounded-2xl bg-surface border border-border shadow-2xs">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-border/80">
            <div>
              <h3 className="text-sm font-bold text-text">Daily Revenue & Net Margin (IST)</h3>
              <p className="text-xs text-text-muted mt-0.5">
                Gross billed revenue compared with net platform margin
              </p>
            </div>
          </div>

          {trend.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-text-muted">
              No daily trend data in this date range.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8E4EE" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#6E687A' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#6E687A' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '0.75rem',
                      border: '1px solid #E8E4EE',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="grossRevenue" name="Gross Revenue (₹)" fill="#6F2794" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="netMargin" name="Net Margin (₹)" fill="#10B981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* B2B vs B2C Channel Split */}
        <div className="p-5 rounded-2xl bg-surface border border-border shadow-2xs flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-text">Revenue Channel Mix</h3>
            <p className="text-xs text-text-muted mt-0.5 mb-5">
              B2B corporate contracts vs. direct B2C orders
            </p>

            <div className="space-y-4">
              {channelSplit.map((item) => (
                <div key={item.channel} className="p-3.5 rounded-xl bg-page border border-border">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-text">{item.label}</span>
                    <span className="text-xs font-bold text-primary tabular-nums">{item.percentage.toFixed(1)}%</span>
                  </div>
                  <div className="text-base font-bold text-text tabular-nums mb-2">
                    {formatInr(item.revenue)}
                  </div>
                  <div className="w-full h-1.5 bg-surface-muted rounded-full overflow-hidden mb-1.5">
                    <div
                      className={`h-full rounded-full ${item.channel === 'B2B' ? 'bg-primary' : 'bg-info'}`}
                      style={{ width: `${Math.min(100, Math.max(0, item.percentage))}%` }}
                    />
                  </div>
                  <span className="text-[11px] text-text-muted tabular-nums">
                    {item.tripsCount} billed trips
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Top Revenue Clients */}
      <div className="rounded-2xl bg-surface border border-border overflow-hidden shadow-2xs">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-text">Top Revenue Clients</h3>
            <p className="text-xs text-text-muted mt-0.5">Highest-billing corporate partners in the selected window</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-muted/50 border-b border-border text-[11px] uppercase tracking-wider font-semibold text-text-muted">
                <th className="py-3 px-4">Company</th>
                <th className="py-3 px-4 text-right">Billed Trips</th>
                <th className="py-3 px-4 text-right">Revenue</th>
                <th className="py-3 px-4 text-right">Revenue Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70 text-sm">
              {topClients.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-text-muted text-sm">
                    No corporate revenue recorded for this period.
                  </td>
                </tr>
              ) : (
                topClients.map((client) => (
                  <tr key={client.companyId} className="hover:bg-page/60 transition-colors">
                    <td className="py-3 px-4">
                      <Link
                        to={`${COMPANIES}/${client.companyId}`}
                        className="inline-flex items-center gap-1.5 font-semibold text-text hover:text-primary transition-colors"
                      >
                        <Building2 className="w-3.5 h-3.5 text-text-muted" />
                        <span>{client.companyName}</span>
                        <ArrowUpRight className="w-3.5 h-3.5 text-text-muted" />
                      </Link>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-text-muted">{client.tripsCount}</td>
                    <td className="py-3 px-4 text-right font-bold tabular-nums text-text">
                      {formatInr(client.revenue)}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">
                      <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-info-bg text-primary border border-info-border">
                        {client.sharePercent.toFixed(1)}%
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
