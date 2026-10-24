import React, { useState } from 'react';
import {
  Car,
  Navigation,
  Phone,
  ShieldCheck,
  Copy,
  Check,
  MapPin,
  Clock,
  Star,
  CheckCircle2,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';

export interface ActiveJourneysSectionProps {
  onOpenLiveTracking: (tripId: string) => void;
  onCallDriver: (driverName: string, phone: string) => void;
}

export type MilestoneStatus = 'completed' | 'active' | 'upcoming';

export interface TimelineMilestone {
  id: string;
  label: string;
  subLabel?: string;
  time?: string;
  status: MilestoneStatus;
}

export interface ActiveJourneyItem {
  id: string;
  tripRef: string;
  statusBadge: {
    label: string;
    variant: 'in_transit' | 'assigned';
  };
  vehicle: {
    model: string;
    category?: string;
    plateNumber: string;
  };
  route: {
    pickup: string;
    pickupTime: string;
    drop: string;
    dropEstimatedTime: string;
    totalDistanceKm: number;
    remainingDistanceKm?: number;
    etaDisplay: string;
    trafficNote?: string;
    statusNote?: string;
  };
  timeline: TimelineMilestone[];
  driver: {
    name: string;
    rating: number;
    tripsCount?: number;
    phone: string;
    avatarUrl: string;
    tier: string;
  };
  otp: {
    title: string;
    code: string;
    instructions: string;
  };
}

const ACTIVE_JOURNEYS: ActiveJourneyItem[] = [
  {
    id: 'TRP-8492',
    tripRef: '#TRP-8492',
    statusBadge: {
      label: 'In Transit (ETA 18 mins)',
      variant: 'in_transit',
    },
    vehicle: {
      model: 'Toyota Etios',
      category: 'Executive Sedan',
      plateNumber: 'KA 01 MJ 4920',
    },
    route: {
      pickup: 'Terminal 3, Airport',
      pickupTime: '14:15 (Departed)',
      drop: 'HQ Tech Park, Outer Ring Rd',
      dropEstimatedTime: 'Est. 15:10',
      totalDistanceKm: 24.8,
      remainingDistanceKm: 7.4,
      etaDisplay: '18 mins',
      trafficNote: 'Moderate (Surge-free)',
      statusNote: 'Departed on-time',
    },
    timeline: [
      {
        id: 'm1',
        label: 'Driver Assigned',
        subLabel: 'Confirmed',
        time: '13:50',
        status: 'completed',
      },
      {
        id: 'm2',
        label: 'Driver Arrived',
        subLabel: 'At Airport Terminal 3',
        time: '14:08',
        status: 'completed',
      },
      {
        id: 'm3',
        label: 'Started the Trip',
        subLabel: 'OTP Verified',
        time: '14:15',
        status: 'completed',
      },
      {
        id: 'm4',
        label: 'In Transit / Ending',
        subLabel: 'Approaching Destination',
        time: 'ETA 18 mins',
        status: 'active',
      },
      {
        id: 'm5',
        label: 'Trip Completed',
        subLabel: 'Awaiting Drop-off OTP',
        time: 'Est. 15:10',
        status: 'upcoming',
      },
    ],
    driver: {
      name: 'Rajesh Kumar',
      rating: 4.9,
      tripsCount: 1420,
      phone: '+91 98450 44321',
      avatarUrl:
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80',
      tier: 'HireD Tier-1 Executive Chauffeur • EN / HI / KN',
    },
    otp: {
      title: 'Drop-off Completion OTP',
      code: '8492',
      instructions:
        'Share this 4-digit code with the chauffeur upon arrival at HQ Tech Park to officially verify & close the journey.',
    },
  },
  {
    id: 'TRP-8490',
    tripRef: '#TRP-8490',
    statusBadge: {
      label: 'Driver Assigned (Pickup in 6 mins)',
      variant: 'assigned',
    },
    vehicle: {
      model: 'Innova Crysta',
      category: 'Premium MPV',
      plateNumber: 'KA 04 EA 1102',
    },
    route: {
      pickup: 'Terminal 1, Arrival Pillar 12',
      pickupTime: '15:00 (Scheduled)',
      drop: 'Corporate Guest House, Indiranagar',
      dropEstimatedTime: 'Est. 15:45',
      totalDistanceKm: 34.2,
      remainingDistanceKm: 34.2,
      etaDisplay: 'Pickup in 6 mins',
      trafficNote: 'Optimal route via Airport Expressway',
      statusNote: 'Chauffeur en route to pickup',
    },
    timeline: [
      {
        id: 'm1',
        label: 'Driver Assigned',
        subLabel: 'Confirmed & Dispatched',
        time: '14:35',
        status: 'completed',
      },
      {
        id: 'm2',
        label: 'Driver Arrived',
        subLabel: 'Approaching Terminal 1 Curb',
        time: 'ETA 6 mins',
        status: 'active',
      },
      {
        id: 'm3',
        label: 'Started the Trip',
        subLabel: 'Awaiting Pickup OTP',
        time: 'Est. 15:00',
        status: 'upcoming',
      },
      {
        id: 'm4',
        label: 'In Transit / Ending',
        subLabel: 'En Route to Indiranagar',
        time: 'Est. 45 mins',
        status: 'upcoming',
      },
      {
        id: 'm5',
        label: 'Trip Completed',
        subLabel: 'Drop-off & Close',
        time: 'Est. 15:45',
        status: 'upcoming',
      },
    ],
    driver: {
      name: 'Amit Sharma',
      rating: 4.85,
      tripsCount: 980,
      phone: '+91 98450 77112',
      avatarUrl:
        'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=80',
      tier: 'HireD Tier-1 Executive Chauffeur • On Standby at Pickup Curb',
    },
    otp: {
      title: 'Pickup Verification OTP',
      code: '3819',
      instructions:
        'Share this 4-digit code with the chauffeur upon boarding at Terminal 1 to verify passenger identity & initiate the trip.',
    },
  },
];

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
      {/* Section Global Header */}
      <div className="surface-card-header">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 text-[#3B50F0] flex items-center justify-center">
            <Car size={18} />
          </div>
          <h2 className="surface-card-title">
            Live Active Journeys
            <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-bold border border-blue-100">
              {ACTIVE_JOURNEYS.length} Active
            </span>
          </h2>
        </div>

        <button
          type="button"
          onClick={() => onOpenLiveTracking(ACTIVE_JOURNEYS[0]?.id || 'TRP-8492')}
          className="text-xs font-bold text-[#3B50F0] hover:text-[#2F42DE] flex items-center gap-1 transition cursor-pointer"
        >
          <span>View Live Tracking</span>
          <ArrowRight size={14} />
        </button>
      </div>

      {/* Journeys List: Standalone Cards with Timeline, Distance, Driver & OTP */}
      <div className="active-journeys-body flex flex-col gap-4">
        {ACTIVE_JOURNEYS.map((journey) => {
          const isAssigned = journey.statusBadge.variant === 'assigned';
          const activeStep = journey.timeline.find((m) => m.status === 'active');

          return (
            <article
              key={journey.id}
              className={`active-trip-card ${isAssigned ? 'active-trip-card--assigned' : ''}`}
              aria-label={`Active Journey ${journey.tripRef}`}
            >
              {/* 1. Card Top Header Strip: Trip ID, Live Status Badge, Vehicle Details */}
              <div className="active-trip-header">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 bg-slate-100 text-slate-800 rounded-md border border-slate-200">
                    {journey.tripRef}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                      isAssigned
                        ? 'bg-indigo-50 text-indigo-700 border-indigo-100'
                        : 'bg-blue-50 text-blue-700 border-blue-100'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isAssigned
                          ? 'bg-indigo-500 animate-pulse'
                          : 'bg-blue-500 animate-ping'
                      }`}
                    />
                    <span>{journey.statusBadge.label}</span>
                  </span>
                </div>

                {/* Vehicle Details */}
                <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <Car size={15} className="text-indigo-600" />
                  <span className="font-semibold text-slate-800">
                    {journey.vehicle.model}
                  </span>
                  {journey.vehicle.category && (
                    <span className="text-[11px] text-slate-500 hidden sm:inline">
                      ({journey.vehicle.category})
                    </span>
                  )}
                  <span className="font-mono font-bold px-2 py-0.5 bg-white border border-slate-300 rounded text-[11px] tracking-wide text-slate-900 shadow-2xs">
                    {journey.vehicle.plateNumber}
                  </span>
                </div>
              </div>

              {/* 2. Route & Distance Summary: Pickup, Distance Between Pickup & Drop, Drop, ETA */}
              <div className="journey-route-summary">
                <div className="route-locations-grid">
                  {/* Pickup Location */}
                  <div className="route-location-point">
                    <div className="route-location-icon route-location-icon--pickup">
                      <MapPin size={16} />
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 block">
                        Pickup Location
                      </span>
                      <p className="text-xs font-bold text-slate-900 leading-snug">
                        {journey.route.pickup}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {journey.route.pickupTime}
                      </p>
                    </div>
                  </div>

                  {/* Distance & ETA Bridge */}
                  <div className="route-metrics-bridge">
                    <div className="distance-badge-pill">
                      <span className="text-indigo-600 font-extrabold">
                        {journey.route.totalDistanceKm} km
                      </span>
                      <span className="text-slate-400 font-normal">total distance</span>
                    </div>

                    <div className="distance-bridge-line">
                      <div className="distance-bridge-car">
                        <Car size={11} />
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                      <Clock size={12} className="text-[#3B50F0]" />
                      <span>ETA: {journey.route.etaDisplay}</span>
                    </div>
                  </div>

                  {/* Drop Location */}
                  <div className="route-location-point sm:justify-self-end text-left sm:text-right">
                    <div className="order-2 sm:order-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 block">
                        Drop Location
                      </span>
                      <p className="text-xs font-bold text-slate-900 leading-snug">
                        {journey.route.drop}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {journey.route.dropEstimatedTime}
                      </p>
                    </div>
                    <div className="route-location-icon route-location-icon--drop order-1 sm:order-2">
                      <MapPin size={16} />
                    </div>
                  </div>
                </div>

                {/* Route Telemetry & Distance Breakdown */}
                <div className="route-meta-chips">
                  <div className="flex items-center gap-2">
                    {journey.route.statusNote && (
                      <span className="text-emerald-700 font-semibold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                        {journey.route.statusNote}
                      </span>
                    )}
                    {journey.route.remainingDistanceKm !== undefined && (
                      <span className="text-slate-600">
                        &bull; Remaining Distance:{' '}
                        <strong className="text-slate-900">
                          {journey.route.remainingDistanceKm} km
                        </strong>
                      </span>
                    )}
                  </div>

                  {journey.route.trafficNote && (
                    <span className="text-slate-500 flex items-center gap-1">
                      <TrendingUp size={12} className="text-slate-400" />
                      <span>Traffic: </span>
                      <strong className="text-slate-700">
                        {journey.route.trafficNote}
                      </strong>
                    </span>
                  )}
                </div>
              </div>

              {/* 3. Status Timeline Chart: Driver Arrived -> Started Trip -> In Transit/Ending -> Completed */}
              <div className="journey-status-timeline">
                <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                  <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <Clock size={13} className="text-[#3B50F0]" />
                    <span>Journey Status Timeline</span>
                  </span>
                  {activeStep && (
                    <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-100">
                      Active: {activeStep.label} &bull; {activeStep.time}
                    </span>
                  )}
                </div>

                {/* Timeline Step Stepper Track */}
                <div className="journey-timeline-track">
                  {journey.timeline.map((step, idx) => {
                    const isCompleted = step.status === 'completed';
                    const isActive = step.status === 'active';
                    const hasNextCompleted =
                      idx < journey.timeline.length - 1 &&
                      (journey.timeline[idx + 1]?.status === 'completed' ||
                        journey.timeline[idx + 1]?.status === 'active');

                    return (
                      <div key={step.id} className="timeline-milestone">
                        {/* Node Container with Connector */}
                        <div className="milestone-node-container">
                          <div
                            className={`milestone-node ${
                              isCompleted
                                ? 'milestone-node--completed'
                                : isActive
                                ? 'milestone-node--active'
                                : 'milestone-node--upcoming'
                            }`}
                          >
                            {isCompleted ? (
                              <CheckCircle2 size={15} className="stroke-[2.5]" />
                            ) : isActive ? (
                              <Car size={13} className="text-white" />
                            ) : (
                              <span className="w-2 h-2 rounded-full bg-slate-300" />
                            )}
                          </div>

                          {idx < journey.timeline.length - 1 && (
                            <div
                              className={`milestone-connector ${
                                hasNextCompleted ? 'milestone-connector--completed' : ''
                              }`}
                            />
                          )}
                        </div>

                        {/* Step Details */}
                        <div className="milestone-content">
                          <p
                            className={`text-xs font-bold leading-tight ${
                              isActive
                                ? 'text-indigo-700'
                                : isCompleted
                                ? 'text-slate-900'
                                : 'text-slate-400'
                            }`}
                          >
                            {step.label}
                          </p>
                          {step.time && (
                            <p
                              className={`text-[11px] font-semibold mt-0.5 ${
                                isActive ? 'text-indigo-600' : 'text-slate-500'
                              }`}
                            >
                              {step.time}
                            </p>
                          )}
                          {step.subLabel && (
                            <p className="text-[10px] text-slate-400 mt-0.5 leading-tight">
                              {step.subLabel}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 4. Bottom Grid: Assigned Driver Details (Left) & OTP Verification Card (Right) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                {/* Assigned Driver Block */}
                <div className="entity-card-driver">
                  <div className="flex items-center justify-between">
                    <span className="role-tag-driver">
                      <ShieldCheck size={11} />
                      <span>Assigned Chauffeur</span>
                    </span>
                    <span className="text-[11px] text-slate-500 font-medium truncate max-w-[200px]">
                      {journey.driver.tier}
                    </span>
                  </div>

                  <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-3">
                      <div className="relative w-10 h-10 rounded-full bg-slate-200 overflow-hidden border border-slate-300 shrink-0">
                        <img
                          src={journey.driver.avatarUrl}
                          alt={`Chauffeur ${journey.driver.name}`}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = 'none';
                          }}
                        />
                        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full" />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-slate-900">
                            {journey.driver.name}
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-amber-500 font-semibold text-[11px]">
                            <Star size={11} className="fill-amber-400 text-amber-400" />
                            <span>{journey.driver.rating}</span>
                          </span>
                          {journey.driver.tripsCount && (
                            <span className="text-[10.5px] text-slate-400 font-normal">
                              ({journey.driver.tripsCount.toLocaleString()} trips)
                            </span>
                          )}
                        </div>
                        <div className="mt-1">
                          <a
                            href={`tel:${journey.driver.phone.replace(/\s+/g, '')}`}
                            className="contact-pill hover:bg-slate-50 hover:border-slate-400 transition"
                            title="Direct driver phone number"
                          >
                            <Phone size={10} className="text-emerald-600" />
                            <span>{journey.driver.phone}</span>
                          </a>
                        </div>
                      </div>
                    </div>

                    {/* Standardized Action Buttons */}
                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() =>
                          onCallDriver(journey.driver.name, journey.driver.phone)
                        }
                        className="btn-action-call"
                      >
                        <Phone size={13} className="text-indigo-600" />
                        <span>Call Driver</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenLiveTracking(journey.id)}
                        className="btn-action-track"
                      >
                        <Navigation size={13} />
                        <span>Live Track</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* OTP Security Verification Box */}
                <div className="p-3 bg-blue-50/70 border border-blue-100 rounded-xl flex flex-col justify-between gap-2.5">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck size={16} className="text-blue-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">
                        {journey.otp.title}
                      </p>
                      <p className="text-[11px] text-slate-600 leading-snug mt-0.5">
                        {journey.otp.instructions}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1 border-t border-blue-100/70">
                    <span className="text-[11px] font-semibold text-slate-500">
                      Security Verification PIN:
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xl font-black tracking-widest px-3 py-1 bg-white border border-blue-200 rounded-lg text-slate-900 shadow-2xs">
                        {journey.otp.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyOtp(journey.otp.code)}
                        className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 rounded-lg transition shadow-2xs cursor-pointer"
                      >
                        {copiedOtp === journey.otp.code ? (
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
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};

export default ActiveJourneysSection;
