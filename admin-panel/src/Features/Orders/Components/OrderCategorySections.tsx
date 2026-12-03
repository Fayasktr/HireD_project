import React from 'react'
import { CheckSquare, ArrowLeftRight, PackageCheck, ShieldCheck } from 'lucide-react'
import type { Order, OrderVehicle } from '../Types'
import { formatVehicleLabel, formatIstTimestamp } from '../Utils/OrderFormatters'

interface VehicleSpecGridProps {
  vehicle?: OrderVehicle | null
  fallbackType?: string
  fallbackNumber?: string | null
  fallbackMakeModel?: string | null
  fallbackGear?: string | null
  fallbackAuto?: boolean
  fallbackFuel?: string | null
  fallbackElectric?: boolean
  labelPrefix?: string
}

export const VehicleSpecGrid: React.FC<VehicleSpecGridProps> = ({
  vehicle,
  fallbackType,
  fallbackNumber,
  fallbackMakeModel,
  fallbackGear,
  fallbackAuto,
  fallbackFuel,
  fallbackElectric,
  labelPrefix,
}) => {
  const plate = vehicle?.vehicleNumber || fallbackNumber || '—'
  const makeModel = vehicle?.makeAndModel || fallbackMakeModel
  const rawType = vehicle?.vehicleType || fallbackType
  const isAuto =
    vehicle?.transmission === 'AUTOMATIC' ||
    fallbackGear === 'AUTOMATIC' ||
    Boolean(fallbackAuto)
  const rawFuel = vehicle?.fuelType || fallbackFuel
  const isEv = rawFuel?.toUpperCase() === 'ELECTRIC' || Boolean(fallbackElectric)

  return (
    <div className="space-y-2">
      {labelPrefix && (
        <span className="text-[11px] font-semibold text-primary uppercase tracking-wider block">
          {labelPrefix}
        </span>
      )}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="p-2.5 rounded-lg bg-page/60 border border-border">
          <span className="text-[10px] font-medium text-text-muted uppercase">Vehicle</span>
          <p className="text-xs font-bold text-text mt-1">{formatVehicleLabel(rawType)}</p>
        </div>
        {makeModel && (
          <div className="p-2.5 rounded-lg bg-page/60 border border-border">
            <span className="text-[10px] font-medium text-text-muted uppercase">Make &amp; Model</span>
            <p className="text-xs font-bold text-text mt-1">{makeModel}</p>
          </div>
        )}
        <div className="p-2.5 rounded-lg bg-page/60 border border-border">
          <span className="text-[10px] font-medium text-text-muted uppercase">Gear</span>
          <p className="text-xs font-bold text-text mt-1">{isAuto ? 'Automatic' : 'Manual'}</p>
        </div>
        <div className="p-2.5 rounded-lg bg-page/60 border border-border">
          <span className="text-[10px] font-medium text-text-muted uppercase">Fuel</span>
          <p className="text-xs font-bold text-text mt-1">
            {isEv ? 'Electric (EV)' : rawFuel || 'Standard Fuel'}
          </p>
        </div>
        <div className={`p-2.5 rounded-lg bg-page/60 border border-border ${makeModel ? 'col-span-2' : ''}`}>
          <span className="text-[10px] font-medium text-text-muted uppercase">Vehicle Number</span>
          <p className="text-xs font-bold font-mono text-text mt-1">{plate}</p>
        </div>
      </div>
    </div>
  )
}

interface OrderCategorySectionsProps {
  order: Order
}

