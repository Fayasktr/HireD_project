import React, { useMemo, useState } from 'react';
import {
  X,
  Phone,
  FileText,
  CheckCircle2,
  Clock,
  Car,
  Navigation,
  Loader2,
  AlertCircle,
  RotateCw,
  MapPin,
  ExternalLink,
  XCircle,
  Pencil,
  KeyRound,
  Copy,
  Check,
  Receipt,
} from 'lucide-react';
import type { TransportationRequestItem } from './myRequestsTypes';
import { ORDER_STATUS } from '@/constants/orderStatuses';
import { useTripRequestDetails, useOrderDeliveryOtp } from '../../hooks/useTripRequests';
import { getClosureOtpLabel } from '../../services/tripRequestService';
import { toast } from '../../store/useToastStore';
import { mapApiToRequestItem } from './myRequestsData';
import { formatINR } from '../trip-history/tripHistoryUtils';
import { canEditRequest, canCancelRequest } from './requestPolicies';
import './myRequests.css';

export interface RequestDetailsDrawerProps {
  request?: TransportationRequestItem | null;
  requestId?: string | null;
  onClose: () => void;
  onEditRequest?: (request: TransportationRequestItem) => void;
  onCancelRequest?: (request: TransportationRequestItem) => void;
  onCallOps?: () => void;
  onDownloadVoucher?: (request: TransportationRequestItem) => void;
}

