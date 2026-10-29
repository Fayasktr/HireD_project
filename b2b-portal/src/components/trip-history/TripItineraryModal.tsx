/**
 * TripItineraryModal — SRP: Modal displaying the Executive Itinerary Pass view.
 */
import React from 'react';
import { X, Plane, Navigation, Printer, CheckCircle2 } from 'lucide-react';
import type { HistoryTrip } from './tripHistoryTypes';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  trips: HistoryTrip[];
}

export const TripItineraryModal: React.FC<Props> = ({
  isOpen,
  onClose,
  trips,
}) => {
  if (!isOpen) return null;

  return (
    <div className="th-modal-backdrop" onClick={onClose}>
      <div className="th-modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="th-modal-header">
          <div className="flex items-center gap-2">
            <Plane size={18} className="text-indigo-600" />
            <h3 className="text-base font-bold text-slate-900">
              Executive Itinerary Pass Archive
            </h3>
            <span className="th-journey-pill">Verified Boarding Passes</span>
          </div>
          <button
            type="button"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="th-modal-body">
          <p className="text-xs text-slate-500 mb-4">
            Official travel manifests with dual GPS and OTP boarding verifications for corporate auditing.
          </p>

          {trips.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 italic">
              No closed journeys available to generate executive itinerary passes.
            </div>
          ) : (
            <div className="space-y-4">
              {trips.map((trip) => (
                <div key={trip.id} className="th-itinerary-card">
                  <div className="th-itin-header">
                    <div>
                      <span className="font-mono text-xs font-bold text-indigo-600">{trip.refCode}</span>
                      <h4 className="text-sm font-bold text-slate-900">{trip.categoryDisplay}</h4>
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-slate-500">{trip.dateLabel}</span>
                      <div className="text-xs font-bold text-emerald-600 flex items-center gap-1 justify-end">
                        <CheckCircle2 size={12} />
                        <span>
                          {trip.otpCode && trip.otpCode !== '—'
                            ? `OTP [${trip.otpCode}] Verified`
                            : 'Status: Completed'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="th-itin-route">
                    <div className="flex items-start gap-2">
                      <Navigation size={14} className="text-emerald-500 mt-0.5 shrink-0" />
                      <div>
                        <div className="text-xs font-bold text-slate-700">{trip.origin.label}</div>
                        <div className="text-xs text-slate-500">{trip.origin.address}</div>
                      </div>
                    </div>
                    <div className="th-itin-route-line" />
                    <div className="flex items-start gap-2">
                      <Navigation size={14} className="text-indigo-600 mt-0.5 shrink-0" />
                      <div>
                        <div className="text-xs font-bold text-slate-700">{trip.destination.label}</div>
                        <div className="text-xs text-slate-500">{trip.destination.address}</div>
                      </div>
                    </div>
                  </div>

                  <div className="th-itin-footer">
                    <div className="text-xs text-slate-600">
                      Passenger: <strong>{trip.passenger.name}</strong> • Driver: {trip.driver.name} ({trip.vehicle.plate})
                    </div>
                    <div className="text-xs font-bold text-slate-900">{trip.fareLabel}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="th-modal-footer">
          <button
            type="button"
            className="th-btn-export"
            onClick={() => window.print()}
          >
            <Printer size={14} />
            <span>Print Itinerary Manifest</span>
          </button>
          <button
            type="button"
            className="th-btn-book"
            onClick={onClose}
          >
            Close Itinerary View
          </button>
        </div>
      </div>
    </div>
  );
};
