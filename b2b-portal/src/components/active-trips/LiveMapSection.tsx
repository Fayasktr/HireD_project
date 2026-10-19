import React, { useState } from 'react';
import {
  MapPin,
  ExternalLink,
  Plus,
  Minus,
  Layers,
  Maximize2,
  Clock,
  Gauge,
  Navigation,
  Plane,
} from 'lucide-react';
import type { ActiveTripItem } from './activeTripsTypes';

interface LiveMapSectionProps {
  selectedTrip: ActiveTripItem;
  allTrips: ActiveTripItem[];
  onSelectTrip: (trip: ActiveTripItem) => void;
}

export const LiveMapSection: React.FC<LiveMapSectionProps> = ({
  selectedTrip,
  allTrips: _allTrips,
}) => {
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [activeLayer, setActiveLayer] = useState<'standard' | 'satellite' | 'traffic'>('traffic');

  const handleZoomIn = () => setZoomLevel((prev) => Math.min(prev + 0.15, 1.4));
  const handleZoomOut = () => setZoomLevel((prev) => Math.max(prev - 0.15, 0.85));

  const isTrip1 = selectedTrip.id === 'trp-8492';

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden flex flex-col">
      {/* Map Header */}
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 font-bold text-slate-900 text-sm">
            <MapPin size={16} className="text-blue-600" />
            <span>Live Driver Locations</span>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Live
          </span>
        </div>

        <button
          type="button"
          onClick={() => alert(`Opening live telemetry fullscreen monitor for ${selectedTrip.tripCode}`)}
          className="text-xs font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 transition"
        >
          <span>View Full Map</span>
          <ExternalLink size={13} />
        </button>
      </div>

      {/* Map Canvas Viewport */}
      <div className="relative w-full h-[360px] sm:h-[400px] bg-[#E8F1F5] overflow-hidden select-none">
        {/* SVG Vector Map of Bengaluru Region */}
        <div
          className="absolute inset-0 transition-transform duration-300 origin-center"
          style={{ transform: `scale(${zoomLevel})` }}
        >
          <svg
            viewBox="0 0 800 500"
            className="w-full h-full"
            preserveAspectRatio="xMidYMid slice"
          >
            <defs>
              <pattern id="gridPattern" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#DDE7EC" strokeWidth="0.8" />
              </pattern>
              {/* Route Gradient */}
              <linearGradient id="routeGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#3B50F0" />
                <stop offset="100%" stopColor="#1D4ED8" />
              </linearGradient>
              <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
                <feDropShadow dx="0" dy="2" stdDeviation="3" floodOpacity="0.25" />
              </filter>
            </defs>

            {/* Base Background Terrain */}
            <rect width="800" height="500" fill="#EDF3F7" />
            <rect width="800" height="500" fill="url(#gridPattern)" />

            {/* Lake / Water bodies */}
            {/* Bellandur / Varthur Lake */}
            <path
              d="M 520 330 C 560 320, 600 350, 590 380 C 570 410, 510 400, 500 370 Z"
              fill="#CFE5F5"
              stroke="#B3D7F0"
              strokeWidth="1"
            />
            {/* Hebbal Lake */}
            <path
              d="M 330 160 C 360 150, 390 170, 380 190 C 360 210, 320 200, 310 180 Z"
              fill="#CFE5F5"
              stroke="#B3D7F0"
              strokeWidth="1"
            />
            {/* Ulsoor Lake */}
            <path
              d="M 440 250 C 460 245, 470 260, 465 275 C 450 280, 435 270, 440 250 Z"
              fill="#CFE5F5"
              stroke="#B3D7F0"
              strokeWidth="1"
            />

            {/* Major Arterial Roads / Highways (Outer Ring Road, Bellary Rd, etc.) */}
            {/* Outer Ring Road loop */}
            <path
              d="M 180 380 C 150 290, 200 180, 330 150 C 480 120, 680 180, 660 320 C 640 420, 350 460, 250 430"
              fill="none"
              stroke="#FEFEFE"
              strokeWidth="7"
            />
            <path
              d="M 180 380 C 150 290, 200 180, 330 150 C 480 120, 680 180, 660 320 C 640 420, 350 460, 250 430"
              fill="none"
              stroke="#F3D382"
              strokeWidth="3.5"
            />

            {/* Airport Expressway (Bellary Rd NH 44 heading northeast to BLR Airport) */}
            <path
              d="M 340 280 L 370 170 L 460 110 L 610 80 L 690 90"
              fill="none"
              stroke="#FEFEFE"
              strokeWidth="8"
            />
            <path
              d="M 340 280 L 370 170 L 460 110 L 610 80 L 690 90"
              fill="none"
              stroke="#F3D382"
              strokeWidth="4"
            />

            {/* Secondary connecting road grids */}
            <path
              d="M 100 240 L 750 290 M 150 120 L 680 440 M 340 80 L 400 480 M 520 100 L 530 460 M 260 180 L 720 220"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="3"
              strokeOpacity="0.8"
            />
            <path
              d="M 80 320 L 720 370 M 220 100 L 580 360"
              fill="none"
              stroke="#FADFA5"
              strokeWidth="2"
            />

            {/* Locality Labels */}
            <g className="text-[11px] font-sans font-semibold fill-slate-500 select-none">
              <text x="350" y="160">Hebbal</text>
              <text x="470" y="115">Yelahanka</text>
              <text x="630" y="270">Whitefield</text>
              <text x="360" y="295" className="fill-slate-900 font-extrabold text-[13px]">Bengaluru</text>
              <text x="390" y="380">Koramangala</text>
              <text x="520" y="340">Marathahalli</text>
              <text x="560" y="420">HSR Layout</text>
              <text x="170" y="390">Kengeri</text>
              <text x="560" y="470">Electronic City</text>
            </g>

            {/* Active Route Polylines */}
            {isTrip1 ? (
              <>
                {/* Trip 1 Route: South/East Bengaluru -> Airport Expressway */}
                <path
                  d="M 230 390 L 260 340 L 320 310 L 370 280 L 370 170 L 460 110 L 610 80 L 690 90"
                  fill="none"
                  stroke="#3B50F0"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  filter="url(#shadow)"
                />

                {/* Origin Marker A */}
                <circle cx="230" cy="390" r="11" fill="#10B981" />
                <circle cx="230" cy="390" r="16" fill="#10B981" fillOpacity="0.25" />
                <text x="230" y="394" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="bold">
                  A
                </text>

                {/* Destination Airport Marker */}
                <circle cx="690" cy="90" r="10" fill="#EF4444" />
                <circle cx="690" cy="90" r="18" fill="#EF4444" fillOpacity="0.2" />

                {/* Moving Vehicle Position on NH 44 Highway */}
                {/* Vehicle Marker */}
                <g transform="translate(460, 110)">
                  <circle cx="0" cy="0" r="16" fill="#3B50F0" fillOpacity="0.2" className="animate-ping" />
                  <circle cx="0" cy="0" r="12" fill="#2563EB" filter="url(#shadow)" />
                  <path
                    d="M -5 -3 L 5 -3 L 6 3 L -6 3 Z M -4 -4 L 4 -4 L 3 -6 L -3 -6 Z"
                    fill="#FFFFFF"
                  />
                  <circle cx="-3" cy="3" r="1.5" fill="#1E293B" />
                  <circle cx="3" cy="3" r="1.5" fill="#1E293B" />
                </g>
              </>
            ) : (
              <>
                {/* Trip 2 Route: Whitefield to CBD */}
                <path
                  d="M 640 270 L 530 310 L 440 300 L 360 295"
                  fill="none"
                  stroke="#0284C7"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  filter="url(#shadow)"
                />
                {/* Origin Marker A */}
                <circle cx="640" cy="270" r="11" fill="#10B981" />
                <text x="640" y="274" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="bold">
                  A
                </text>

                {/* Destination Marker */}
                <circle cx="360" cy="295" r="10" fill="#EF4444" />

                {/* Vehicle position */}
                <g transform="translate(530, 310)">
                  <circle cx="0" cy="0" r="16" fill="#0284C7" fillOpacity="0.2" className="animate-ping" />
                  <circle cx="0" cy="0" r="12" fill="#0284C7" filter="url(#shadow)" />
                  <path
                    d="M -5 -3 L 5 -3 L 6 3 L -6 3 Z M -4 -4 L 4 -4 L 3 -6 L -3 -6 Z"
                    fill="#FFFFFF"
                  />
                </g>
              </>
            )}
          </svg>
        </div>

        {/* Floating Callout for Active Driver on Map */}
        {isTrip1 && (
          <div
            className="absolute z-20 bg-white/95 backdrop-blur-md rounded-xl p-2.5 shadow-lg border border-slate-200/90 pointer-events-auto transition-all animate-fade-in"
            style={{
              left: '52%',
              top: '20%',
              transform: 'translate(-50%, -100%)',
            }}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-bold text-slate-900">{selectedTrip.driver.name}</span>
              <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-mono text-[10px] font-bold">
                {selectedTrip.vehicle.licensePlate}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px]">
              <span className="font-bold text-slate-700">{selectedTrip.telemetry.speed}</span>
              <span className="font-bold text-emerald-600">
                {selectedTrip.telemetry.estimatedMinutes} mins remaining
              </span>
            </div>
            {/* Pointer arrow below bubble */}
            <div className="absolute left-1/2 -bottom-1.5 w-3 h-3 bg-white border-r border-b border-slate-200/90 transform -translate-x-1/2 rotate-45" />
          </div>
        )}

        {/* Floating Destination Badge for Kempegowda Airport */}
        {isTrip1 && (
          <div
            className="absolute z-10 bg-white/90 backdrop-blur-xs rounded-lg px-2.5 py-1 shadow-md border border-slate-200 text-xs font-bold text-slate-800 flex items-center gap-1.5"
            style={{ right: '4%', top: '15%' }}
          >
            <Plane size={13} className="text-blue-600" />
            <span>Kempegowda International Airport</span>
          </div>
        )}

        {/* Floating Map Controls on Right */}
        <div className="absolute right-4 bottom-4 z-20 flex flex-col gap-1.5 bg-white rounded-xl shadow-md border border-slate-200 p-1">
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Zoom in"
            className="w-7 h-7 flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition"
          >
            <Plus size={15} />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Zoom out"
            className="w-7 h-7 flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition"
          >
            <Minus size={15} />
          </button>
          <div className="h-px bg-slate-100 my-0.5" />
          <button
            type="button"
            onClick={() => {
              const layers: ('standard' | 'satellite' | 'traffic')[] = ['standard', 'satellite', 'traffic'];
              const next = layers[(layers.indexOf(activeLayer) + 1) % layers.length];
              setActiveLayer(next);
            }}
            title={`Layer: ${activeLayer}`}
            aria-label="Toggle map layer"
            className={`w-7 h-7 flex items-center justify-center rounded-lg transition ${
              activeLayer === 'traffic' ? 'text-blue-600 bg-blue-50' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Layers size={15} />
          </button>
          <button
            type="button"
            onClick={() => alert('Entering expanded telemetry view')}
            aria-label="Fullscreen map"
            className="w-7 h-7 flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition"
          >
            <Maximize2 size={14} />
          </button>
        </div>
      </div>

      {/* Under Map: Live Telemetry Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 border-t border-slate-100 bg-white">
        {/* Distance Left */}
        <div className="p-3.5 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Navigation size={16} />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-900 leading-tight">
              {selectedTrip.telemetry.distanceLeftKm} km
            </p>
            <p className="text-[10px] text-slate-400">Distance Left</p>
          </div>
        </div>

        {/* Estimated Time */}
        <div className="p-3.5 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Clock size={16} />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-900 leading-tight">
              {selectedTrip.telemetry.estimatedMinutes} mins
            </p>
            <p className="text-[10px] text-slate-400">Estimated Time</p>
          </div>
        </div>

        {/* Current Speed */}
        <div className="p-3.5 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-cyan-50 text-cyan-600 flex items-center justify-center shrink-0">
            <Gauge size={16} />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-900 leading-tight">
              {selectedTrip.telemetry.speed}
            </p>
            <p className="text-[10px] text-slate-400">Current Speed</p>
          </div>
        </div>

        {/* Traffic Condition */}
        <div className="p-3.5 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-900 leading-tight">
              {selectedTrip.telemetry.traffic}
            </p>
            <p className="text-[10px] text-slate-400">Traffic Condition</p>
          </div>
        </div>
      </div>
    </div>
  );
};
