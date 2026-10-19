import React from 'react';
import {
  Car,
  Plane,
  Flag,
  Check,
  MapPin,
  ArrowRight,
  Phone,
  MessageSquare,
  Eye,
  Zap,
  Star,
} from 'lucide-react';
import type { ActiveTripItem } from './activeTripsTypes';

interface ActiveTripCardProps {
  trip: ActiveTripItem;
  isSelected?: boolean;
  onSelect?: () => void;
  onCallDriver?: (trip: ActiveTripItem) => void;
  onMessageDriver?: (trip: ActiveTripItem) => void;
}

export const ActiveTripCard: React.FC<ActiveTripCardProps> = ({
  trip,
  isSelected = false,
  onSelect,
  onCallDriver,
  onMessageDriver,
}) => {
  const isTransit = trip.status === 'IN_TRANSIT';

  return (
    <div
      onClick={onSelect}
      className={`bg-white rounded-2xl border transition-all duration-200 cursor-pointer overflow-hidden p-5 sm:p-6 space-y-5 ${
        isSelected
          ? 'border-blue-600 shadow-md ring-1 ring-blue-500/20'
          : 'border-slate-200/90 shadow-xs hover:border-slate-300 hover:shadow-sm'
      }`}
    >
      {/* Top Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Trip ID Pill */}
          <span className="px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 font-mono text-xs font-bold border border-blue-100">
            {trip.tripCode}
          </span>
          {/* Trip Name Tag */}
          <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
            {trip.tripName}
          </span>
          {/* Status Badge */}
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tracking-wide ${
              isTransit
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                : 'bg-sky-50 text-sky-700 border border-sky-200/60'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isTransit ? 'bg-emerald-500 animate-pulse' : 'bg-sky-500 animate-pulse'
              }`}
            />
            {trip.statusLabel}
          </span>
        </div>

        {/* ETA & Distance Left */}
        <div className="text-right">
          <p className="text-sm font-bold text-slate-900 leading-tight">
            {trip.etaDisplay}
          </p>
          <p className="text-[11px] text-slate-500">
            {trip.distanceLeftDisplay}
          </p>
        </div>
      </div>

      {/* Horizontal Stepper Progress */}
      <div className="relative pt-2 pb-1">
        <div className="flex items-center justify-between relative z-10">
          {trip.timeline.map((step, idx) => {
            const isCompleted = step.status === 'completed';
            const isCurrent = step.status === 'current';

            return (
              <React.Fragment key={step.id}>
                {/* Step Node */}
                <div className="flex flex-col items-center text-center max-w-[80px]">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center transition-all ${
                      isCompleted
                        ? 'bg-emerald-500 text-white shadow-xs'
                        : isCurrent
                        ? 'bg-blue-600 text-white ring-4 ring-blue-100 shadow-xs'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {isCompleted ? (
                      <Check size={14} strokeWidth={3} />
                    ) : isCurrent ? (
                      <Car size={14} />
                    ) : step.iconType === 'plane' ? (
                      <Plane size={13} />
                    ) : step.iconType === 'flag' ? (
                      <Flag size={13} />
                    ) : (
                      <span className="w-2 h-2 rounded-full bg-slate-400" />
                    )}
                  </div>

                  <div className="mt-2 leading-tight">
                    <p
                      className={`text-xs font-bold ${
                        isCurrent ? 'text-blue-700' : isCompleted ? 'text-slate-800' : 'text-slate-600'
                      }`}
                    >
                      {step.time}
                    </p>
                    <p className={`text-[10px] ${isCurrent ? 'text-blue-600 font-semibold' : 'text-slate-400'}`}>
                      {step.label}
                    </p>
                  </div>
                </div>

                {/* Connecting Line between steps */}
                {idx < trip.timeline.length - 1 && (
                  <div className="flex-1 h-0.5 mx-2 relative -mt-6">
                    <div
                      className={`h-full ${
                        isCompleted && trip.timeline[idx + 1].status !== 'upcoming'
                          ? 'bg-blue-500'
                          : isCompleted
                          ? 'bg-emerald-400'
                          : 'border-t-2 border-dashed border-slate-200'
                      }`}
                    />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Vehicle Info */}
      <div className="flex items-center gap-2.5 text-xs text-slate-700 pt-1">
        <Car size={15} className="text-slate-500" />
        <span className="font-bold text-slate-900">{trip.vehicle.model}</span>
        <span className="px-2 py-0.5 rounded bg-slate-100 font-mono text-slate-600 font-medium text-[11px]">
          {trip.vehicle.licensePlate}
        </span>
        <span className="px-2 py-0.5 rounded bg-slate-50 text-slate-500 text-[11px] border border-slate-100">
          {trip.vehicle.category}
        </span>
      </div>

      {/* Pickup & Destination Grid */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr,auto,1fr] items-center gap-3 py-2 border-y border-slate-100">
        {/* Pickup */}
        <div className="flex items-start gap-2.5">
          <div className="w-5 h-5 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
            <MapPin size={13} />
          </div>
          <div className="leading-tight">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Pickup Location
            </p>
            <p className="text-xs font-bold text-slate-900 mt-0.5">{trip.pickup.title}</p>
            <p className="text-[11px] text-slate-500">{trip.pickup.subtitle}</p>
          </div>
        </div>

        {/* Direction Arrow */}
        <div className="hidden md:flex items-center justify-center text-slate-400">
          <ArrowRight size={16} />
        </div>

        {/* Destination */}
        <div className="flex items-start gap-2.5">
          <div className="w-5 h-5 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
            <MapPin size={13} />
          </div>
          <div className="leading-tight">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Destination
            </p>
            <p className="text-xs font-bold text-slate-900 mt-0.5">{trip.destination.title}</p>
            <p className="text-[11px] text-slate-500">{trip.destination.subtitle}</p>
          </div>
        </div>
      </div>

      {/* Live Telemetry Banner */}
      <div className="bg-slate-50/90 rounded-xl px-3.5 py-2.5 border border-slate-100 flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-slate-600 truncate">
          <Zap size={14} className="text-blue-600 shrink-0" />
          <span className="truncate text-[11px] sm:text-xs">{trip.telemetry.statusText}</span>
        </div>
        <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
          Telemetry OK
        </span>
      </div>

      {/* Driver Info & Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        {/* Driver Profile */}
        <div className="flex items-center gap-3">
          <img
            src={trip.driver.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'}
            alt={trip.driver.name}
            className="w-10 h-10 rounded-full object-cover border border-slate-200 shadow-xs"
          />
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-slate-900">{trip.driver.name}</span>
              <span className="inline-flex items-center gap-0.5 text-amber-500 text-[11px] font-bold">
                <Star size={11} fill="currentColor" /> {trip.driver.rating.toFixed(1)}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              {trip.driver.role} &bull; {trip.driver.completedTrips.toLocaleString()} Completed Trips
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCallDriver?.(trip);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200 shadow-xs transition"
          >
            <Phone size={13} className="text-slate-500" />
            <span>Call Driver</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onMessageDriver?.(trip);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200 shadow-xs transition"
          >
            <MessageSquare size={13} className="text-slate-500" />
            <span>Message</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect?.();
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border shadow-xs transition ${
              isSelected
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white hover:bg-slate-50 text-blue-600 border-slate-200'
            }`}
          >
            <Eye size={13} />
            <span>Live Track</span>
          </button>
        </div>
      </div>
    </div>
  );
};
