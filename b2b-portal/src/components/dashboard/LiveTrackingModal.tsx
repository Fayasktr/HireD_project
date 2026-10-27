import React from 'react';
import {
  X,
  Navigation,
  Phone,
  User,
} from 'lucide-react';
import { JourneyMap } from './JourneyMap';
import type { ActiveJourneyItem } from './ActiveJourneysSection';

export interface LiveTrackingModalProps {
  tripId: string | null;
  journey?: ActiveJourneyItem | null;
  onClose: () => void;
  onCallDriver: (name: string, phone: string) => void;
}

export const LiveTrackingModal: React.FC<LiveTrackingModalProps> = ({
  tripId,
  journey,
  onClose,
  onCallDriver,
}) => {
  if (!tripId) return null;

  const driver = journey?.driver;
  const vehicleText = journey ? `${journey.vehicleModel} (${journey.plateNumber})` : 'Assigned Fleet Vehicle';
  const speedText = journey?.currentSpeed ? `• ${journey.currentSpeed}` : '';
  const remainingText = journey?.distanceLeft ? `Remaining: ${journey.distanceLeft}` : 'In Transit';
  const etaText = journey?.estimatedArrival ? `Estimated Arrival: In ${journey.estimatedArrival}` : '';

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 z-50 animate-in fade-in"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Navigation size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm text-slate-900">
                  Live Journey Tracking #{tripId}
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-bold text-[10.5px]">
                  {journey?.statusText || 'In Transit'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                GPS telemetry streaming from vehicle onboard telematics
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Map View */}
        <div className="relative h-64 sm:h-72 w-full bg-slate-100 overflow-hidden">
          <JourneyMap />

          {/* Telemetry Floating Card */}
          <div className="absolute bottom-3 left-3 bg-white/95 backdrop-blur-xs p-2.5 rounded-xl border border-slate-200 shadow-md text-xs space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-800">{vehicleText}</span>
              {speedText && <span className="text-emerald-700 font-semibold">{speedText}</span>}
            </div>
            <p className="text-[11px] text-slate-500">
              <strong>{remainingText}</strong> {etaText && <>• {etaText}</>}
            </p>
          </div>
        </div>

        {/* Modal Info Footer */}
        <div className="p-4 bg-white flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
          <div className="flex items-center gap-3">
            {driver?.avatarUrl ? (
              <div className="w-10 h-10 rounded-full bg-slate-200 overflow-hidden border border-slate-300 shrink-0">
                <img
                  src={driver.avatarUrl}
                  alt={driver.name}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center font-bold text-sm shrink-0 border border-slate-200">
                {driver?.name ? driver.name.charAt(0) : <User size={18} />}
              </div>
            )}
            <div>
              <p className="text-xs font-bold text-slate-900">
                {driver?.name || 'Assigned Chauffeur'}
                {driver?.rating ? <span className="text-amber-500 ml-1">&#9733; {driver.rating}</span> : null}
              </p>
              <p className="text-[11px] text-slate-500">
                {driver?.phone ? `${driver.phone} • Chauffeur Standby` : 'Corporate Dispatch Verified'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {driver?.phone && (
              <button
                type="button"
                onClick={() => onCallDriver(driver.name, driver.phone || '')}
                className="px-3.5 py-2 bg-[#6F2794] hover:bg-[#5B1F7A] text-white font-semibold text-xs rounded-xl shadow-xs flex items-center gap-1.5 transition cursor-pointer"
              >
                <Phone size={13} />
                <span>Call Chauffeur</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LiveTrackingModal;
