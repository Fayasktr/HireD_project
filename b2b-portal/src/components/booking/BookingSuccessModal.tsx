import React, { useEffect } from 'react';
import {
  CheckCircle2,
  ArrowRight,
  Calendar,
  Car,
  Clock,
  FileText,
  X,
} from 'lucide-react';

import {
  TRIP_CATEGORY_META,
  type B2BTripCategory,
} from '@/constants/tripCategories';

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
  status = 'RECEIVED',
  tripCategory,
  secondaryVehicleName,
  workType,
  vehicleName,
  transmission,
  fuelType,
  reportingDate,
  reportingTime,
  pickupLocation,
  destinationLocation,
  passengerName: _passengerName,
  tripNotes,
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
        {/* Top-Right Dismiss Button */}
        <button
          type="button"
          onClick={onClose}
          className="success-modal-close-btn"
          aria-label="Close modal"
        >
          <X size={18} />
        </button>

        {/* Header Icon & Title */}
        <div className="success-modal-header">
          <div className="success-modal-icon-badge">
            <CheckCircle2 size={24} strokeWidth={2.2} />
          </div>
          <h2 id="success-modal-title" className="success-modal-title">
            Driver Request Submitted!
          </h2>
          <p className="success-modal-subtitle">
            Your trip request has been received by Central Operations for review &amp; driver assignment.
          </p>
        </div>

        {/* Structured Order Details Card */}
        <div className="success-modal-details-card">
          {/* Route Section */}
          <div className="success-modal-route-block">
            <div className="success-modal-route-point">
              <div className="success-modal-route-dot pickup" />
              <div className="success-modal-route-info">
                <div className="success-modal-route-tag">Pickup Location</div>
                <div className="success-modal-route-address">
                  {pickupLocation || 'Specified Pickup Point'}
                </div>
              </div>
            </div>

            <div className="success-modal-route-point">
              <div className="success-modal-route-dot drop" />
              <div className="success-modal-route-info">
                <div className="success-modal-route-tag">Drop Destination</div>
                <div className="success-modal-route-address">
                  {destinationLocation || 'Specified Destination'}
                </div>
              </div>
            </div>
          </div>

          {/* 2-Column Meta Grid */}
          <div className="success-modal-meta-grid">
            <div className="success-modal-meta-item">
              <Calendar size={14} className="success-modal-meta-icon" />
              <div>
                <div className="success-modal-meta-label">Schedule</div>
                <div className="success-modal-meta-val">
                  {reportingDate ? new Date(reportingDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Date set'}
                  {reportingTime ? ` • ${reportingTime}` : ''}
                </div>
              </div>
            </div>

            <div className="success-modal-meta-item">
              <Car size={14} className="success-modal-meta-icon" />
              <div>
                <div className="success-modal-meta-label">
                  {tripCategory ? `Company Vehicle • ${TRIP_CATEGORY_META[tripCategory].label}` : 'Company Vehicle'}
                </div>
                <div className="success-modal-meta-val">
                  {vehicleName || 'Standard Fleet'}
                  {transmission ? ` • ${transmission === 'automatic' ? 'Auto' : 'Manual'}` : ''}
                  {fuelType === 'electric' ? ' • EV' : ''}
                  {secondaryVehicleName ? ` ↔ ${secondaryVehicleName}` : ''}
                  {workType ? ` • ${workType}` : ''}
                </div>
              </div>
            </div>
          </div>

          {/* Special Notes (if present) */}
          {tripNotes && tripNotes.trim().length > 0 && (
            <div className="success-modal-notes-block">
              <FileText size={13} className="text-[#6F2794] shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1 leading-snug">
                <span className="font-bold text-[#6F2794]">Driver Notes: </span>
                <span className="text-slate-600 italic">"{tripNotes}"</span>
              </div>
            </div>
          )}

          {/* Status Row */}
          <div className="success-modal-status-row">
            <div className="success-modal-status-meta">
              <span className="success-modal-status-label">Order Status</span>
              {bookingRef && (
                <span className="success-modal-status-ref">Ref: {bookingRef}</span>
              )}
            </div>
            <span className="success-modal-status-pill">
              <Clock size={12} className="text-amber-700 shrink-0" />
              <span>
                {status === 'HELD_FOR_CREDIT_APPROVAL'
                  ? 'Credit Hold: Pending Admin Approval'
                  : `${status || 'RECEIVED'}: Pending Review`}
              </span>
            </span>
          </div>
        </div>

        {/* Modal Action Buttons */}
        <div className="success-modal-actions">
          <button
            type="button"
            onClick={onClose}
            className="success-modal-btn-secondary"
          >
            Create Another Order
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
