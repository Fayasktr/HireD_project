import React, { useEffect } from 'react';
import {
  Trash2,
  X,
  AlertTriangle,
  Loader2,
  Calendar,
  Car,
} from 'lucide-react';
import type { TransportationRequestItem } from './myRequestsTypes';

export interface DeleteTripRequestModalProps {
  isOpen: boolean;
  request: TransportationRequestItem | null;
  onClose: () => void;
  onConfirm: (request: TransportationRequestItem) => void;
  isDeleting?: boolean;
}

/**
 * Modal to confirm deleting an unaccepted submitted trip request (status RECEIVED).
 * Adheres to SOLID:
 * - Single Responsibility: Solely responsible for presenting confirmation UI for trip request deletion.
 * - Open/Closed: Extensible via props without modifying internal mechanics.
 */
export const DeleteTripRequestModal: React.FC<DeleteTripRequestModalProps> = ({
  isOpen,
  request,
  onClose,
  onConfirm,
  isDeleting = false,
}) => {
  // Close modal on Escape key press
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isDeleting, onClose]);

  if (!isOpen || !request) return null;

  return (
    <div
      className="fleet-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-request-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDeleting) {
          onClose();
        }
      }}
    >
      <div className="delete-vehicle-modal-dialog">
        {/* 1. Header */}
        <div className="delete-vehicle-header">
          <div className="delete-vehicle-header-left">
            <div className="delete-vehicle-header-icon bg-rose-50 text-rose-600 border border-rose-200">
              <Trash2 size={16} strokeWidth={2} />
            </div>
            <div>
              <h2 id="delete-request-modal-title" className="delete-vehicle-title">
                Cancel Trip Request
              </h2>
              <p className="delete-vehicle-subtitle">
                Cancel submitted request <span className="font-semibold text-slate-800">{request.refCode}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="delete-vehicle-close-btn"
            aria-label="Close dialog"
          >
            <X size={14} />
          </button>
        </div>

        {/* 2. Modal Body */}
        <div className="delete-vehicle-body">
          {/* Request Snapshot Card */}
          <div className="delete-vehicle-card">
            {/* Top row: Status and Trip Type */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-900 tracking-tight font-mono">
                  {request.refCode}
                </span>
                <span className="text-[11px] font-semibold text-[#6F2794] bg-[#F3E8FA] border border-[#6F2794]/20 px-2 py-0.5 rounded-md">
                  {request.tripTypeDisplay}
                </span>
              </div>
              <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">
                {request.statusDisplay}
              </span>
            </div>

            {/* Journey Details */}
            <div className="pt-2 flex flex-col gap-2">
              <div className="flex items-start gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-600 mt-1 shrink-0" />
                <div className="min-w-0 flex-1">
                  <span className="text-[11px] font-medium text-slate-400 block">Pickup</span>
                  <p className="text-xs font-semibold text-slate-800 truncate" title={request.origin.address}>
                    {request.origin.address}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-600 mt-1 shrink-0" />
                <div className="min-w-0 flex-1">
                  <span className="text-[11px] font-medium text-slate-400 block">Drop-off</span>
                  <p className="text-xs font-semibold text-slate-800 truncate" title={request.destination.address}>
                    {request.destination.address}
                  </p>
                </div>
              </div>
            </div>

            {/* Meta Row: Schedule & Vehicle */}
            <div className="mt-2 pt-2 border-t border-slate-100 flex flex-wrap items-center gap-3 text-xs text-slate-600">
              <div className="flex items-center gap-1.5">
                <Calendar size={12} className="text-slate-400" />
                <span>{request.scheduledDateLabel}</span>
              </div>
              {request.vehicle?.name && (
                <div className="flex items-center gap-1.5">
                  <Car size={12} className="text-slate-400" />
                  <span className="truncate max-w-[150px]">{request.vehicle.name}</span>
                </div>
              )}
            </div>
          </div>

          {/* Destructive Caution Box */}
          <div className="delete-vehicle-warning-box">
            <AlertTriangle size={14} className="delete-vehicle-warning-icon text-rose-600 shrink-0" />
            <div className="delete-vehicle-warning-content">
              <p className="delete-vehicle-warning-title text-rose-950 font-semibold text-xs">
                This request will be cancelled
              </p>
              <p className="delete-vehicle-warning-desc text-slate-600 text-[11px] mt-0.5 leading-relaxed">
                The order status will transition to Cancelled, immediately freeing up the company vehicle for subsequent bookings. A record is preserved for corporate audit history.
              </p>
            </div>
          </div>
        </div>

        {/* 3. Modal Actions Footer */}
        <div className="delete-vehicle-footer">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="delete-vehicle-btn-cancel"
          >
            Keep Request
          </button>

          <button
            type="button"
            onClick={() => onConfirm(request)}
            disabled={isDeleting}
            className="delete-vehicle-btn-delete bg-rose-600 hover:bg-rose-700 text-white cursor-pointer shadow-sm"
          >
            {isDeleting ? (
              <>
                <Loader2 size={13} className="animate-spin" />
                <span>Cancelling...</span>
              </>
            ) : (
              <>
                <Trash2 size={13} />
                <span>Cancel Request</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export const CancelTripRequestModal = DeleteTripRequestModal;
export default DeleteTripRequestModal;
