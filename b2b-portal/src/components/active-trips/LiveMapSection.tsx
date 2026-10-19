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
  X,
} from 'lucide-react';
import type { ActiveTripItem } from './activeTripsTypes';

interface LiveMapSectionProps {
  selectedTrip: ActiveTripItem;
  allTrips: ActiveTripItem[];
  onSelectTrip: (trip: ActiveTripItem) => void;
  onClose?: () => void;
}

export const LiveMapSection: React.FC<LiveMapSectionProps> = ({
  selectedTrip,
  allTrips: _allTrips,
  onClose,
}) => {
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [activeLayer, setActiveLayer] = useState<'standard' | 'satellite' | 'traffic'>('traffic');

  const handleZoomIn = () => setZoomLevel((prev) => Math.min(prev + 0.15, 1.4));
  const handleZoomOut = () => setZoomLevel((prev) => Math.max(prev - 0.15, 0.85));

  const isTrip1 = selectedTrip.id === 'trp-8492';

  return (
    <div className="live-map-card">
      {/* Map Header */}
      <div className="live-map-header">
        <div className="live-map-title-row">
          <div className="live-map-title">
            <MapPin size={16} color="#3B50F0" />
            <span>Live Driver Locations</span>
          </div>
          <span className="live-updates-tag" style={{ padding: '3px 10px', fontSize: 11 }}>
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                backgroundColor: '#10B981',
                display: 'inline-block',
              }}
            />
            Live
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            type="button"
            onClick={() => alert(`Opening live telemetry monitor for ${selectedTrip.tripCode}`)}
            className="live-map-view-link"
            style={{ background: 'none', border: 'none' }}
          >
            <span>View Full Map</span>
            <ExternalLink size={13} />
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title="Close Map"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 26,
                height: 26,
                borderRadius: 6,
                border: '1px solid #CBD5E1',
                backgroundColor: '#F8FAFC',
                color: '#475569',
                cursor: 'pointer',
              }}
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Map Canvas Viewport */}
      <div className="live-map-viewport">
        {/* SVG Vector Map of Bengaluru */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            transform: `scale(${zoomLevel})`,
            transformOrigin: 'center center',
            transition: 'transform 0.3s ease',
          }}
        >
          <svg
            viewBox="0 0 800 500"
            style={{ width: '100%', height: '100%' }}
            preserveAspectRatio="xMidYMid slice"
          >
            <defs>
              <pattern id="gridPattern" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#DDE7EC" strokeWidth="0.8" />
              </pattern>
              <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
                <feDropShadow dx="0" dy="2" stdDeviation="3" floodOpacity="0.25" />
              </filter>
            </defs>

            {/* Base Background Terrain */}
            <rect width="800" height="500" fill="#EDF3F7" />
            <rect width="800" height="500" fill="url(#gridPattern)" />

            {/* Lakes */}
            <path
              d="M 520 330 C 560 320, 600 350, 590 380 C 570 410, 510 400, 500 370 Z"
              fill="#CFE5F5"
              stroke="#B3D7F0"
              strokeWidth="1"
            />
            <path
              d="M 330 160 C 360 150, 390 170, 380 190 C 360 210, 320 200, 310 180 Z"
              fill="#CFE5F5"
              stroke="#B3D7F0"
              strokeWidth="1"
            />
            <path
              d="M 440 250 C 460 245, 470 260, 465 275 C 450 280, 435 270, 440 250 Z"
              fill="#CFE5F5"
              stroke="#B3D7F0"
              strokeWidth="1"
            />

            {/* Major Arterial Roads / Highways */}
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

            {/* Outer Ring Road Expressway */}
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

            {/* City Locality Labels */}
            <g className="map-labels" style={{ fontSize: 11, fontWeight: 700, fill: '#64748B' }}>
              <text x="350" y="160">Hebbal</text>
              <text x="470" y="115">Yelahanka</text>
              <text x="630" y="270">Whitefield</text>
              <text x="360" y="295" style={{ fill: '#0F172A', fontWeight: 900, fontSize: 14 }}>Bengaluru</text>
              <text x="390" y="380">Koramangala</text>
              <text x="520" y="340">Marathahalli</text>
              <text x="560" y="420">HSR Layout</text>
              <text x="170" y="390">Kengeri</text>
              <text x="560" y="470">Electronic City</text>
            </g>

            {/* Active Route Polylines */}
            {isTrip1 ? (
              <>
                <path
                  d="M 230 390 L 260 340 L 320 310 L 370 280 L 420 260 L 520 340"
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
                {/* Destination Tech Park Marker */}
                <circle cx="520" cy="340" r="10" fill="#EF4444" />
                <circle cx="520" cy="340" r="18" fill="#EF4444" fillOpacity="0.2" />

                {/* Moving Vehicle Position */}
                <g transform="translate(370, 280)">
                  <circle cx="0" cy="0" r="16" fill="#3B50F0" fillOpacity="0.25" />
                  <circle cx="0" cy="0" r="12" fill="#2563EB" filter="url(#shadow)" />
                  <path d="M -5 -3 L 5 -3 L 6 3 L -6 3 Z M -4 -4 L 4 -4 L 3 -6 L -3 -6 Z" fill="#FFFFFF" />
                  <circle cx="-3" cy="3" r="1.5" fill="#1E293B" />
                  <circle cx="3" cy="3" r="1.5" fill="#1E293B" />
                </g>
              </>
            ) : (
              <>
                <path
                  d="M 640 270 L 530 310 L 440 300 L 360 295"
                  fill="none"
                  stroke="#0284C7"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  filter="url(#shadow)"
                />
                <circle cx="640" cy="270" r="11" fill="#10B981" />
                <text x="640" y="274" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="bold">
                  A
                </text>
                <circle cx="360" cy="295" r="10" fill="#EF4444" />
                <g transform="translate(530, 310)">
                  <circle cx="0" cy="0" r="16" fill="#0284C7" fillOpacity="0.25" />
                  <circle cx="0" cy="0" r="12" fill="#0284C7" filter="url(#shadow)" />
                  <path d="M -5 -3 L 5 -3 L 6 3 L -6 3 Z M -4 -4 L 4 -4 L 3 -6 L -3 -6 Z" fill="#FFFFFF" />
                </g>
              </>
            )}
          </svg>
        </div>

        {/* Floating Callout for Active Driver on Map */}
        <div
          className="map-driver-popup"
          style={{
            left: isTrip1 ? '46%' : '66%',
            top: isTrip1 ? '56%' : '62%',
            transform: 'translate(-50%, -100%)',
          }}
        >
          <div className="popup-driver-name-row">
            <span className="popup-driver-name">{selectedTrip.driver.name}</span>
            <span className="popup-plate-badge">{selectedTrip.vehicle.licensePlate}</span>
          </div>
          <div className="popup-speed-row">
            <span className="popup-speed">{selectedTrip.telemetry.speed}</span>
            <span className="popup-eta-left">
              {selectedTrip.telemetry.estimatedMinutes} mins remaining
            </span>
          </div>
          {/* Pointer arrow below bubble */}
          <div
            style={{
              position: 'absolute',
              left: '50%',
              bottom: -5,
              width: 10,
              height: 10,
              backgroundColor: '#FFFFFF',
              borderRight: '1px solid #CBD5E1',
              borderBottom: '1px solid #CBD5E1',
              transform: 'translateX(-50%) rotate(45deg)',
            }}
          />
        </div>

        {/* Floating Destination Badge */}
        <div
          style={{
            position: 'absolute',
            right: 16,
            top: 16,
            backgroundColor: 'rgba(255, 255, 255, 0.95)',
            borderRadius: 8,
            padding: '6px 12px',
            border: '1px solid #CBD5E1',
            boxShadow: '0 2px 8px rgba(15, 23, 42, 0.1)',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 12,
            fontWeight: 800,
            color: '#0F172A',
          }}
        >
          <MapPin size={14} color="#3B50F0" />
          <span>{selectedTrip.destination.title}</span>
        </div>

        {/* Floating Map Controls on Right */}
        <div className="map-controls-box">
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Zoom in"
            className="map-control-btn"
          >
            <Plus size={15} />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Zoom out"
            className="map-control-btn"
          >
            <Minus size={15} />
          </button>
          <div style={{ height: 1, backgroundColor: '#E2E8F0', margin: '2px 0' }} />
          <button
            type="button"
            onClick={() => {
              const layers: ('standard' | 'satellite' | 'traffic')[] = ['standard', 'satellite', 'traffic'];
              const next = layers[(layers.indexOf(activeLayer) + 1) % layers.length];
              setActiveLayer(next);
            }}
            title={`Layer: ${activeLayer}`}
            aria-label="Toggle map layer"
            className="map-control-btn"
            style={{ color: activeLayer === 'traffic' ? '#3B50F0' : '#475569' }}
          >
            <Layers size={15} />
          </button>
          <button
            type="button"
            onClick={() => alert('Entering expanded telemetry view')}
            aria-label="Fullscreen map"
            className="map-control-btn"
          >
            <Maximize2 size={14} />
          </button>
        </div>
      </div>

      {/* Under Map: Live Telemetry Metrics Strip */}
      <div className="map-telemetry-bar">
        {/* Distance Left */}
        <div className="telemetry-cell">
          <div className="telemetry-cell-icon" style={{ backgroundColor: '#EFF6FF', color: '#3B50F0' }}>
            <Navigation size={16} />
          </div>
          <div>
            <div className="telemetry-cell-val">{selectedTrip.telemetry.distanceLeftKm} km</div>
            <div className="telemetry-cell-lbl">Distance Left</div>
          </div>
        </div>

        {/* Estimated Time */}
        <div className="telemetry-cell">
          <div className="telemetry-cell-icon" style={{ backgroundColor: '#EEF2FF', color: '#4F46E5' }}>
            <Clock size={16} />
          </div>
          <div>
            <div className="telemetry-cell-val">{selectedTrip.telemetry.estimatedMinutes} mins</div>
            <div className="telemetry-cell-lbl">Estimated Time</div>
          </div>
        </div>

        {/* Current Speed */}
        <div className="telemetry-cell">
          <div className="telemetry-cell-icon" style={{ backgroundColor: '#E0F2FE', color: '#0284C7' }}>
            <Gauge size={16} />
          </div>
          <div>
            <div className="telemetry-cell-val">{selectedTrip.telemetry.speed}</div>
            <div className="telemetry-cell-lbl">Current Speed</div>
          </div>
        </div>

        {/* Traffic Condition */}
        <div className="telemetry-cell">
          <div className="telemetry-cell-icon" style={{ backgroundColor: '#ECFDF5', color: '#10B981' }}>
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                backgroundColor: '#10B981',
                display: 'inline-block',
              }}
            />
          </div>
          <div>
            <div className="telemetry-cell-val">{selectedTrip.telemetry.traffic}</div>
            <div className="telemetry-cell-lbl">Traffic Condition</div>
          </div>
        </div>
      </div>
    </div>
  );
};
