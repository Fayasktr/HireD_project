import React from 'react'
import { Link } from 'react-router-dom'
import {
  Truck,
  IndianRupee,
  Building2,
  Users,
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
      <div className="grid grid-cols-2 min-[527px]:grid-cols-4 gap-2.5 sm:gap-3.5">
        {cards.map((card) => {
          const Icon = card.icon
          return (
            <Link
              key={card.id}
              to={card.link}
              data-testid={card.dataTestId}
              className="p-4 rounded-xl bg-surface border border-border flex items-center justify-between shadow-2xs hover:border-primary/40 hover:shadow-xs transition-all cursor-pointer group"
            >
              <div>
                <p className="text-[10px] sm:text-xs font-semibold text-text-muted uppercase tracking-wider group-hover:text-primary transition-colors">
                  {card.title}
                </p>
                <p className="text-xl font-bold text-text mt-0.5 sm:mt-1">
                  {card.value}
                </p>
                <p className="text-[10px] sm:text-[11px] text-text-muted mt-0.5">{card.subtext}</p>
              </div>
              <div
                className={`w-8 h-8 rounded-lg ${card.bgColor} ${card.borderColor} border flex items-center justify-center shrink-0 ${card.color} group-hover:scale-105 transition-transform`}
              >
                <Icon className="w-4 h-4" />
              </div>
            </Link>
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
            <span className="text-[11px] text-text-muted block font-medium">Active Trips</span>
            <span className="font-bold text-text">{stats.inTransitOrders} Active on Road</span>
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
