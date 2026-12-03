import React, { useEffect } from 'react';
import {
  CheckCircle2,
  ArrowRight,
  Calendar,
  Car,
  Clock,
  X,
} from 'lucide-react';
import type { B2BTripCategory } from '@/constants/tripCategories';
import { ORDER_STATUS } from '@/constants/orderStatuses';

export interface BookingSuccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookingRef: string;
  status?: string;
  tripCategory?: B2BTripCategory;
  secondaryVehicleName?: string;
  workType?: string;
  vehicleName: string;
  transmission?: 'automatic' | 'manual';
  fuelType?: string;
  reportingDate: string;
  reportingTime: string;
  pickupLocation: string;
  destinationLocation?: string;
  passengerName?: string;
  tripNotes?: string;
  onViewMyRequests?: () => void;
  onGoToDashboard?: () => void;
}

export const BookingSuccessModal: React.FC<BookingSuccessModalProps> = ({
  isOpen,
  onClose,
  bookingRef,
  status = ORDER_STATUS.RECEIVED,
  secondaryVehicleName,
  workType,
  vehicleName,
  reportingDate,
  reportingTime,
  pickupLocation,
  destinationLocation,
  onViewMyRequests,
  onGoToDashboard,
}) => {
  // Close modal on Escape key press
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const formattedDate = reportingDate
    ? new Date(reportingDate).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : 'Date set';

  const statusLabel =
    status === ORDER_STATUS.HELD_FOR_CREDIT_APPROVAL
      ? 'Credit Hold: Pending Admin Approval'
      : status === ORDER_STATUS.RECEIVED
        ? 'Received: Pending Review'
        : `${status}: Pending Review`;

  return (
    <div
      className="success-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="success-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="success-modal-card">
        <button
          type="button"
          onClick={onClose}
          className="success-modal-close-btn"
          aria-label="Close modal"
        >
          <X size={18} />
        </button>

        {/* Compact Header */}
        <div className="success-modal-header">
          <div className="success-modal-icon-badge">
            <CheckCircle2 size={24} strokeWidth={2.2} />
          </div>
          <h2 id="success-modal-title" className="success-modal-title">
            Request Submitted!
          </h2>
          <div className="flex flex-wrap items-center justify-center gap-2 mt-1.5">
            {bookingRef && (
              <span className="success-modal-status-ref">{bookingRef}</span>
            )}
            <span className="success-modal-status-pill">
              <Clock size={12} className="text-amber-700 shrink-0" />
              <span>{statusLabel}</span>
            </span>
          </div>
        </div>

        {/* Compact 2-Row Trip Recap */}
        <div className="success-modal-details-card">
          <div className="px-3.5 py-2.5 border-b border-slate-100 flex items-center gap-2 text-xs text-slate-700">
            <span className="w-2 h-2 rounded-full bg-[#6F2794] shrink-0" />
            <span className="truncate font-medium">
              {pickupLocation || 'Pickup'}
            </span>
            <ArrowRight size={12} className="text-slate-400 shrink-0" />
            <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
            <span className="truncate font-medium">
              {destinationLocation || 'Destination'}
            </span>
          </div>

          <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
              <Calendar size={13} className="text-[#6F2794] shrink-0" />
              {formattedDate}
              {reportingTime ? ` • ${reportingTime}` : ''}
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 truncate">
              <Car size={13} className="text-[#6F2794] shrink-0" />
              {vehicleName || 'Standard Fleet'}
              {secondaryVehicleName ? ` ↔ ${secondaryVehicleName}` : ''}
              {workType ? ` • ${workType}` : ''}
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="success-modal-actions">
          <button
            type="button"
            onClick={onClose}
            className="success-modal-btn-secondary"
          >
            New Request
          </button>
          <button
            type="button"
            onClick={onViewMyRequests || onGoToDashboard}
            className="success-modal-btn-primary"
          >
            <span>View My Requests</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};
