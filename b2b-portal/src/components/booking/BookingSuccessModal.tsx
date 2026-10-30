import React, { useEffect } from 'react';
import {
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Calendar,
  Car,
  Clock,
  FileText,
} from 'lucide-react';

export interface BookingSuccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookingRef: string;
  status?: string;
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
        {/* Header Icon & Title */}
        <div className="success-modal-header">
          <div className="success-modal-icon-badge">
            <CheckCircle2 size={20} />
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
              <Calendar size={13} className="success-modal-meta-icon" />
              <div>
                <div className="success-modal-meta-label">Schedule</div>
                <div className="success-modal-meta-val">
                  {reportingDate ? new Date(reportingDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Date set'}
                  {reportingTime ? ` • ${reportingTime}` : ''}
                </div>
              </div>
            </div>

            <div className="success-modal-meta-item">
              <Car size={13} className="success-modal-meta-icon" />
              <div>
                <div className="success-modal-meta-label">Company Vehicle</div>
                <div className="success-modal-meta-val">
                  {vehicleName || 'Standard Fleet'}
                  {transmission ? ` • ${transmission === 'automatic' ? 'Auto' : 'Manual'}` : ''}
                  {fuelType === 'electric' ? ' • EV' : ''}
                </div>
              </div>
            </div>
          </div>

          {/* Special Notes (if present) */}
          {tripNotes && tripNotes.trim().length > 0 && (
            <div className="success-modal-notes-block">
              <FileText size={12} className="text-slate-400 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1 leading-snug">
                <span className="font-bold text-slate-700">Driver Notes: </span>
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
              <Clock size={11} className="text-amber-700 shrink-0" />
              <span>{status || 'RECEIVED'}: Pending Review</span>
            </span>
          </div>
        </div>

        {/* Operations Notice Banner */}
        <div className="success-modal-notice">
          <ShieldCheck size={14} className="text-[#6F2794] shrink-0 mt-0.5" />
          <span>
            Operations will evaluate fleet availability, assign a certified corporate driver, and notify you as soon as the trip is dispatched.
          </span>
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
            <ArrowRight size={13} />
          </button>
        </div>
      </div>
    </div>
  );
};
