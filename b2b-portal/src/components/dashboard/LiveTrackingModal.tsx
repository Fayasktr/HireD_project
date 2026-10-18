import React from 'react';
import {
  X,
  Navigation,
  Phone,
} from 'lucide-react';

export interface LiveTrackingModalProps {
  tripId: string | null;
  onClose: () => void;
  onCallDriver: (name: string, phone: string) => void;
}

export const LiveTrackingModal: React.FC<LiveTrackingModalProps> = ({
  tripId,
  onClose,
  onCallDriver,
}) => {
  if (!tripId) return null;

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
                  In Transit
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
          <svg
            viewBox="0 0 600 300"
            className="w-full h-full object-cover"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Background Grid */}
            <rect width="600" height="300" fill="#EBF2FA" />
            <path d="M0 60H600M0 140H600M0 220H600" stroke="#FFFFFF" strokeWidth="6" />
            <path d="M100 0V300M250 0V300M420 0V300M530 0V300" stroke="#FFFFFF" strokeWidth="6" />
            {/* Water / Lake */}
            <path d="M350 40C400 40 450 70 480 110C420 130 380 90 350 40Z" fill="#BFDBFE" />
            {/* Parks */}
            <rect x="40" y="80" width="130" height="90" rx="8" fill="#DCFCE7" opacity="0.8" />
            <rect x="300" y="170" width="160" height="70" rx="8" fill="#DCFCE7" opacity="0.8" />

            {/* Live GPS Route */}
            <path
              d="M80 200 C 180 200, 240 120, 380 120 C 440 120, 480 80, 520 80"
              stroke="#3B50F0"
              strokeWidth="5"
              strokeLinecap="round"
            />

            {/* Origin Pin */}
            <g transform="translate(80, 200)">
              <circle r="7" fill="#3B50F0" />
              <circle r="14" stroke="#3B50F0" strokeWidth="2" opacity="0.4" />
              <text y="24" textAnchor="middle" fill="#1E293B" fontSize="10" fontWeight="bold">
                Pickup: Terminal 3
              </text>
            </g>

            {/* Destination Pin */}
            <g transform="translate(520, 80)">
              <circle r="7" fill="#EF4444" />
              <circle r="14" stroke="#EF4444" strokeWidth="2" opacity="0.4" className="animate-ping" />
              <text y="24" textAnchor="middle" fill="#1E293B" fontSize="10" fontWeight="bold">
                Drop: HQ Tech Park
              </text>
            </g>

            {/* Vehicle Live Position with Indicator */}
            <g transform="translate(350, 115)">
              <circle r="14" fill="#1E293B" />
              <circle r="11" fill="#3B50F0" />
              <circle r="20" stroke="#3B50F0" strokeWidth="1.5" opacity="0.4" />
            </g>
          </svg>

          {/* Telemetry Floating Card */}
          <div className="absolute bottom-3 left-3 bg-white/95 backdrop-blur-xs p-2.5 rounded-xl border border-slate-200 shadow-md text-xs space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-800">Toyota Etios (KA 01 MJ 4920)</span>
              <span className="text-emerald-700 font-semibold">&bull; 48 km/h</span>
            </div>
            <p className="text-[11px] text-slate-500">
              Remaining: <strong>7.4 km</strong> &bull; Estimated Arrival: <strong>15:10 (In 18 mins)</strong>
            </p>
          </div>
        </div>

        {/* Modal Info Footer */}
        <div className="p-4 bg-white flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-slate-200 overflow-hidden border border-slate-300 shrink-0">
              <img
                src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80"
                alt="Rajesh Kumar"
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900">
                Rajesh Kumar <span className="text-amber-500">&#9733; 4.9</span>
              </p>
              <p className="text-[11px] text-slate-500">+91 98450 44321 &bull; Chauffeur Standby</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onCallDriver('Rajesh Kumar', '+91 98450 44321')}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-xl shadow-xs flex items-center gap-1.5 transition"
            >
              <Phone size={13} />
              <span>Call Chauffeur</span>
            </button>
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