export const OrderCategorySections: React.FC<OrderCategorySectionsProps> = ({ order }) => {
  const category = order.category
  const details = order.categoryDetails

  if (category === 'OTHER_WORKS') {
    const checklist = details?.otherWorksDetails?.customChecklistConfig || order.customChecklistConfig || []
    const workType = details?.otherWorksDetails?.workType || order.workType
    const otpReq = details?.otherWorksDetails?.otpRequired ?? order.otpRequired ?? true

    return (
      <div className="bg-surface rounded-xl p-4 border border-border shadow-2xs space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-2">
          <CheckSquare className="w-4 h-4 text-primary" />
          Other Works Configuration
        </h4>
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="p-2.5 rounded-lg bg-page/60 border border-border">
            <span className="text-[10px] font-medium text-text-muted uppercase">Work Type</span>
            <p className="font-bold text-text mt-1">{workType || 'General Task'}</p>
          </div>
          <div className="p-2.5 rounded-lg bg-page/60 border border-border">
            <span className="text-[10px] font-medium text-text-muted uppercase">OTP Closure</span>
            <p className="font-bold text-text mt-1">{otpReq ? 'Required' : 'Not Required'}</p>
          </div>
        </div>
        {checklist.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-text-muted uppercase">
              Custom Driver Checklist ({checklist.length})
            </span>
            <ul className="space-y-1">
              {checklist.map((item, idx) => {
                const rawType = (item.type || 'checkbox').toLowerCase()
                const typeLabel =
                  rawType === 'photo'
                    ? 'Photo'
                    : rawType === 'text'
                      ? 'Text'
                      : rawType === 'number'
                        ? 'Number'
                        : 'Checkbox'
                return (
                  <li
                    key={item.id || `${item.label}-${idx}`}
                    className="text-xs px-2.5 py-1.5 rounded-lg bg-page/50 border border-border flex items-center justify-between gap-2"
                  >
                    <span className="text-text font-medium min-w-0 truncate">{item.label}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] uppercase font-semibold px-1.5 py-0.5 rounded bg-purple-50 text-primary border border-purple-200">
                        {typeLabel}
                      </span>
                      <span className="text-[10px] uppercase font-semibold text-text-muted">
                        {item.required ? 'Required' : 'Optional'}
                      </span>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </div>
    )
  }

  if (category === 'VEHICLE_CHANGE') {
    const vc = details?.vehicleChangeDetails
    if (!vc?.handoverChecklist && !vc?.reportingAt && !order.draftVehicleData) return null

    return (
      <div className="bg-surface rounded-xl p-4 border border-border shadow-2xs space-y-2.5 text-xs">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-2">
          <ArrowLeftRight className="w-4 h-4 text-primary" />
          Vehicle Swap Handover
        </h4>
        {vc?.handoverChecklist && (
          <p className="text-text font-medium">
            Key Handover Status:{' '}
            <span className={vc.keyHandoverConfirmed ? 'text-emerald-700 font-bold' : 'text-amber-700 font-semibold'}>
              {vc.keyHandoverConfirmed ? 'Confirmed' : 'Pending'}
            </span>
          </p>
        )}
        {order.draftVehicleData && (
          <p className="text-text-muted">
            Draft Return Vehicle:{' '}
            <span className="font-mono font-semibold text-text">
              {order.draftVehicleData.registrationNumber || 'Pending registration'}
            </span>
          </p>
        )}
      </div>
    )
  }

  if (category === 'RETURN') {
    const reporting = details?.returnDetails?.reportingAt || order.reportingAt
    return (
      <div className="bg-surface rounded-xl p-4 border border-border shadow-2xs space-y-2 text-xs">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-primary" />
          Yard Return Handover Rules
        </h4>
        <p className="text-text-muted">
          Yard Rule: <span className="font-semibold text-text">{order.yardRuleRequired === false ? 'Standard' : 'Mandatory Yard Verification'}</span>
        </p>
        {reporting && (
          <p className="text-text-muted">
            Driver Reporting Target:{' '}
            <span className="font-semibold text-text">{formatIstTimestamp(reporting)}</span>
          </p>
        )}
      </div>
    )
  }

  if (category === 'B2C' || order.entityType === 'B2C') {
    const b2c = details?.b2cDetails
    const b2cTrip = order.trip?.b2cDetail
    const packageName = b2c?.packageName || b2cTrip?.packageName
    const trackingToken = b2c?.trackingToken || b2cTrip?.trackingToken
    const extraPhone = b2c?.extraContactPhone || b2cTrip?.extraContactPhone

    return (
      <div className="bg-surface rounded-xl p-4 border border-border shadow-2xs space-y-2 text-xs">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-2">
          <PackageCheck className="w-4 h-4 text-primary" />
          B2C Retail Trip Configuration
        </h4>
        <div className="grid grid-cols-2 gap-2.5">
          <div className="p-2.5 rounded-lg bg-page/60 border border-border">
            <span className="text-[10px] font-medium text-text-muted uppercase">Trip Mode</span>
            <p className="font-bold text-text mt-1">
              {(b2c?.b2cType || order.b2cType) === 'ROUND_TRIP' ? 'Round Trip' : 'One Way'}
            </p>
          </div>
          {packageName && (
            <div className="p-2.5 rounded-lg bg-page/60 border border-border">
              <span className="text-[10px] font-medium text-text-muted uppercase">Package</span>
              <p className="font-bold text-text mt-1">{packageName}</p>
            </div>
          )}
        </div>
        {extraPhone && (
          <p className="text-text-muted">
            Alternate Phone: <span className="font-semibold text-text">{extraPhone}</span>
          </p>
        )}
        {trackingToken && (
          <p className="text-text-muted">
            Tracking Token: <span className="font-mono font-semibold text-text">{trackingToken}</span>
          </p>
        )}
      </div>
    )
  }

  return null
}
