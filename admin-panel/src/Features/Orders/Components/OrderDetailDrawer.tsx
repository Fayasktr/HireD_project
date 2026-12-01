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
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import type { Order, DriverSuggestion } from '@/Features/Orders/Types'
import { getVehicleCardLabel } from '../Utils/OrderFormatters'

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
              <div className="flex items-center gap-2">
                <span className="text-xl font-bold text-text tracking-tight">
                  {activeOrder.orderCode}
                </span>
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
              </div>
              <p className="text-xs text-text-muted mt-1">
                Booked via {activeOrder.source === 'PHONE_WHATSAPP' ? 'Phone / WhatsApp' : 'Corporate Portal'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {can('orders:manage') && activeOrder.source === 'PHONE_WHATSAPP' && onEditOrder && (
                <button
                  type="button"
                  onClick={() => onEditOrder(activeOrder)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-colors cursor-pointer"
                  title="Edit Phone / WhatsApp Order"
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
                    This booking exceeds the corporate partner&apos;s available revolving credit balance.
                    An Administrator can approve this order with credit override, or decline the booking.
                  </p>
                </div>
              </div>
            )}

            {/* Route & Distance Card */}
            <div className="bg-page/40 rounded-xl p-4 border border-border">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-3 flex items-center justify-between">
                <span>Route Details</span>
                <span className="text-indigo-600 font-bold">{activeOrder.distanceKm} km • ~{activeOrder.etaMinutes} mins</span>
              </h4>

              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 mt-0.5">
                    <MapPin className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold text-text-muted uppercase">PICKUP</span>
                    <p className="text-sm font-medium text-text mt-0.5 leading-snug">{activeOrder.pickupAddress}</p>
                  </div>
                </div>

                <div className="ml-3 pl-3 border-l-2 border-dashed border-gray-200 py-1" />

                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                    <MapPin className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold text-text-muted uppercase">DELIVERY DESTINATION</span>
                    <p className="text-sm font-medium text-text mt-0.5 leading-snug">{activeOrder.dropAddress}</p>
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
                  <span className="text-[11px] text-text-muted">Company</span>
                  <p className="text-sm font-semibold text-text mt-0.5">{activeOrder.companyName}</p>
                </div>
                <div>
                  <span className="text-[11px] text-text-muted">Contact Person</span>
                  <p className="text-sm font-semibold text-text mt-0.5">
                    {activeOrder.contactName || '—'}
                  </p>
                  {activeOrder.contactPhone && (
                    <p className="text-xs text-text-muted flex items-center gap-1 mt-0.5">
                      <Phone className="w-3 h-3 text-gray-400" />
                      {formatPhoneNumber(activeOrder.contactPhone)}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Vehicle Details */}
            <div className="bg-surface rounded-xl p-4 border border-border shadow-2xs">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-3 flex items-center gap-2">
                <Truck className="w-4 h-4 text-gray-500" />
                Vehicle Details
              </h4>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-2.5 rounded-lg bg-page/60 border border-border">
                  <span className="text-[10px] font-medium text-text-muted uppercase">Vehicle</span>
                  <p className="text-xs font-bold text-text mt-1">{getVehicleCardLabel(activeOrder)}</p>
                </div>
                {(activeOrder.vehicle?.makeAndModel || activeOrder.makeAndModel) && (
                  <div className="p-2.5 rounded-lg bg-page/60 border border-border">
                    <span className="text-[10px] font-medium text-text-muted uppercase">Make & Model</span>
                    <p className="text-xs font-bold text-text mt-1">
                      {activeOrder.vehicle?.makeAndModel || activeOrder.makeAndModel}
                    </p>
                  </div>
                )}
                <div className="p-2.5 rounded-lg bg-page/60 border border-border">
                  <span className="text-[10px] font-medium text-text-muted uppercase">Gear</span>
                  <p className="text-xs font-bold text-text mt-1">
                    {activeOrder.gearType === 'AUTOMATIC' || activeOrder.automatic ? 'Automatic' : 'Manual'}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-page/60 border border-border">
                  <span className="text-[10px] font-medium text-text-muted uppercase">Fuel</span>
                  <p className="text-xs font-bold text-text mt-1">
                    {activeOrder.fuelType === 'ELECTRIC' || activeOrder.isElectric
                      ? 'Electric (EV)'
                      : activeOrder.fuelType || 'Standard Fuel'}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-page/60 border border-border">
                  <span className="text-[10px] font-medium text-text-muted uppercase">Vehicle Number</span>
                  <p className="text-xs font-bold font-mono text-text mt-1">
                    {activeOrder.vehicle?.vehicleNumber || activeOrder.vehicleNumber || '—'}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-page/60 border border-border">
                  <span className="text-[10px] font-medium text-text-muted uppercase">Package Weight</span>
                  <p className="text-xs font-bold text-text mt-1">{activeOrder.cargoWeightKg.toLocaleString()} kg</p>
                </div>
                <div className={`p-2.5 rounded-lg bg-page/60 border border-border ${
                  (activeOrder.vehicle?.makeAndModel || activeOrder.makeAndModel) ? 'col-span-2' : ''
                }`}>
                  <span className="text-[10px] font-medium text-text-muted uppercase">Item Category</span>
                  <p className="text-xs font-bold text-text mt-1">{activeOrder.goodsType.replace(/_/g, ' ')}</p>
                </div>
              </div>
            </div>

            {/* Schedule & Timing */}
            <div className="bg-surface rounded-xl p-4 border border-border shadow-2xs flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs text-text-muted font-medium">Scheduled Pickup</span>
                  <p className="text-sm font-bold text-text mt-0.5">
                    {activeOrder.scheduledDate} at {formatTime12h(activeOrder.scheduledTime)}
                  </p>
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
                  <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-semibold text-emerald-800 uppercase">Confirmed Price</span>
                      <p className="text-lg font-bold text-emerald-950 mt-0.5">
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
                    {activeOrder.deliveryOtp && (
                      <div className="text-right">
                        <span className="text-[11px] font-semibold text-emerald-800 uppercase">Delivery OTP</span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-base font-mono font-bold tracking-widest text-emerald-900 bg-white px-2 py-0.5 rounded border border-emerald-300">
                            {activeOrder.deliveryOtp}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(activeOrder.deliveryOtp!)}
                            className="p-1 rounded text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer"
                            title="Copy OTP"
                          >
                            {copiedOtp ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {activeOrder.fareAdjustmentReason && (
                    <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                      <span className="font-semibold">Fare Adjustment Note: </span>
                      {activeOrder.fareAdjustmentReason}
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-3.5 bg-amber-50/80 border border-amber-200 rounded-xl flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs text-amber-800">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Rate has not been confirmed yet.</span>
                  </div>
                  {canDecide && (isReceived || isCreditHeld) && (
                    <Button
                      size="sm"
                      className="bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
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
              <div className="bg-emerald-50/50 rounded-xl p-4 border border-emerald-200">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-emerald-900 mb-2 flex items-center gap-2">
                  <Truck className="w-4 h-4 text-emerald-700" />
                  Assigned Driver
                </h4>
                <div className="flex items-center justify-between mt-2">
                  <div>
                    <p className="text-sm font-bold text-text">{activeOrder.driverName || '—'}</p>
                    <p className="text-xs text-text-muted mt-0.5">{activeOrder.driverPhone || '—'}</p>
                  </div>
                  {can('orders:manage') && (
                    <Button
                      size="sm"
                      className="bg-primary hover:bg-primary-hover active:bg-primary-hover/90 text-white font-medium shadow-xs cursor-pointer"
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
                  <span className="flex items-center gap-1.5 text-indigo-700 font-semibold">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                    Available Drivers Nearby
                  </span>
                  <span className="text-[11px] text-text-muted">Proximity match</span>
                </h4>

                <div className="space-y-2">
                  {suggestedDrivers.slice(0, 3).map((driver) => (
                    <div
                      key={driver.id}
                      className="p-3 rounded-lg border border-border hover:border-indigo-300 bg-page/30 flex items-center justify-between transition-colors"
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
                        className="bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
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
              <div className="bg-rose-50 rounded-xl p-4 border border-rose-200">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-rose-800 mb-1 flex items-center gap-1.5">
                  <XCircle className="w-4 h-4 text-rose-600" />
                  Decline Reason
                </h4>
                <p className="text-sm text-rose-950 mt-1 leading-relaxed">{activeOrder.rejectionReason}</p>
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
                  className="text-rose-700 border-rose-200 hover:bg-rose-50 cursor-pointer"
                  onClick={() => onRejectOrder(activeOrder)}
                >
                  Decline Order
                </Button>
                <Button
                  className="bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                  onClick={() => onAcceptOrder(activeOrder)}
                >
                  {isCreditHeld ? 'Approve (Credit Override)' : 'Approve Request'}
                </Button>
              </>
            )}

            {isAccepted && can('orders:manage') && (
              <Button
                className="bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                onClick={() => onDispatchOrder(activeOrder)}
              >
                Assign Driver
              </Button>
            )}

            {isAssigned && can('orders:manage') && (
              <Button
                variant="secondary"
                className="cursor-pointer"
                onClick={() => onReassignDriver(activeOrder)}
              >
                Reassign Driver
              </Button>
            )}

            <Button variant="ghost" onClick={onClose} className="cursor-pointer">
              Close
            </Button>
          </div>
    </Drawer>
  )
}
