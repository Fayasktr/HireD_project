import React, { useState } from 'react';
import {
  Car,
  Navigation,
  Phone,
  ShieldAlert,
  Copy,
  Check,
  Plane,
  ArrowRight,
  ExternalLink,
  MapPin,
} from 'lucide-react';

export interface ActiveJourneysSectionProps {
  onOpenLiveTracking: (tripId: string) => void;
  onCallDriver: (driverName: string, phone: string) => void;
}

export const ActiveJourneysSection: React.FC<ActiveJourneysSectionProps> = ({
  onOpenLiveTracking,
  onCallDriver,
}) => {
  const [copiedOtp, setCopiedOtp] = useState<string | null>(null);

  const handleCopyOtp = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedOtp(code);
    setTimeout(() => setCopiedOtp(null), 2500);
  };

  return (
    <section
      id="active-journeys-section"
      className="surface-card"
      aria-label="Live Active Journeys Overview"
    >
      {/* Section Header */}
      <div className="surface-card-header">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 text-[#3B50F0] flex items-center justify-center">
            <Car size={18} />
          </div>
          <h2 className="surface-card-title">
            Live Active Journeys
            <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-bold border border-blue-100">
              2 Active
            </span>
          </h2>
        </div>

        <button
          type="button"
          onClick={() => onOpenLiveTracking('TRP-8492')}
          className="text-xs font-bold text-[#3B50F0] hover:text-[#2F42DE] flex items-center gap-1 transition"
        >
          <span>View Live Tracking</span>
          <ArrowRight size={14} />
        </button>
      </div>

      {/* Journey Card 1: Full Detail with Route Map Widget */}
      <div className="journey-item-card">
        {/* Top Reference & Vehicle Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold px-2 py-0.5 bg-slate-100 text-slate-800 rounded-md">
              #TRP-8492
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-blue-500 animate-ping" />
              <span>In Transit (ETA 18 mins)</span>
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <Car size={14} className="text-slate-400" />
            <span>Toyota Etios</span>
            <span className="font-mono font-bold px-1.5 py-0.5 bg-slate-50 border border-slate-300 rounded text-[11px] tracking-wide text-slate-900 shadow-2xs">
              KA 01 MJ 4920
            </span>
          </div>
        </div>

        {/* Passenger Information Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-50/80 rounded-xl mb-4 border border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0">
              SJ
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900">
                Sarah Jenkins <span className="font-normal text-slate-500">(VP Enterprise Sales)</span>
              </p>
              <p className="text-[11px] text-slate-500">
                +91 98450 11223 &bull; Cost Center: Sales / Executive Travel
              </p>
            </div>
          </div>
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-200/70 text-slate-700">
            Solo Executive
          </span>
        </div>

        {/* Route Details & Interactive Mini Vector Map */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center mb-4">
          {/* Left: Progress Track with 8pt spacing & zero collision */}
          <div className="md:col-span-8">
            <div className="route-timeline-container">
              {/* Origin */}
              <div className="route-stop-row">
                <div className="w-2.5 h-2.5 rounded-full bg-[#3B50F0] ring-4 ring-indigo-100 shrink-0" />
                <p className="font-semibold text-xs text-slate-900">
                  Pickup: Terminal 3, Airport <span className="font-normal text-slate-500">(14:15)</span>
                </p>
              </div>

              {/* Simulated Live Route Bar with Vehicle position */}
              <div className="route-bar-track">
                <div className="route-bar-progress" style={{ width: '65%' }} />
                <div className="route-vehicle-marker" style={{ left: '65%' }} title="Vehicle in transit">
                  <Car size={13} />
                </div>
              </div>

              {/* Destination */}
              <div className="route-stop-row">
                <MapPin size={14} className="text-[#3B50F0] shrink-0" />
                <p className="font-semibold text-xs text-slate-900">
                  Drop: HQ Tech Park, Outer Ring Rd <span className="font-normal text-slate-500">(Est 15:10)</span>
                </p>
              </div>

              {/* Telemetry info */}
              <div className="flex flex-wrap items-center gap-3 text-[11px] pt-1 text-slate-500">
                <span className="text-emerald-700 font-semibold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block"></span> Departed on-time
                </span>
                <span>
                  Remaining: <strong className="text-slate-800">7.4 km</strong> &bull; Traffic: <strong className="text-slate-800">Moderate (Surge-free)</strong>
                </span>
              </div>
            </div>
          </div>

          {/* Right: Stylized Vector Route Map Widget */}
          <div className="md:col-span-4 flex justify-center md:justify-end">
            <div
              className="mini-map-container cursor-pointer group"
              onClick={() => onOpenLiveTracking('TRP-8492')}
              title="Click to view full live tracking"
            >
              <svg
                viewBox="0 0 200 130"
                className="w-full h-full object-cover"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                {/* Map Grid / Streets */}
                <rect width="200" height="130" fill="#E8EFF8" />
                <path d="M0 30H200M0 70H200M0 105H200" stroke="#FFFFFF" strokeWidth="4" />
                <path d="M40 0V130M95 0V130M155 0V130" stroke="#FFFFFF" strokeWidth="4" />
                {/* Park Zone */}
                <rect x="12" y="38" width="55" height="26" rx="4" fill="#DCFCE7" opacity="0.8" />
                {/* Curved GPS Route */}
                <path
                  d="M25 90 C 60 90, 80 55, 120 55 C 150 55, 160 35, 175 35"
                  stroke="#3B50F0"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                {/* Origin Pin */}
                <circle cx="25" cy="90" r="4" fill="#3B50F0" />
                {/* Destination Pin */}
                <circle cx="175" cy="35" r="5" fill="#EF4444" />
                <circle cx="175" cy="35" r="9" stroke="#EF4444" strokeWidth="1.5" opacity="0.5" />
                {/* Vehicle Marker */}
                <g transform="translate(112, 47)">
                  <circle cx="8" cy="8" r="9" fill="#1E293B" />
                  <circle cx="8" cy="8" r="7" fill="#3B50F0" />
                </g>
              </svg>

              {/* Floating ETA Badge */}
              <div className="absolute top-2 right-2 bg-white/95 backdrop-blur-xs px-2 py-0.5 rounded-md shadow-xs border border-slate-200 text-[10px] font-bold text-slate-800">
                7.4 km &bull; ETA 18m
              </div>

              {/* Hover Overlay */}
              <div className="absolute inset-0 bg-indigo-900/10 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                <span className="text-[10px] font-bold bg-white text-indigo-600 px-2 py-1 rounded shadow">
                  Expand Map
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Driver Assigned Row & Quick Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 mb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-slate-200 overflow-hidden border border-slate-300 shrink-0">
              <img
                src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80"
                alt="Chauffeur Rajesh Kumar"
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <span>Rajesh Kumar</span>
                <span className="text-amber-500 font-semibold">&#9733; 4.9</span>
                <span className="text-[11px] text-slate-400 font-normal">(1,420 trips)</span>
              </p>
              <p className="text-[11px] text-slate-500">
                HireD Tier-1 Executive Chauffeur (English / Hindi / Kannada)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onCallDriver('Rajesh Kumar', '+91 98450 44321')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 transition shadow-2xs"
            >
              <Phone size={13} className="text-indigo-600" />
              <span>Call Driver</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenLiveTracking('TRP-8492')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 border border-indigo-100 rounded-lg text-xs font-semibold text-indigo-700 transition"
            >
              <Navigation size={13} />
              <span>Live Track</span>
            </button>
          </div>
        </div>

        {/* Drop-Off Completion OTP Banner */}
        <div className="p-3 bg-blue-50/70 border border-blue-100 rounded-xl flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <ShieldAlert size={16} className="text-blue-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">
                Drop-off Completion OTP
              </p>
              <p className="text-[11px] text-slate-600 leading-snug">
                Share this 4-digit code with the chauffeur upon arrival at HQ Tech Park to officially verify &amp; close the journey.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <span className="font-mono text-2xl font-black tracking-widest px-3 py-1 bg-white border border-blue-200 rounded-lg text-slate-900 shadow-2xs">
              8492
            </span>
            <button
              type="button"
              onClick={() => handleCopyOtp('8492')}
              className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 rounded-lg transition shadow-2xs"
            >
              {copiedOtp === '8492' ? (
                <>
                  <Check size={13} className="text-emerald-600" />
                  <span className="text-emerald-700">Copied</span>
                </>
              ) : (
                <>
                  <Copy size={13} />
                  <span>Copy Code</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Journey Card 2: Driver Assigned / Terminal Pickup */}
      <div className="journey-item-card bg-slate-50/40">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold px-2 py-0.5 bg-slate-100 text-slate-800 rounded-md">
              #TRP-8490
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
              <span>Driver Assigned (Pickup in 6 mins)</span>
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <Car size={14} className="text-slate-400" />
            <span>Innova Crysta (Premium MPV)</span>
            <span className="font-mono font-bold px-1.5 py-0.5 bg-white border border-slate-300 rounded text-[11px] text-slate-900 shadow-2xs">
              KA 04 EA 1102
            </span>
          </div>
        </div>

        {/* Passenger / Group */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center shrink-0">
              CD
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900">
                Client Delegation (4 Pax) &mdash;{' '}
                <span className="font-normal text-slate-600">Host: Alex Morgan (Dir. Product)</span>
              </p>
              <div className="inline-flex items-center gap-1 text-[11px] text-blue-700 font-semibold mt-0.5">
                <Plane size={12} />
                <span>Flight BA-118 Synced (Arrived On Schedule)</span>
              </div>
            </div>
          </div>
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-200/70 text-slate-700">
            Executive Delegation
          </span>
        </div>

        {/* Driver & Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-slate-200/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-slate-200 overflow-hidden border border-slate-300 shrink-0">
              <img
                src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=80"
                alt="Amit Sharma"
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900">
                Amit Sharma <span className="text-amber-500 font-semibold">&#9733; 4.85</span>
              </p>
              <p className="text-[11px] text-slate-500">At Arrival Pillar 12 - Terminal 1</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onCallDriver('Amit Sharma', '+91 98450 77112')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 transition shadow-2xs"
            >
              <Phone size={13} className="text-indigo-600" />
              <span>Call Driver</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenLiveTracking('TRP-8490')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 transition shadow-2xs"
            >
              <ExternalLink size={13} />
              <span>Live Track on Map</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ActiveJourneysSection;
