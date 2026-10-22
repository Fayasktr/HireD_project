import React, { useState, useMemo } from 'react';
import {
  X,
  Phone,
  MessageSquare,
  FileText,
  FileCheck,
  CheckCircle2,
  Clock,
  Car,
  Navigation,
  Loader2,
  AlertCircle,
  RotateCw,
} from 'lucide-react';
import type { TransportationRequestItem } from './myRequestsTypes';
import { useTripRequestDetails } from '../../hooks/useTripRequests';
import { mapApiToRequestItem } from './myRequestsData';

export interface RequestDetailsDrawerProps {
  request?: TransportationRequestItem | null;
  requestId?: string | null;
  onClose: () => void;
  onCancelRequest?: (request: TransportationRequestItem) => void;
  onCallOps?: () => void;
  onDownloadVoucher?: (request: TransportationRequestItem) => void;
}

export const RequestDetailsDrawer: React.FC<RequestDetailsDrawerProps> = ({
  request: initialRequest,
  requestId,
  onClose,
  onCancelRequest,
  onCallOps,
  onDownloadVoucher,
}) => {
  const [activeTab, setActiveTab] = useState<'Overview' | 'Timeline' | 'Map' | 'Billing' | 'Documents'>('Overview');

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
              <h2 className="drawer-title">Trip Request Details</h2>
              <p className="drawer-subtitle">Fetching order #{targetId?.slice(0, 8)}...</p>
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

          <div className="drawer-body-scrollable flex items-center justify-center p-12">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center text-center">
                <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mb-3" />
                <p className="text-sm font-semibold text-slate-800">Retrieving trip details</p>
                <p className="text-xs text-slate-400 mt-1">Connecting to central fleet operations...</p>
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
    statusColor,
    journeyDetails,
    vehicle,
    assignedDriver,
    lifecycleTimeline,
    requestedBy,
    createdOn,
    businessPurpose,
    billingCode,
  } = request;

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
              <span className={`status-badge-pill ${statusColor}`}>
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    statusColor === 'blue'
                      ? 'bg-blue-600'
                      : statusColor === 'amber'
                      ? 'bg-amber-500'
                      : statusColor === 'rose'
                      ? 'bg-rose-500'
                      : 'bg-slate-400'
                  }`}
                />
                {statusDisplay}
              </span>
              {isLoading && (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 font-normal">
                  <Loader2 size={11} className="animate-spin text-indigo-500" />
                  Live Sync
                </span>
              )}
            </div>
            <p className="drawer-subtitle">
              Corporate Fleet Transport • {tripTypeDisplay}
            </p>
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

        {/* Tab Navigation */}
        <div className="drawer-tabs-row">
          {(['Overview', 'Timeline', 'Map', 'Billing', 'Documents'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              className={`drawer-tab-link ${activeTab === tab ? 'active' : ''}`}
              onClick={() => setActiveTab(tab)}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Scrollable Content Body */}
        <div className="drawer-body-scrollable">
          {activeTab === 'Overview' && (
            <>
              {/* 1. Request Information Section */}
              <div className="drawer-section-card">
                <div className="drawer-section-title">
                  <FileText size={15} className="text-indigo-600" />
                  <span>Request Information</span>
                </div>
                <div className="info-keyval-grid">
                  <div className="info-keyval-item">
                    <span className="info-label">Request ID</span>
                    <span className="info-value">{refCode}</span>
                  </div>
                  <div className="info-keyval-item">
                    <span className="info-label">Status</span>
                    <span className="info-value text-blue-600">{statusDisplay}</span>
                  </div>
                  <div className="info-keyval-item">
                    <span className="info-label">Requested By</span>
                    <span className="info-value">{requestedBy}</span>
                  </div>
                  <div className="info-keyval-item">
                    <span className="info-label">Created On</span>
                    <span className="info-value">{createdOn}</span>
                  </div>
                  <div className="info-keyval-item">
                    <span className="info-label">Business Purpose</span>
                    <span className="info-value">{businessPurpose}</span>
                  </div>
                  <div className="info-keyval-item">
                    <span className="info-label">Billing Code</span>
                    <span className="info-value font-mono">{billingCode || 'PROD-EX-24'}</span>
                  </div>
                </div>
              </div>

              {/* 2. Journey Details Section */}
              <div className="drawer-section-card">
                <div className="drawer-section-title">
                  <Navigation size={15} className="text-indigo-600" />
                  <span>Journey Details</span>
                </div>

                <div className="flex flex-col gap-3">
                  {/* Origin */}
                  <div className="flex items-start gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-600 mt-1 shrink-0" />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800">Pickup Location</span>
                        <span className="text-xs font-semibold text-slate-500 font-mono">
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
                        <span className="text-xs font-semibold text-slate-500 font-mono">
                          {journeyDetails.dropTime}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                        {journeyDetails.dropFullAddress}
                      </p>
                    </div>
                  </div>

                  {/* Route Stats */}
                  <div className="text-[11px] text-slate-500 font-medium pt-1">
                    📍 {journeyDetails.routeStats}
                  </div>

                  {/* Stylized Mini Map Card Preview */}
                  <div className="mini-map-preview-card mt-1">
                    <div className="map-grid-bg" />
                    <svg className="map-route-svg" viewBox="0 0 300 120" preserveAspectRatio="none">
                      {/* Stylized Route Path */}
                      <path
                        d="M 40,85 C 90,85 110,35 180,35 C 220,35 240,65 270,40"
                        fill="none"
                        stroke="#3B82F6"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        strokeDasharray="4 4"
                      />
                      <circle cx="40" cy="85" r="5" fill="#3B50F0" />
                      <circle cx="270" cy="40" r="5" fill="#10B981" />
                    </svg>

                    {/* ETA Badge */}
                    <div className="map-eta-badge flex items-center gap-1.5">
                      <Car size={13} className="text-blue-600" />
                      <span>{journeyDetails.etaBadge}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Driver & Vehicle Section */}
              <div className="drawer-section-card">
                <div className="drawer-section-title">
                  <Car size={15} className="text-indigo-600" />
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
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">
                            {assignedDriver.name}
                          </span>
                          <span className="text-amber-500 text-xs font-bold">
                            ★ {assignedDriver.rating}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => window.open(`tel:${assignedDriver.phone}`)}
                            className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-50 transition cursor-pointer text-slate-600"
                            title="Call Driver"
                          >
                            <Phone size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => alert(`Starting in-portal chat with chauffeur ${assignedDriver.name}`)}
                            className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-50 transition cursor-pointer text-slate-600"
                            title="Message Driver"
                          >
                            <MessageSquare size={13} />
                          </button>
                        </div>
                      </div>

                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Executive Chauffeur ({assignedDriver.languages || 'English / Hindi'})
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{assignedDriver.phone}</p>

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

              {/* 5. Request Lifecycle Timeline Section */}
              <div className="drawer-section-card">
                <div className="drawer-section-title">
                  <Clock size={15} className="text-indigo-600" />
                  <span>Request Lifecycle Timeline</span>
                </div>
                <div className="lifecycle-stepper">
                  {lifecycleTimeline.map((step, idx) => (
                    <div key={idx} className="stepper-item">
                      <div className={`stepper-icon-box ${step.status}`}>
                        {step.status === 'completed' ? (
                          <CheckCircle2 size={13} />
                        ) : step.status === 'in_progress' ? (
                          <span className="w-2 h-2 rounded-full bg-white" />
                        ) : (
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                        )}
                      </div>
                      <div className="stepper-content">
                        <div className="stepper-header-row">
                          <span className="stepper-title">{step.title}</span>
                          {step.timestamp && (
                            <span className="stepper-time font-mono">{step.timestamp}</span>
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
            </>
          )}

          {activeTab !== 'Overview' && (
            <div className="p-8 text-center text-slate-400 text-xs">
              <FileCheck size={28} className="mx-auto text-slate-300 mb-2" />
              <p className="font-semibold text-slate-700">{activeTab} Details</p>
              <p className="mt-1">
                Detailed corporate records and telemetry for {refCode} are synchronized with central dispatch.
              </p>
            </div>
          )}
        </div>

        {/* Sticky Drawer Footer */}
        <div className="drawer-footer">
          <div className="drawer-footer-actions">
            <button
              type="button"
              className="btn-drawer-primary"
              onClick={onCallOps || (() => alert('Dialing 24/7 HireD Corporate Dispatch: +91 80 4000 8899'))}
            >
              <Phone size={14} />
              <span>Call 24/7 Ops Desk</span>
            </button>
            <button
              type="button"
              className="btn-drawer-outline"
              onClick={() => onDownloadVoucher?.(request) || alert(`Downloading voucher PDF for ${refCode}...`)}
            >
              <FileText size={14} />
              <span>Voucher PDF</span>
            </button>
          </div>

          <div className="drawer-footer-sublinks">
            <button
              type="button"
              className="drawer-cancel-link"
              onClick={() => onCancelRequest?.(request)}
            >
              Cancel This Request
            </button>
            <span className="drawer-sla-text">Corporate SLA Guarantee: On-Time or Free</span>
          </div>
        </div>
      </aside>
    </>
  );
};