export const RequestDetailsDrawer: React.FC<RequestDetailsDrawerProps> = ({
  request: initialRequest,
  requestId,
  onClose,
  onEditRequest,
  onCancelRequest,
}) => {

  // Derive target ID for fetching single trip details
  const targetId = requestId || initialRequest?.id || null;

  // Query live trip request details: GET /api/v1/company/trip-requests/:id
  const { data, isLoading, isError, error, refetch } = useTripRequestDetails(targetId);

  // Map authoritative server response to UI presentation model
  const request = useMemo<TransportationRequestItem | null>(() => {
    if (data?.data?.tripRequest) {
      return mapApiToRequestItem(data.data.tripRequest);
    }
    return initialRequest || null;
  }, [data, initialRequest]);

  const [otpCopied, setOtpCopied] = useState(false);
  const isOtpStatusEligible = Boolean(
    request &&
      [
        ORDER_STATUS.ACCEPTED,
        ORDER_STATUS.DRIVER_ASSIGNED,
        ORDER_STATUS.ONGOING,
        'IN_PROGRESS',
      ].includes(request.status)
  );
  const isOtpExplicitlyDisabled =
    request?.categoryMeta?.otpRequired === false ||
    request?.rawApiData?.otpRequired === false;
  const shouldFetchOtp = isOtpStatusEligible && !isOtpExplicitlyDisabled;

  const { data: otpData } = useOrderDeliveryOtp(request?.id, shouldFetchOtp);

  if (!targetId && !request) return null;

  if (!request) {
    return (
      <>
        <div className="drawer-backdrop" onClick={onClose} aria-hidden="true" />
        <aside
          className="details-drawer-panel"
          role="dialog"
          aria-label="Trip Details"
        >
          <div className="drawer-header">
            <div className="drawer-header-left">
              <div className="h-5 w-44 rounded-md bg-slate-200 animate-pulse" />
            </div>
            <button
              type="button"
              onClick={onClose}
              className="drawer-close-btn"
              aria-label="Close details"
            >
              <X size={16} />
            </button>
          </div>

          <div className="drawer-body-scrollable">
            {isLoading ? (
              <div className="flex flex-col gap-4" role="status" aria-label="Loading trip details">
                {/* Request Information Skeleton */}
                <div className="drawer-section-card">
                  <div className="h-4 w-36 rounded bg-slate-200 animate-pulse mb-4" />
                  <div className="info-keyval-grid">
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <div key={idx} className="info-keyval-item">
                        <div className="h-3 w-20 rounded bg-slate-100 animate-pulse mb-1.5" />
                        <div className="h-4 w-28 rounded bg-slate-200 animate-pulse" />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Journey Details Skeleton */}
                <div className="drawer-section-card">
                  <div className="h-4 w-32 rounded bg-slate-200 animate-pulse mb-4" />
                  <div className="flex flex-col gap-3">
                    <div className="h-10 w-full rounded-lg bg-slate-100 animate-pulse" />
                    <div className="h-10 w-full rounded-lg bg-slate-100 animate-pulse" />
                    <div className="h-9 w-full rounded-lg bg-slate-100 animate-pulse" />
                  </div>
                </div>

                {/* Driver & Vehicle Skeleton */}
                <div className="drawer-section-card">
                  <div className="h-4 w-32 rounded bg-slate-200 animate-pulse mb-4" />
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-slate-200 animate-pulse shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-32 rounded bg-slate-200 animate-pulse" />
                      <div className="h-3 w-44 rounded bg-slate-100 animate-pulse" />
                    </div>
                  </div>
                </div>

                {/* Timeline Skeleton */}
                <div className="drawer-section-card">
                  <div className="h-4 w-32 rounded bg-slate-200 animate-pulse mb-4" />
                  <div className="space-y-3">
                    {Array.from({ length: 3 }).map((_, idx) => (
                      <div key={idx} className="h-8 w-full rounded bg-slate-100 animate-pulse" />
                    ))}
                  </div>
                </div>
              </div>
            ) : isError ? (
              <div className="flex flex-col items-center justify-center text-center p-6 bg-rose-50 border border-rose-200 rounded-xl">
                <AlertCircle className="w-8 h-8 text-rose-500 mb-2" />
                <p className="text-sm font-bold text-rose-900">Failed to load trip details</p>
                <p className="text-xs text-rose-600 mt-1 mb-4">
                  {(error as Error)?.message || 'Trip request could not be found or connection timed out.'}
                </p>
                <button
                  type="button"
                  onClick={() => refetch()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-700 bg-white border border-rose-300 rounded-lg shadow-sm hover:bg-rose-50 cursor-pointer"
                >
                  <RotateCw size={12} />
                  <span>Retry</span>
                </button>
              </div>
            ) : null}
          </div>
        </aside>
      </>
    );
  }

  const {
    refCode,
    tripTypeDisplay,
    statusDisplay,
    scheduledDateLabel,
    scheduledTripDate,
    journeyDetails,
    vehicle,
    assignedDriver,
    lifecycleTimeline,
    createdOn,
  } = request;

  const handleOpenGoogleMaps = () => {
    const pickupLat = journeyDetails.pickupLatitude ?? request.rawApiData?.pickupLatitude;
    const pickupLng = journeyDetails.pickupLongitude ?? request.rawApiData?.pickupLongitude;
    const dropLat = journeyDetails.dropLatitude ?? request.rawApiData?.dropLatitude;
    const dropLng = journeyDetails.dropLongitude ?? request.rawApiData?.dropLongitude;

    const origin =
      pickupLat != null && pickupLng != null
        ? `${pickupLat},${pickupLng}`
        : encodeURIComponent(journeyDetails.pickupFullAddress);

    const destination =
      dropLat != null && dropLng != null
        ? `${dropLat},${dropLng}`
        : encodeURIComponent(journeyDetails.dropFullAddress);

    const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}`;
    window.open(googleMapsUrl, '_blank', 'noopener,noreferrer');
  };

  const canEditOrCancel = canEditRequest(request) || canCancelRequest(request);

  const handleCopyClosureOtp = async (code: string) => {
    try {
      await navigator.clipboard?.writeText(code);
      setOtpCopied(true);
      toast.success('Closure OTP copied');
      setTimeout(() => setOtpCopied(false), 2000);
    } catch {
      toast.error('Unable to copy OTP');
    }
  };

  return (
    <>
      {/* Backdrop */}
      <div className="drawer-backdrop" onClick={onClose} aria-hidden="true" />

      {/* Slide-over Panel */}
      <aside
        className="details-drawer-panel"
        role="dialog"
        aria-label={`${refCode} Details`}
      >
        {/* Header */}
        <div className="drawer-header">
          <div className="drawer-header-left">
            <div className="drawer-title-row">
              <h2 className="drawer-title">{refCode} Details</h2>
              {isLoading && (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 font-normal">
                  <Loader2 size={11} className="animate-spin text-[#6F2794]" />
                  Live Sync
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="drawer-close-btn"
            aria-label="Close details"
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="drawer-body-scrollable">
          {request.status === ORDER_STATUS.HELD_FOR_CREDIT_APPROVAL && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900"
            >
              <AlertCircle size={16} className="text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-amber-950">Order Held for Credit Approval</p>
                <p className="mt-0.5 text-amber-800">
                  {request.rawApiData?.creditHeldReason ||
                    'This order exceeded your available revolving credit and is awaiting HireD Operations / Admin approval.'}
                </p>
              </div>
            </div>
          )}
          {/* 1. Request Information Section */}
          <div className="drawer-section-card">
            <div className="drawer-section-title">
              <FileText size={15} className="text-[#6F2794]" />
              <span>Request Information</span>
            </div>
            <div className="info-keyval-grid">
              <div className="info-keyval-item">
                <span className="info-label">Request ID</span>
                <span className="info-value">{refCode}</span>
              </div>
              <div className="info-keyval-item">
                <span className="info-label">Status</span>
                <span className="info-value text-[#6F2794] font-semibold">{statusDisplay}</span>
              </div>
              <div className="info-keyval-item">
                <span className="info-label">Requested On</span>
                <span className="info-value">{createdOn}</span>
              </div>
              <div className="info-keyval-item">
                <span className="info-label">Trip Category</span>
                <span className="info-value font-semibold text-[#6F2794]">{tripTypeDisplay}</span>
              </div>
              {request.categoryMeta?.category === 'VEHICLE_CHANGE' &&
                request.categoryMeta.secondaryVehicleLabel && (
                  <div className="info-keyval-item">
                    <span className="info-label">Swap Vehicle</span>
                    <span className="info-value">{request.categoryMeta.secondaryVehicleLabel}</span>
                  </div>
                )}
              {request.categoryMeta?.category === 'OTHER_WORKS' && request.categoryMeta.workType && (
                <div className="info-keyval-item">
                  <span className="info-label">Work Type</span>
                  <span className="info-value">{request.categoryMeta.workType}</span>
                </div>
              )}
              <div className="info-keyval-item">
                <span className="info-label">Scheduled Trip</span>
                <span className="info-value font-mono">{scheduledTripDate || scheduledDateLabel}</span>
              </div>
            </div>
          </div>

          {/* 2. Journey Details Section */}
          <div className="drawer-section-card">
            <div className="drawer-section-title">
              <Navigation size={15} className="text-[#6F2794]" />
              <span>Journey Details</span>
            </div>

            <div className="flex flex-col gap-3">
              {/* Origin */}
              <div className="flex items-start gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#6F2794] mt-1 shrink-0" />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">Pickup Location</span>
                    <span className="text-xs font-semibold text-slate-600 font-mono">
                      <span className="text-slate-400 font-sans font-normal text-[11px] mr-1">Scheduled:</span>
                      {journeyDetails.pickupTime}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    {journeyDetails.pickupFullAddress}
                  </p>
                </div>
              </div>

              {/* Destination */}
              <div className="flex items-start gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 mt-1 shrink-0" />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">Destination</span>
                    <span className="text-xs font-semibold text-slate-600 font-mono">
                      <span className="text-slate-400 font-sans font-normal text-[11px] mr-1">Est. Arrival:</span>
                      {journeyDetails.dropTime}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    {journeyDetails.dropFullAddress}
                  </p>
                </div>
              </div>

              {/* Distance & ETA Summary */}
              {(journeyDetails.routeStats || journeyDetails.etaBadge) && (
                <div className="flex items-center gap-2 pt-0.5 text-[11px] font-medium text-slate-500">
                  <span>📍 {journeyDetails.routeStats}</span>
                  {journeyDetails.etaBadge && (
                    <>
                      <span className="text-slate-300">•</span>
                      <span>⏱ {journeyDetails.etaBadge}</span>
                    </>
                  )}
                </div>
              )}

              {/* View in Google Maps CTA */}
              <div className="pt-1.5">
                <button
                  type="button"
                  onClick={handleOpenGoogleMaps}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-[#6F2794] bg-[#FBF8FD] hover:bg-[#F5EBFA] active:bg-[#EEDCF6] border border-[#E9D5F5] hover:border-[#D8B4FE] rounded-lg transition-colors cursor-pointer shadow-xs group"
                >
                  <MapPin size={14} className="text-[#6F2794] transition-transform group-hover:scale-110" />
                  <span>View in Google Maps</span>
                  <ExternalLink size={12} className="text-[#9D4EDD] ml-0.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Closure OTP Section (hidden when otpRequired === false) */}
          {shouldFetchOtp && otpData && otpData.otpRequired !== false && (
            <div className="drawer-section-card bg-[#FBF8FD] border-[#E9D5F5]">
              <div className="drawer-section-title">
                <KeyRound size={15} className="text-[#6F2794]" />
                <span>
                  {getClosureOtpLabel(
                    otpData.category || request.categoryMeta?.category,
                    otpData.otpChannel
                  )}
                </span>
              </div>
              {otpData.deliveryOtp ? (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <div className="px-3.5 py-2 rounded-lg bg-white border border-[#D8B4FE] font-mono text-lg font-bold tracking-[0.25em] text-[#6F2794]">
                      {otpData.deliveryOtp}
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyClosureOtp(otpData.deliveryOtp!)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#6F2794] hover:bg-[#5A1F7A] text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      {otpCopied ? <Check size={13} /> : <Copy size={13} />}
                      <span>{otpCopied ? 'Copied' : 'Copy OTP'}</span>
                    </button>
                  </div>
                  {otpData.expiresAt && (
                    <p className="mt-2 text-[11px] text-[#6F2794] font-medium">
                      Valid until {new Date(otpData.expiresAt).toLocaleString()}
                    </p>
                  )}
                  {otpData.instructions && (
                    <p className="mt-1.5 text-[11px] text-slate-600 leading-relaxed">
                      {otpData.instructions}
                    </p>
                  )}
                </>
              ) : (
                <p className="text-xs text-amber-700 leading-relaxed">
                  {otpData.reason || otpData.instructions || 'OTP will be available once the driver reaches the destination.'}
                </p>
              )}
            </div>
          )}

          {/* 3. Driver & Vehicle Section */}
          <div className="drawer-section-card">
            <div className="drawer-section-title">
              <Car size={15} className="text-[#6F2794]" />
              <span>{assignedDriver ? 'Driver & Vehicle' : 'Assigned Fleet Vehicle'}</span>
            </div>
            {assignedDriver ? (
              <div className="flex items-start gap-3">
                {assignedDriver.avatarUrl ? (
                  <img
                    src={assignedDriver.avatarUrl}
                    alt={assignedDriver.name}
                    className="w-10 h-10 rounded-full object-cover shrink-0 border border-slate-200"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-600 font-bold flex items-center justify-center text-sm shrink-0">
                    {assignedDriver.name.charAt(0)}
                  </div>
                )}

                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">
                      {assignedDriver.name}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => window.open(`tel:${assignedDriver.phone}`)}
                        className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-[#FBF8FD] hover:text-[#6F2794] hover:border-[#E9D5F5] transition cursor-pointer text-slate-600"
                        title="Call Driver"
                      >
                        <Phone size={13} />
                      </button>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Assigned Driver • <span className="font-mono text-slate-700 font-semibold">{assignedDriver.phone}</span>
                  </p>

                  <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-slate-800">{vehicle.name}</p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        {vehicle.plateNumber || 'Corporate Fleet'} • {vehicle.color || vehicle.tier}
                      </p>
                    </div>
                    {/* Car thumbnail */}
                    <div className="w-16 h-8 bg-slate-100 rounded-md flex items-center justify-center text-slate-400">
                      <Car size={20} className="text-slate-600" />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-800">{vehicle.name}</p>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {vehicle.plateNumber || 'Corporate Fleet'} • {vehicle.tier}
                  </p>
                </div>
                <div className="w-16 h-8 bg-slate-100 rounded-md flex items-center justify-center text-slate-400">
                  <Car size={20} className="text-slate-600" />
                </div>
              </div>
            )}
          </div>

          {/* 4. Fare & Trip Expenses Section (COMPLETED trips only) */}
          {request.status === 'COMPLETED' && (() => {
            const expensesList = Array.isArray(request.expenses) ? request.expenses : [];
            const baseFare = request.tripAmount ?? 0;
            const totalExpenses = expensesList.reduce(
              (sum, exp) => sum + (Number(exp.amount) || 0),
              0
            );
            const totalFare = baseFare + totalExpenses;
            const formatExpType = (raw?: string) =>
              raw
                ? raw.trim().toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
                : 'Expense';

            return (
              <div className="drawer-section-card">
                <div className="drawer-section-title">
                  <Receipt size={15} className="text-[#6F2794]" />
                  <span>Fare &amp; Trip Expenses</span>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Base Trip Fare</span>
                    <span className="font-semibold text-slate-900 font-mono">
                      {formatINR(baseFare)}
                    </span>
                  </div>

                  {expensesList.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 space-y-2">
                      {expensesList.map((exp, idx) => {
                        const desc = exp.description?.trim();
                        return (
                          <div key={exp.id || idx} className="flex items-start justify-between gap-3">
                            <div className="flex flex-col">
                              <span className="font-medium text-slate-700">
                                {formatExpType(exp.type)}
                              </span>
                              {desc && (
                                <span className="text-[11px] text-slate-500">{desc}</span>
                              )}
                            </div>
                            <span className="font-semibold text-slate-800 font-mono shrink-0">
                              {formatINR(Number(exp.amount) || 0)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-slate-600">
                    <span>Total Expenses</span>
                    <span className="font-semibold text-slate-900 font-mono">
                      {formatINR(totalExpenses)}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-sm font-bold text-slate-900">
                    <span>Total Fare</span>
                    <span className="text-[#6F2794] font-mono">{formatINR(totalFare)}</span>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* 5. Request Timeline Section */}
          <div className="drawer-section-card">
            <div className="drawer-section-title">
              <Clock size={15} className="text-[#6F2794]" />
              <span>Request Timeline</span>
            </div>
            <div className="lifecycle-stepper">
              {lifecycleTimeline.map((step, idx) => (
                <div key={idx} className={`stepper-item ${step.status}`}>
                  <div className={`stepper-icon-box ${step.status}`}>
                    {step.status === 'completed' ? (
                      <CheckCircle2 size={13} />
                    ) : step.status === 'in_progress' ? (
                      <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                    ) : step.status === 'cancelled' || step.status === 'rejected' ? (
                      <XCircle size={13} />
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                    )}
                  </div>
                  <div className="stepper-content">
                    <div className="stepper-header-row">
                      <span
                        className={`stepper-title ${step.status === 'cancelled' || step.status === 'rejected'
                          ? 'text-rose-700 font-bold'
                          : ''
                          }`}
                      >
                        {step.title}
                      </span>
                      {step.timestamp && (
                        <span
                          className={`stepper-time font-mono ${step.status === 'completed'
                            ? 'stepper-time-completed'
                            : step.status === 'in_progress'
                              ? 'stepper-time-active'
                              : step.status === 'cancelled' || step.status === 'rejected'
                                ? 'stepper-time-cancelled'
                                : 'stepper-time-pending'
                            }`}
                        >
                          {step.timestamp}
                        </span>
                      )}
                    </div>
                    {step.description && (
                      <p className="stepper-desc">{step.description}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sticky Drawer Footer - only shown if status is editable/cancellable (RECEIVED or ACCEPTED) */}
        {canEditOrCancel && (
          <div className="drawer-footer">
            <div className="drawer-footer-actions">
              <button
                type="button"
                className="btn-drawer-primary flex-1"
                onClick={() => onEditRequest?.(request)}
              >
                <Pencil size={14} />
                <span>Edit Request</span>
              </button>
              <button
                type="button"
                className="py-2.5 px-4 bg-rose-50 hover:bg-rose-100 text-rose-700 hover:text-rose-800 border border-rose-200 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                onClick={() => onCancelRequest?.(request)}
              >
                <XCircle size={15} />
                <span>Cancel Request</span>
              </button>
            </div>
          </div>
        )}
      </aside>
    </>
  );
};
