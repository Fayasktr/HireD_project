import React from 'react'
import { Car } from 'lucide-react'
import type { Order } from '../Types'
import { getVehicleCardLabel, formatVehicleLabel } from '../Utils/OrderFormatters'

interface OrderVehicleDetailsProps {
  order: Order
}

export const OrderVehicleDetails: React.FC<OrderVehicleDetailsProps> = ({ order }) => {
  const plate = order.vehicle?.vehicleNumber || order.vehicleNumber
  const model = order.vehicle?.makeAndModel || order.makeAndModel || formatVehicleLabel(order.vehicleNeeded)
  const isAuto = order.gearType === 'AUTOMATIC' || order.automatic
  const isElectric = order.fuelType === 'ELECTRIC' || order.isElectric
  const rawFuel = order.fuelType

  // Formatted transmission label
  const transmissionLabel = isAuto ? 'Automatic' : 'Manual'
  // Formatted fuel label
  let fuelLabel = 'Diesel'
  if (isElectric) {
    fuelLabel = 'EV'
  } else if (rawFuel && rawFuel !== 'FUEL') {
    fuelLabel = rawFuel.charAt(0).toUpperCase() + rawFuel.slice(1).toLowerCase()
  }

  const combinedLabel = getVehicleCardLabel(order)

  return (
    <div className="flex items-start gap-2.5 min-w-0">
      <div className="w-8 h-8 rounded-lg bg-[#FAF5FF] text-[#7E22CE] flex items-center justify-center shrink-0 border border-[#F3E8FF] mt-0.5">
        <Car className="w-4 h-4" />
      </div>

      <div className="min-w-0 flex flex-col">
        <span className="text-[10px] font-semibold text-text-muted uppercase tracking-wider mb-1 block">
          Vehicle
        </span>

        {/* Plate & Model Group */}
        <div className="flex flex-col min-w-0">
          <span className="font-mono text-xs font-bold text-text tracking-tight truncate">
            {plate || '—'}
          </span>
          <span className="text-xs text-text-muted font-medium truncate max-w-[180px]" title={model}>
            {model}
          </span>
        </div>

        {/* Spec pills */}
        <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
          <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
            {transmissionLabel}
          </span>
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${
              isElectric
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-slate-100 text-slate-700 border-slate-200'
            }`}
          >
            {fuelLabel}
          </span>
        </div>

        {/* Accessible element for test suites: rendered exactly once */}
        <span className="sr-only">{combinedLabel}</span>
      </div>
    </div>
  )
}
