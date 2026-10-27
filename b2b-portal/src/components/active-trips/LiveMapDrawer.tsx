import React, { useEffect, useState } from 'react';
import {
  X,
  Navigation,
  MapPin,
  Phone,
  MessageSquare,
  Star,
  Building2,
  ArrowRight,
} from 'lucide-react';
import type { ActiveTripItem } from './activeTripsTypes';
import { LiveMapSection } from './LiveMapSection';

export interface LiveMapDrawerProps {
  isOpen: boolean;
  trip: ActiveTripItem | null;
  allTrips: ActiveTripItem[];
  onClose: () => void;
  onCallDriver?: (trip: ActiveTripItem) => void;
  onMessageDriver?: (trip: ActiveTripItem) => void;
}

export const LiveMapDrawer: React.FC<LiveMapDrawerProps> = ({
  isOpen,
  trip,
  allTrips,
  onClose,
  onCallDriver,
  onMessageDriver,
}) => {
  // Retain cached trip for smooth exit slide-out animation
  const [cachedTrip, setCachedTrip] = useState<ActiveTripItem | null>(trip);
  const [prevTrip, setPrevTrip] = useState<ActiveTripItem | null>(trip);

  if (trip && trip !== prevTrip) {
    setPrevTrip(trip);
    setCachedTrip(trip);
  }

  // ESC key listener to close drawer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const activeTrip = trip || cachedTrip;
  if (!activeTrip) return null;

  const isTransit = activeTrip.status === 'IN_TRANSIT';

  return (
    <>
      {/* Sliding Overlay Backdrop */}
      <div
        className={`live-map-drawer-backdrop ${isOpen ? 'open' : 'closed'}`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Sliding Overlay Panel From Right Side */}
      <aside
        className={`live-map-drawer-panel ${isOpen ? 'open' : 'closed'}`}
        role="dialog"
        aria-modal="true"
        aria-label={`Live Map for Trip ${activeTrip.tripCode}`}
      >
        {/* Drawer Header */}
        <div className="live-map-drawer-header">
          <div className="live-map-drawer-title-group">
            <div className="live-map-drawer-icon-box">
              <Navigation size={18} />
            </div>
            <div>
              <div className="live-map-drawer-title">
                <span>Live Trip Tracking</span>
                <span className="trip-id-pill">{activeTrip.tripCode}</span>
              </div>
              <p className="text-[11.5px] text-slate-500 font-medium">
                {activeTrip.tripName} &bull; {activeTrip.vehicle.model}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`trip-status-pill ${
                isTransit ? 'in-transit' : 'driver-arriving'
              }`}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  backgroundColor: isTransit ? '#10B981' : '#0284C7',
                  display: 'inline-block',
                }}
              />
              {activeTrip.statusLabel}
            </span>

            <button
              type="button"
              onClick={onClose}
              className="live-map-drawer-close-btn"
              title="Close Map (Esc)"
              aria-label="Close Map"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Scrollable Drawer Body */}
        <div className="live-map-drawer-body">
          {/* Quick Route Summary Card */}
          <div className="drawer-trip-summary-card">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-3">
                <img
                  src={activeTrip.driver.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'}
                  alt={activeTrip.driver.name}
                  className="w-11 h-11 rounded-full object-cover border border-slate-200 shadow-xs"
                />
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold text-slate-900 leading-tight">
                      {activeTrip.driver.name}
                    </span>
                    <span className="flex items-center gap-0.5 text-xs font-bold text-amber-600">
                      <Star size={11} fill="#F59E0B" color="#F59E0B" />
                      {activeTrip.driver.rating.toFixed(1)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    {activeTrip.vehicle.model} &bull;{' '}
                    <span className="font-mono font-semibold text-slate-700">
                      {activeTrip.vehicle.licensePlate}
                    </span>
                  </p>
                </div>
              </div>

              {/* Quick Communication Actions */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onCallDriver?.(activeTrip)}
                  className="btn-driver-action"
                  title="Call Driver"
                >
                  <Phone size={13} color="#475569" />
                  <span>Call</span>
                </button>
                <button
                  type="button"
                  onClick={() => onMessageDriver?.(activeTrip)}
                  className="btn-driver-action"
                  title="Message Driver"
                >
                  <MessageSquare size={13} color="#475569" />
                  <span>Message</span>
                </button>
              </div>
            </div>

            {/* Route Path (Pickup -> Dropoff) */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
              <div className="flex items-center gap-1.5 max-w-[45%] truncate">
                <MapPin size={13} className="text-emerald-600 shrink-0" />
                <span className="truncate font-medium">{activeTrip.pickup.title}</span>
              </div>
              <ArrowRight size={13} className="text-slate-400 shrink-0 mx-1" />
              <div className="flex items-center gap-1.5 max-w-[45%] truncate">
                <Building2 size={13} className="text-rose-500 shrink-0" />
                <span className="truncate font-semibold text-slate-900">
                  {activeTrip.destination.title}
                </span>
              </div>
            </div>
          </div>

          {/* Interactive Map Canvas Section */}
          <LiveMapSection
            selectedTrip={activeTrip}
            allTrips={allTrips}
            onSelectTrip={() => {}}
          />
        </div>

        {/* Drawer Footer Actions */}
        <div className="live-map-drawer-footer">
          <div className="flex items-center justify-between w-full">
            <div className="text-[11.5px] text-slate-500">
              Auto-refreshing live GPS telemetry &bull; Updated just now
            </div>
            <button
              type="button"
              onClick={onClose}
              className="py-1.5 px-4 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
            >
              Close Overlay
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};

export default LiveMapDrawer;
