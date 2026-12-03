import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import React, { useState } from 'react'
import { formatTime12h } from '@/Lib/Utils'
import {
  X,
  MapPin,
  Phone,
  Building2,
  Truck,
  Calendar,
  XCircle,
  Copy,
  Check,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  Pencil,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { Drawer } from '@/Components/Ui/Drawer'
import { MaskedAmount } from '@/Components/Ui/MaskedAmount'
import { Modal } from '@/Components/Ui/Modal'
import { formatPhoneNumber } from '@/Components/Ui'
import { useOrderDetail } from '@/Features/Orders/Hooks/UseOrderQueries'
import { useSafeRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import type { Order, DriverSuggestion } from '@/Features/Orders/Types'
import {
  formatDuration,
  formatOrderCategory,
  formatHumanReadableTimestamps,
  formatIstDate,
  formatIstTimestamp,
} from '../Utils/OrderFormatters'
import { OrderCategorySections, VehicleSpecGrid } from './OrderCategorySections'

interface OrderDetailDrawerProps {
  order: Order | null
  linkedOrderId: string | null
  isOpen: boolean
  onClose: () => void
  onAcceptOrder: (order: Order) => void
  onRejectOrder: (order: Order) => void
  onDispatchOrder: (order: Order, driver?: DriverSuggestion) => void
  onReassignDriver: (order: Order) => void
  onEditOrder?: (order: Order) => void
}


export const OrderDetailDrawer: React.FC<OrderDetailDrawerProps> = ({
  order,
  linkedOrderId,
  isOpen,
  onClose,
  onAcceptOrder,
  onRejectOrder,
  onDispatchOrder,
  onReassignDriver,
  onEditOrder,
}) => {
  const [copiedOtp, setCopiedOtp] = useState(false)
  const { can, hasRole } = usePermission()
  const isLinkedOrder = linkedOrderId !== null
  const isInvalidLink = isLinkedOrder && !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(linkedOrderId)
  const { data: detailData, isError, error, refetch, isFetching } = useOrderDetail(
    isInvalidLink ? '' : linkedOrderId ?? order?.id ?? '',
  )
  const activeOrder = detailData?.order ?? (isLinkedOrder ? null : order)
  const suggestedDrivers = detailData?.suggestedDrivers || []
  const { data: regionsData } = useSafeRegionsQuery({ isActive: true, limit: 100 })
  const orderRegion = activeOrder?.pickupRegionId
    ? regionsData?.items?.find((r) => r.id === activeOrder.pickupRegionId)
    : undefined

  if (!isOpen) return null

  if (!activeOrder) {
    return isLinkedOrder && (
      <Modal isOpen onClose={onClose} title="Order details">
        {isInvalidLink ? (
          <p role="alert" className="text-sm text-text">This order link is invalid.</p>
        ) : isError ? (
          <div className="space-y-3">
            <p role="alert" className="text-sm text-text">{getApiErrorMessage(error, 'Could not load this order.')}</p>
            <Button variant="outline" size="sm" disabled={isFetching} onClick={() => void refetch()}>
              Retry
            </Button>
          </div>
        ) : (
          <p role="status" className="text-sm text-text-muted">Loading order details…</p>
        )}
      </Modal>
    )
  }

  const isReceived = activeOrder.status === 'RECEIVED'
  const isCreditHeld = activeOrder.status === 'HELD_FOR_CREDIT_APPROVAL'
  const canDecide = isCreditHeld ? hasRole('SUPER_ADMIN', 'ADMIN') : can('orders:manage')
  const isAccepted = activeOrder.status === 'ACCEPTED'
  const isAssigned = activeOrder.status === 'ASSIGNED'
  const isRejected = activeOrder.status === 'REJECTED'
  const isCancelled = activeOrder.status === 'CANCELLED'
  const canEditOrder =
    can('orders:manage') &&
    Boolean(onEditOrder) &&
    !isRejected &&
    !isCancelled &&
    (!activeOrder.trip || activeOrder.trip.status === 'ASSIGNED')

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    setCopiedOtp(true)
    setTimeout(() => setCopiedOtp(false), 2000)
  }

  return (
    <Drawer
      isOpen={isOpen && Boolean(activeOrder)}
      onClose={onClose}
      ariaLabel={`Order ${activeOrder.orderCode}`}
    >
      {/* Header */}
          <div className="p-4 sm:p-6 border-b border-border bg-page/50 flex flex-wrap sm:flex-nowrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xl font-bold text-text tracking-tight">
                  {activeOrder.orderCode}
                </span>
                {activeOrder.category && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-info-bg text-primary border border-info-border">
                    {formatOrderCategory(activeOrder.category)}
                  </span>
                )}
                {isReceived && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                    New
                  </span>
                )}
                {isCreditHeld && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-600 animate-pulse" />
                    Credit Held
                  </span>
                )}
                {isAccepted && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Confirmed
                  </span>
                )}
                {isAssigned && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                    Assigned
                  </span>
                )}
                {isRejected && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                    Declined
                  </span>
                )}
                {orderRegion && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface border border-border text-[11px] font-semibold text-text-muted">
                    <MapPin className="w-3 h-3 text-primary shrink-0" />
                    {orderRegion.name}
                  </span>
                )}
              </div>
              <p className="text-xs text-text-muted mt-1">
                Booked via {activeOrder.source === 'PHONE_WHATSAPP' ? 'Phone / WhatsApp' : 'Corporate Portal'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {canEditOrder && onEditOrder && (
                <button
                  type="button"
                  onClick={() => onEditOrder(activeOrder)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-colors cursor-pointer"
                  title="Edit Order Details"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit Order
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="text-text-muted hover:text-text p-1.5 rounded-xl hover:bg-page transition-colors cursor-pointer"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            {/* Credit Limit Alert Banner */}
            {isCreditHeld && (
              <div className="bg-amber-50 rounded-xl p-4 border border-amber-200 flex items-start gap-3 shadow-2xs">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <h4 className="font-bold text-amber-900">Order Held for Credit Approval</h4>
                  <p className="text-amber-800 mt-1 leading-relaxed">
                    {activeOrder.creditHeldReason ||
                      "This booking exceeds the corporate partner's available revolving credit balance. An Administrator can approve this order with credit override, or decline the booking."}
                  </p>
                </div>
              </div>
            )}

            {/* Route & Distance Card */}
            <div className="bg-page/40 rounded-xl p-4 border border-border">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-3 flex items-center justify-between">
                <span>Route Details</span>
                <span className="text-indigo-600 font-bold">
                  {activeOrder.distanceKm} km
                  {formatDuration(activeOrder.etaMinutes) ? ` • ${formatDuration(activeOrder.etaMinutes)}` : ''}
                </span>
              </h4>

              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 mt-0.5">
                    <MapPin className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold text-text-muted uppercase">
                      {activeOrder.category === 'RETURN'
                        ? 'COLLECTION POINT'
                        : activeOrder.category === 'VEHICLE_CHANGE'
                          ? 'PRIMARY PICKUP'
                          : activeOrder.category === 'OTHER_WORKS'
                            ? 'VEHICLE COLLECTION'
                            : 'PICKUP'}
                    </span>
                    <p className="text-sm font-medium text-text mt-0.5 leading-snug">
                      {activeOrder.pickupAddress}
                    </p>
                    {activeOrder.pickupShortName && (
                      <span className="text-[11px] text-text-muted block mt-0.5">
                        Hub: {activeOrder.pickupShortName}
                      </span>
                    )}
                  </div>
                </div>

                <div className="ml-3 pl-3 border-l-2 border-dashed border-gray-200 py-1" />

                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                    <MapPin className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold text-text-muted uppercase">
                      {activeOrder.category === 'RETURN'
                        ? 'YARD DESTINATION'
                        : activeOrder.category === 'VEHICLE_CHANGE'
                          ? 'EXCHANGE / DROP DESTINATION'
                          : activeOrder.category === 'OTHER_WORKS'
                            ? 'WORKSHOP / DESTINATION'
                            : 'DELIVERY DESTINATION'}
                    </span>
                    <p className="text-sm font-medium text-text mt-0.5 leading-snug">
                      {activeOrder.dropAddress}
                    </p>
                    {activeOrder.dropShortName && (
                      <span className="text-[11px] text-text-muted block mt-0.5">
                        Hub: {activeOrder.dropShortName}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Corporate Partner & SPOC */}
            <div className="bg-surface rounded-xl p-4 border border-border shadow-2xs">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-3 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-gray-500" />
                Client Information
              </h4>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="text-[11px] text-text-muted">
                    {activeOrder.entityType === 'B2C' || activeOrder.category === 'B2C' ? 'Customer Account' : 'Company'}
                  </span>
                  <p className="text-sm font-semibold text-text mt-0.5">
                    {activeOrder.companyName || activeOrder.contactName || 'Direct Retail Booking'}
                  </p>
                  {activeOrder.contactEmail && (
                    <p className="text-xs text-text-muted mt-0.5 break-all">{activeOrder.contactEmail}</p>
                  )}
                </div>
                <div>
                  <span className="text-[11px] text-text-muted">
                    {activeOrder.category === 'RETURN'
                      ? 'Yard Receiver'
                      : activeOrder.entityType === 'B2C' || activeOrder.category === 'B2C'
                        ? 'Retail Customer'
                        : 'Contact Person'}
                  </span>
                  <p className="text-sm font-semibold text-text mt-0.5">
                    {activeOrder.contactName || '—'}
                  </p>
                  {activeOrder.contactPhone && (
                    <p className="text-xs text-text-muted flex items-center gap-1 mt-0.5">
                      <Phone className="w-3 h-3 text-gray-400" />
                      {formatPhoneNumber(activeOrder.contactPhone)}
                    </p>
                  )}
                  {(activeOrder.additionalPhones || []).map((extraPhone) => (
                    <p key={extraPhone} className="text-xs text-text-muted flex items-center gap-1 mt-0.5">
                      <Phone className="w-3 h-3 text-gray-400" />
                      {formatPhoneNumber(extraPhone)}
                    </p>
                  ))}
                </div>
              </div>
            </div>

            {/* Vehicle Details */}
            <div className="bg-surface rounded-xl p-4 border border-border shadow-2xs space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-2">
                <Truck className="w-4 h-4 text-gray-500" />
                Vehicle Details
              </h4>
              <VehicleSpecGrid
                vehicle={activeOrder.vehicle}
                fallbackType={activeOrder.vehicleNeeded}
                fallbackNumber={activeOrder.vehicleNumber}
                fallbackMakeModel={activeOrder.makeAndModel}
                fallbackGear={activeOrder.gearType}
                fallbackAuto={activeOrder.automatic}
                fallbackFuel={activeOrder.fuelType}
                fallbackElectric={activeOrder.isElectric}
                labelPrefix={activeOrder.category === 'VEHICLE_CHANGE' ? 'Primary Vehicle' : undefined}
              />
              {activeOrder.category === 'VEHICLE_CHANGE' &&
                (activeOrder.secondaryVehicle || activeOrder.draftVehicleData) && (
                  <div className="pt-3 border-t border-dashed border-border">
                    <VehicleSpecGrid
                      vehicle={activeOrder.secondaryVehicle}
                      fallbackType={activeOrder.draftVehicleData?.vehicleType || '—'}
                      fallbackNumber={activeOrder.draftVehicleData?.registrationNumber || 'Pending Verification'}
                      fallbackMakeModel={activeOrder.draftVehicleData?.makeAndModel}
                      fallbackGear={activeOrder.draftVehicleData?.transmission}
                      fallbackFuel={activeOrder.draftVehicleData?.fuelType}
                      labelPrefix="Return / Swap Vehicle"
                    />
                  </div>
                )}
            </div>

            <OrderCategorySections order={activeOrder} />

            {/* Schedule & Timing */}
            <div className="bg-surface rounded-xl p-4 border border-border shadow-2xs space-y-2.5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs text-text-muted font-medium">Scheduled Pickup</span>
                  <p className="text-sm font-bold text-text mt-0.5">
                    {activeOrder.scheduledDate
                      ? `${formatIstDate(activeOrder.scheduledDate)}${activeOrder.scheduledTime ? ` at ${formatTime12h(activeOrder.scheduledTime)}` : ''}`
                      : 'Flexible / Unscheduled'}
                  </p>
                  {activeOrder.reportingAt && (
                    <p className="text-xs text-indigo-700 font-medium mt-0.5">
                      Driver Reporting: {formatIstTimestamp(activeOrder.reportingAt)}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Pricing & Delivery Details */}
            <div className="bg-surface rounded-xl p-4 border border-border shadow-2xs">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                  Pricing
                </h4>
                
              </div>

              {activeOrder.fare ? (
                <div className="space-y-3">
                  <div className="p-3 bg-page/60 border border-border rounded-xl flex items-center justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-semibold text-text-muted uppercase">Confirmed Price</span>
                      <p className="text-lg font-bold text-text mt-0.5 tabular-nums">
                        <MaskedAmount
                          amount={
                            activeOrder.fare != null && !isNaN(Number(activeOrder.fare))
                              ? Math.round(Number(activeOrder.fare))
                              : activeOrder.fare
                          }
                          showLockIcon
                        />
                      </p>
                    </div>
                    {activeOrder.otpRequired === false ? (
                      <div className="text-right">
                        <span className="text-[11px] font-semibold text-text-muted uppercase">Closure Verification</span>
                        <p className="text-xs font-semibold text-slate-600 mt-0.5">OTP Not Required</p>
                      </div>
                    ) : (() => {
                      const resolvedOtp =
                        activeOrder.category === 'RETURN'
                          ? activeOrder.yardReceiverOtp || activeOrder.deliveryOtp
                          : activeOrder.entityType === 'B2C' || activeOrder.category === 'B2C'
                            ? activeOrder.b2cLinkOtp || activeOrder.deliveryOtp
                            : activeOrder.deliveryOtp
                      const otpLabel =
                        activeOrder.category === 'RETURN'
                          ? 'Yard Receiver OTP'
                          : activeOrder.entityType === 'B2C' || activeOrder.category === 'B2C'
                            ? 'Customer Link OTP'
                            : 'Delivery OTP'
                      if (!resolvedOtp) return null
                      return (
                        <div className="text-right">
                          <span className="text-[11px] font-semibold text-text-muted uppercase">{otpLabel}</span>
                          <div className="flex items-center gap-1.5 mt-0.5 justify-end">
                            <span className="text-base font-mono font-bold tracking-widest text-primary bg-info-bg px-2.5 py-0.5 rounded-lg border border-info-border">
                              {resolvedOtp}
                            </span>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(resolvedOtp)}
                              className="p-1.5 rounded-lg text-primary hover:bg-info-bg transition-colors cursor-pointer"
                              title="Copy OTP"
                            >
                              {copiedOtp ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>
                      )
                    })()}
                  </div>

                  {activeOrder.fareAdjustmentReason && (
                    <div className="p-2.5 rounded-lg bg-warning-bg border border-warning-border text-xs text-warning-text">
                      <span className="font-semibold">Fare Adjustment Note: </span>
                      {formatHumanReadableTimestamps(activeOrder.fareAdjustmentReason)}
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-3.5 bg-warning-bg border border-warning-border rounded-xl flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-warning-text">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Rate has not been confirmed yet.</span>
                  </div>
                  {canDecide && (isReceived || isCreditHeld) && (
                    <Button
                      size="sm"
                      className="cursor-pointer"
                      onClick={() => onAcceptOrder(activeOrder)}
                    >
                      {isCreditHeld ? 'Approve (Credit Override)' : 'Approve Request'}
                    </Button>
                  )}
                </div>
              )}
            </div>

            {/* Assigned Driver Section */}
            {isAssigned ? (
              <div className="bg-surface rounded-xl p-4 border border-border shadow-2xs">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-2 flex items-center gap-2">
                  <Truck className="w-4 h-4 text-primary" />
                  Assigned Driver
                </h4>
                <div className="flex items-center justify-between gap-3 mt-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-text truncate">{activeOrder.driverName || '—'}</p>
                    <p className="text-xs text-text-muted mt-0.5">{activeOrder.driverPhone || '—'}</p>
                  </div>
                  {can('orders:manage') && (
                    <Button
                      size="sm"
                      className="cursor-pointer shrink-0"
                      onClick={() => onReassignDriver(activeOrder)}
                    >
                      <RotateCcw className="w-3.5 h-3.5 mr-1" />
                      Reassign Driver
                    </Button>
                  )}
                </div>
              </div>
            ) : can('orders:manage') && suggestedDrivers.length > 0 && isAccepted ? (
              <div className="bg-surface rounded-xl p-4 border border-border shadow-2xs">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-3 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-primary font-semibold">
                    <Sparkles className="w-3.5 h-3.5 text-primary" />
                    Available Drivers Nearby
                  </span>
                  <span className="text-[11px] text-text-muted">Proximity match</span>
                </h4>

                <div className="space-y-2">
                  {suggestedDrivers.slice(0, 3).map((driver) => (
                    <div
                      key={driver.id}
                      className="p-3 rounded-lg border border-border hover:border-info-border bg-page/40 flex items-center justify-between transition-colors"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-text">{driver.fullName}</span>
                          {driver.rating != null ? (
                            <span className="text-[10px] px-1.5 py-0.2 bg-amber-100 text-amber-800 rounded font-bold">
                              ★ {driver.rating.toFixed(1)}
                            </span>
                          ) : null}
                        </div>
                        <p className="text-xs text-text-muted mt-0.5">
                          {driver.vehiclePlate || driver.vehicleNumber || '—'}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        className="cursor-pointer"
                        onClick={() => onDispatchOrder(activeOrder, driver)}
                      >
                        Assign
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Rejection Justification */}
            {isRejected && activeOrder.rejectionReason && (
              <div className="bg-danger-bg rounded-xl p-4 border border-danger-border">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-danger-text mb-1 flex items-center gap-1.5">
                  <XCircle className="w-4 h-4 text-danger" />
                  Decline Reason
                </h4>
                <p className="text-sm text-danger-text mt-1 leading-relaxed">{activeOrder.rejectionReason}</p>
              </div>
            )}

            {/* Special Instructions & Notes */}
            {activeOrder.notes && (
              <div className="bg-surface rounded-xl p-4 border border-border shadow-2xs">
                <span className="text-xs font-semibold uppercase tracking-wider text-text-muted block mb-1">
                  Handling Notes
                </span>
                <p className="text-xs text-text leading-relaxed">{activeOrder.notes}</p>
              </div>
            )}
          </div>

          {/* Footer Action Bar */}
          <div className="p-4 border-t border-border bg-surface flex flex-wrap items-center justify-end gap-2.5">
            {canDecide && (isReceived || isCreditHeld) && (
              <>
                <Button
                  variant="secondary"
                  className="text-danger-text border-danger-border hover:bg-danger-bg cursor-pointer"
                  onClick={() => onRejectOrder(activeOrder)}
                >
                  Decline Order
                </Button>
                <Button
                  className="cursor-pointer"
                  onClick={() => onAcceptOrder(activeOrder)}
                >
                  {isCreditHeld ? 'Approve (Credit Override)' : 'Approve Request'}
                </Button>
              </>
            )}

            {isAccepted && can('orders:manage') && (
              <Button
                className="cursor-pointer"
                onClick={() => onDispatchOrder(activeOrder)}
              >
                Assign Driver
              </Button>
            )}

            <Button variant="ghost" onClick={onClose} className="cursor-pointer">
              Close
            </Button>
          </div>
    </Drawer>
  )
}
