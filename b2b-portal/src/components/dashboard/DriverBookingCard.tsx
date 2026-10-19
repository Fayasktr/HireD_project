import React, { useState } from 'react';
import {
  Zap,
  MapPin,
  Calendar,
  Clock,
  Car,
  Users,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

export interface DriverBookingCardProps {
  onBookingSubmitted?: (bookingData: any) => void;
}

export const DriverBookingCard: React.FC<DriverBookingCardProps> = ({
  onBookingSubmitted,
}) => {
  const [pickupLocation, setPickupLocation] = useState('HQ Campus, Gate 2');
  const [destination, setDestination] = useState('');
  const [date, setDate] = useState('2026-10-19');
  const [time, setTime] = useState('16:00');
  const [vehicleCategory, setVehicleCategory] = useState<'sedan' | 'mpv'>('sedan');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bookingSuccessModal, setBookingSuccessModal] = useState<boolean>(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!pickupLocation.trim()) {
      setErrorMsg('Please specify a corporate pickup location.');
      return;
    }
    if (!destination.trim()) {
      setErrorMsg('Please specify a destination.');
      return;
    }

    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      setBookingSuccessModal(true);
      if (onBookingSubmitted) {
        onBookingSubmitted({
          pickupLocation,
          destination,
          date,
          time,
          vehicleCategory,
        });
      }
    }, 800);
  };

  return (
    <div id="booking-section" className="surface-card p-5" aria-label="Book a Corporate Driver">
      {/* Header */}
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
            <Zap size={15} />
          </div>
          <h3 className="font-bold text-sm text-slate-900">Book a Driver</h3>
        </div>
        <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
          Instant Dispatch
        </span>
      </div>

      <p className="text-[11.5px] text-slate-500 mb-4">
        Submit a new corporate journey requirement with verified fleet.
      </p>

      {errorMsg && (
        <div className="mb-3 p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
          <AlertCircle size={14} className="shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Pickup Location */}
        <div className="form-field-group">
          <label className="form-field-label">
            Pickup Location
          </label>
          <div className="form-input-container">
            <MapPin size={15} className="form-input-icon text-slate-400" />
            <input
              type="text"
              value={pickupLocation}
              onChange={(e) => setPickupLocation(e.target.value)}
              placeholder="Enter corporate pickup gate..."
              className="dashboard-input-field"
            />
          </div>
          <div className="flex items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setPickupLocation('HQ Campus, Gate 2')}
              className="quick-chip"
            >
              HQ Campus
            </button>
            <button
              type="button"
              onClick={() => setPickupLocation('Outer Ring Rd Tech Park')}
              className="quick-chip"
            >
              Outer Ring Rd
            </button>
          </div>
        </div>

        {/* Destination */}
        <div className="form-field-group">
          <label className="form-field-label">
            Destination
          </label>
          <div className="form-input-container">
            <MapPin size={15} className="form-input-icon text-slate-400" />
            <input
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="Airport, hotel, client site..."
              className="dashboard-input-field"
            />
          </div>
          <div className="flex items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setDestination('BLR Airport T1/T2')}
              className="quick-chip"
            >
              Airport T1/T2
            </button>
            <button
              type="button"
              onClick={() => setDestination('Whitefield IT Park')}
              className="quick-chip"
            >
              Whitefield
            </button>
          </div>
        </div>

        {/* Date and Pickup Time Grid */}
        <div className="grid grid-cols-2 gap-3">
          <div className="form-field-group">
            <label className="form-field-label">
              Date
            </label>
            <div className="form-input-container">
              <Calendar size={14} className="form-input-icon text-slate-400" />
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="dashboard-input-field"
              />
            </div>
          </div>

          <div className="form-field-group">
            <label className="form-field-label">
              Pickup Time
            </label>
            <div className="form-input-container">
              <Clock size={14} className="form-input-icon text-slate-400" />
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="dashboard-input-field"
              />
            </div>
          </div>
        </div>

        {/* Vehicle Category Radio Cards */}
        <div className="form-field-group">
          <label className="form-field-label">
            Vehicle Category
          </label>
          <div className="grid grid-cols-2 gap-3">
            {/* Sedan Option */}
            <div
              className={`vehicle-category-card ${vehicleCategory === 'sedan' ? 'selected' : ''}`}
              onClick={() => setVehicleCategory('sedan')}
              role="radio"
              aria-checked={vehicleCategory === 'sedan'}
              tabIndex={0}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-slate-900">Executive Sedan</span>
                <Car size={15} className={vehicleCategory === 'sedan' ? 'text-[#3B50F0]' : 'text-slate-400'} />
              </div>
              <p className="text-[10.5px] text-slate-500">1-3 Pax &bull; Dzire / Etios</p>
            </div>

            {/* Premium MPV Option */}
            <div
              className={`vehicle-category-card ${vehicleCategory === 'mpv' ? 'selected' : ''}`}
              onClick={() => setVehicleCategory('mpv')}
              role="radio"
              aria-checked={vehicleCategory === 'mpv'}
              tabIndex={0}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-slate-900">Premium MPV</span>
                <Users size={15} className={vehicleCategory === 'mpv' ? 'text-[#3B50F0]' : 'text-slate-400'} />
              </div>
              <p className="text-[10.5px] text-slate-500">4-6 Pax &bull; Innova Crysta</p>
            </div>
          </div>
        </div>

        {/* Submit CTA (Fitts' Law: Large 44px prominent hit area) */}
        <button
          type="submit"
          disabled={isSubmitting}
          className="btn-primary-indigo w-full h-11 text-xs font-bold rounded-xl gap-2 mt-1"
        >
          <span>{isSubmitting ? 'Verifying Dispatch Slots...' : 'Continue to Booking Details'}</span>
          <ArrowRight size={15} />
        </button>
      </form>

      {/* Booking Confirmation Feedback Modal */}
      {bookingSuccessModal && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-sm w-full p-5 text-center">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 size={26} />
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-1">Dispatch Request Initiated!</h3>
            <p className="text-xs text-slate-600 mb-3 leading-relaxed">
              Your booking from <strong>{pickupLocation}</strong> to <strong>{destination}</strong> on {date} at {time} ({vehicleCategory.toUpperCase()}) has been queued to HireD 24/7 Operations Desk.
            </p>
            <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-left text-xs mb-4">
              <p className="text-[11px] text-slate-500">Assigned Reference: <strong className="font-mono text-indigo-600">#REQ-303</strong></p>
              <p className="text-[11px] text-slate-500">Chauffeur SLA: <strong>Guaranteed &lt; 15m Dispatch</strong></p>
            </div>
            <button
              type="button"
              onClick={() => {
                setBookingSuccessModal(false);
                setDestination('');
              }}
              className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-xl shadow-xs transition"
            >
              Done & Return to Dashboard
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DriverBookingCard;
