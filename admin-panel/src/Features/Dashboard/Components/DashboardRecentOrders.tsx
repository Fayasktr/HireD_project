import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, MapPin, Building2, Clock, CheckCircle2, AlertCircle } from 'lucide-react'
import { ORDERS } from '@/Lib/Constants'
import type { Order } from '@/Features/Orders/Types'

interface DashboardRecentOrdersProps {
  orders: Order[]
}

export const DashboardRecentOrders: React.FC<DashboardRecentOrdersProps> = ({ orders }) => {
  return (
    <div className="p-6 rounded-2xl bg-surface border border-border shadow-xs space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-text">Recent Operations Feed</h3>
          <p className="text-xs text-text-muted mt-0.5">Live stream of incoming and active fleet orders.</p>
        </div>
        <Link
          to={ORDERS}
          className="text-xs font-semibold text-primary hover:text-primary-hover flex items-center gap-1"
        >
          <span>View All Orders</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="divide-y divide-border/60">
        {orders.length === 0 ? (
          <div className="py-8 text-center text-xs text-text-muted">
            No orders recorded in current timeframe.
          </div>
        ) : (
          orders.map((order) => {
            const isCompleted = order.status === 'COMPLETED'
            const isApproved = order.status === 'ACCEPTED' || order.status === 'ASSIGNED'
            const isReceived = order.status === 'RECEIVED' || order.status === 'DRAFT'
            const isSuccess = isCompleted || isApproved

            return (
              <div key={order.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-text truncate">{order.orderCode}</span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.2 rounded-full text-[10px] font-bold ${
                        isSuccess
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : isReceived
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {isSuccess ? (
                        <CheckCircle2 className="w-2.5 h-2.5" />
                      ) : isReceived ? (
                        <Clock className="w-2.5 h-2.5" />
                      ) : (
                        <AlertCircle className="w-2.5 h-2.5" />
                      )}
                      <span>{order.status}</span>
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-text-muted">
                    <span className="flex items-center gap-1 truncate max-w-[160px]">
                      <Building2 className="w-3 h-3 text-gray-400 shrink-0" />
                      {order.companyName}
                    </span>
                    <span className="flex items-center gap-1 truncate max-w-[200px]">
                      <MapPin className="w-3 h-3 text-gray-400 shrink-0" />
                      {order.pickupAddress.split(',')[0]} → {order.dropAddress.split(',')[0]}
                    </span>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="font-bold text-text font-mono text-sm block">
                    ₹{(order.fare || order.amount || 0).toLocaleString('en-IN')}
                  </span>
                  <span className="text-[10px] text-text-muted">
                    {order.scheduledDate || 'Today'}
                  </span>
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
