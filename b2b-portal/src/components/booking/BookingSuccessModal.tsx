import React from 'react';
import { CheckCircle2, Copy, ArrowRight, ShieldCheck, Calendar, MapPin, User, Car, Clock, FileText } from 'lucide-react';

export interface BookingSuccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookingRef: string;
  vehicleName: string;
  transmission?: 'automatic' | 'manual';
  fuelType?: string;
  reportingDate: string;
  reportingTime: string;
  pickupLocation: string;
  passengerName?: string;
  tripNotes?: string;
  onGoToDashboard: () => void;
}

export const BookingSuccessModal: React.FC<BookingSuccessModalProps> = ({
  isOpen,
  onClose,
  bookingRef,
  vehicleName,
  transmission,
  fuelType,
  reportingDate,
  reportingTime,
  pickupLocation,
  passengerName,
  tripNotes,
  onGoToDashboard,
}) => {
  const [copied, setCopied] = React.useState(false);

  if (!isOpen) return null;

  const handleCopyRef = () => {
    navigator.clipboard.writeText(bookingRef);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="success-modal-title"
    >
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-slate-100 flex flex-col gap-5">
        {/* Header Icon & Title */}
        <div className="text-center flex flex-col items-center">
          <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mb-3 ring-8 ring-emerald-50">
            <CheckCircle2 size={32} />
          </div>
          <h2 id="success-modal-title" className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Driver Order Request Submitted!
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Submitted to Central Operations Desk for review &amp; quotation.
          </p>
        </div>

        {/* Reference Badge Card */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Order Reference
            </div>
            <div className="text-lg font-black font-mono text-slate-900">
              {bookingRef}
            </div>
          </div>
          <button
            type="button"
            onClick={handleCopyRef}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 transition cursor-pointer"
          >
            <Copy size={13} />
            <span>{copied ? 'Copied!' : 'Copy Ref'}</span>
          </button>
        </div>

        {/* Quick Recap */}
        <div className="space-y-2 text-xs text-slate-600 border border-slate-100 rounded-xl p-3.5 bg-slate-50/50">
          <div className="flex items-center gap-2">
            <Car size={14} className="text-slate-400 shrink-0" />
            <span className="font-semibold text-slate-800">
              {vehicleName}
              {transmission ? ` • ${transmission === 'automatic' ? 'Automatic (Gearless)' : 'Manual (Geared)'}` : ''}
              {fuelType ? ` • ${fuelType === 'electric' ? 'EV (ELECTRIC)' : 'NON-ELECTRIC'}` : ''}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar size={14} className="text-slate-400 shrink-0" />
            <span>{reportingDate} at {reportingTime}</span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin size={14} className="text-slate-400 shrink-0" />
            <span className="truncate">{pickupLocation || 'Grand Hyatt Executive Lobby'}</span>
          </div>
          {passengerName && (
            <div className="flex items-center gap-2">
              <User size={14} className="text-slate-400 shrink-0" />
              <span>Passenger: {passengerName}</span>
            </div>
          )}
          {tripNotes && (
            <div className="flex items-start gap-2">
              <FileText size={14} className="text-slate-400 shrink-0 mt-0.5" />
              <span className="truncate">Notes: {tripNotes}</span>
            </div>
          )}
          <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs font-bold text-slate-900">
            <span>Quotation Status:</span>
            <span className="inline-flex items-center gap-1.5 text-amber-800 font-bold bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200 text-[11px]">
              <Clock size={12} className="text-amber-600" />
              <span>Pending Admin Review &amp; Quote</span>
            </span>
          </div>
        </div>

        {/* Admin Review & Quotation Notice */}
        <div className="flex items-start gap-2.5 p-3 bg-indigo-50/70 border border-indigo-100 rounded-xl text-xs text-indigo-950">
          <ShieldCheck size={16} className="text-indigo-600 shrink-0 mt-0.5" />
          <span>
            The admin desk will review your route details, calculate the trip amount, and accept the request. You will then receive a notification with the approved quote.
          </span>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs sm:text-sm hover:bg-slate-50 transition cursor-pointer"
          >
            Create Another Order
          </button>
          <button
            type="button"
            onClick={onGoToDashboard}
            className="flex-1 py-2.5 px-4 rounded-xl bg-indigo-600 text-white font-bold text-xs sm:text-sm shadow-md hover:bg-indigo-700 transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Back to Dashboard</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};
