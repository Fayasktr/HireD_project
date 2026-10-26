import React from 'react'
import { Link } from 'react-router-dom'
import {
  Truck,
  IndianRupee,
  Building2,
  Users,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Sparkles,
} from 'lucide-react'
import { ORDERS, COMPANIES, DRIVERS, INVOICES } from '@/Lib/Constants'
import type { DashboardStatCardsData } from '../Types'

interface DashboardStatCardsProps {
  stats: DashboardStatCardsData
  isLoading?: boolean
}

export const DashboardStatCards: React.FC<DashboardStatCardsProps> = ({ stats, isLoading }) => {
  const cards = [
    {
      id: 'total-orders',
      title: 'Total Orders',
      value: isLoading ? '...' : stats.totalOrders.toLocaleString('en-IN'),
      subtext: `${stats.completedOrders} Approved • ${stats.receivedOrders} Pending`,
      icon: Truck,
      color: 'text-primary',
      bgColor: 'bg-primary/10',
      borderColor: 'border-primary/20',
      link: ORDERS,
      linkLabel: 'Orders Inbox',
      dataTestId: 'stat-card-total-orders',
    },
    {
      id: 'total-revenue',
      title: 'Total Revenue',
      value: isLoading ? '...' : `₹${stats.totalRevenue.toLocaleString('en-IN')}`,
      subtext: `Avg Order: ₹${stats.averageOrderValue.toLocaleString('en-IN')}`,
      icon: IndianRupee,
      color: 'text-emerald-600',
      bgColor: 'bg-emerald-50',
      borderColor: 'border-emerald-200',
      link: INVOICES,
      linkLabel: 'Billing & Invoices',
      dataTestId: 'stat-card-total-revenue',
    },
    {
      id: 'total-companies',
      title: 'Total Companies',
      value: isLoading ? '...' : stats.totalCompanies.toLocaleString('en-IN'),
      subtext: 'Registered Corporate Partners',
      icon: Building2,
      color: 'text-indigo-600',
      bgColor: 'bg-indigo-50',
      borderColor: 'border-indigo-200',
      link: COMPANIES,
      linkLabel: 'B2B Accounts',
      dataTestId: 'stat-card-total-companies',
    },
    {
      id: 'active-drivers',
      title: 'Active Fleet Drivers',
      value: isLoading ? '...' : `${stats.activeDrivers} / ${stats.totalDrivers}`,
      subtext: 'Online for Live Dispatch',
      icon: Users,
      color: 'text-purple-600',
      bgColor: 'bg-purple-50',
      borderColor: 'border-purple-200',
      link: DRIVERS,
      linkLabel: 'Fleet Roster',
      dataTestId: 'stat-card-active-drivers',
    },
  ]

  const completionRate =
    stats.totalOrders > 0
      ? Math.round((stats.completedOrders / stats.totalOrders) * 100)
      : 100

  return (
    <div className="space-y-4">
      {/* 4 Main View Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => {
          const Icon = card.icon
          return (
            <div
              key={card.id}
              data-testid={card.dataTestId}
              className={`p-5 rounded-2xl bg-surface border ${card.borderColor} shadow-xs hover:shadow-md transition-all flex flex-col justify-between group`}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                    {card.title}
                  </span>
                  <div
                    className={`w-9 h-9 rounded-xl ${card.bgColor} ${card.color} flex items-center justify-center shrink-0 shadow-2xs`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                </div>

                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold tracking-tight text-text">
                    {card.value}
                  </span>
                </div>

                <p className="text-xs text-text-muted mt-1 leading-snug">{card.subtext}</p>
              </div>

              <div className="pt-4 mt-3 border-t border-border/60 flex items-center justify-between">
                <span className="text-[11px] font-medium text-text-muted">Quick View</span>
                <Link
                  to={card.link}
                  className="text-xs font-semibold text-primary hover:text-primary-hover flex items-center gap-1 group-hover:translate-x-0.5 transition-transform"
                >
                  <span>{card.linkLabel}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )
        })}
      </div>

      {/* Secondary Operational Highlights Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-surface border border-border p-3.5 rounded-2xl shadow-2xs text-xs">
        <div className="flex items-center gap-2.5 px-3 py-1">
          <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[11px] text-text-muted block font-medium">Order Fulfillment</span>
            <span className="font-bold text-text">{completionRate}% Completed / Approved</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 px-3 py-1 border-t sm:border-t-0 sm:border-l border-border">
          <div className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[11px] text-text-muted block font-medium">In-Transit Freight</span>
            <span className="font-bold text-text">{stats.inTransitOrders} Active Haul Trips</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 px-3 py-1 border-t sm:border-t-0 sm:border-l border-border">
          <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[11px] text-text-muted block font-medium">Average Order Size</span>
            <span className="font-bold text-text font-mono">₹{stats.averageOrderValue.toLocaleString('en-IN')}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
