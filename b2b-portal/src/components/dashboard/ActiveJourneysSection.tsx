import React, { useState } from 'react';
import {
  Car,
  Navigation,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Copy,
  Check,
  Plane,
  ArrowRight,
  MapPin,
  Clock,
  User,
  Star,
} from 'lucide-react';
import { JourneyMap } from './JourneyMap';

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
      {/* Section Global Header */}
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
          className="text-xs font-bold text-[#3B50F0] hover:text-[#2F42DE] flex items-center gap-1 transition cursor-pointer"
        >
          <span>View Live Tracking</span>
          <ArrowRight size={14} />
        </button>
      </div>

      {/* Journeys List: Separate Standalone Cards (Gestalt Common Region) */}
      <div className="active-journeys-body">
        {/* ============================================================
            TRIP CARD 1: IN TRANSIT (#TRP-8492)
            ============================================================ */}
        <article className="active-trip-card" aria-label="Active Journey #TRP-8492">
          {/* Card Top Header Strip */}
          <div className="active-trip-header">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold px-2 py-0.5 bg-slate-100 text-slate-800 rounded-md border border-slate-200">
                #TRP-8492
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold border border-blue-100">
                <span className="w-2 h-2 rounded-full bg-blue-500 animate-ping" />
                <span>In Transit (ETA 18 mins)</span>
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <Car size={14} className="text-slate-400" />
              <span>Toyota Etios</span>
              <span className="font-mono font-bold px-2 py-0.5 bg-slate-50 border border-slate-300 rounded text-[11px] tracking-wide text-slate-900 shadow-2xs">
                KA 01 MJ 4920
              </span>
            </div>
          </div>

          {/* Primary Detail Grid: Passenger & Route on Left, Interactive Map on Right */}
          <div className="journey-primary-grid">
            <div className="journey-primary-details">
              {/* 1. PASSENGER ENTITY BLOCK (Explicit semantic role & clean contact alignment) */}
              <div className="entity-card-passenger">
                <div className="flex items-center justify-between">
                  <span className="role-tag-passenger">
                    <User size={11} />
                    <span>Passenger</span>
                  </span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-200/80 text-slate-700">
                    Solo Executive
                  </span>
                </div>

                <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0 border border-indigo-200">
                      SJ
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900 leading-snug">
                        Sarah Jenkins{' '}
                        <span className="font-normal text-slate-500 text-[11px]">
                          (VP Enterprise Sales)
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Cost Center: <strong className="text-slate-700">Sales / Executive Travel</strong>
                      </p>
                    </div>
                  </div>

                  {/* Passenger Contact Pill */}
                  <div className="shrink-0">
                    <a
                      href="tel:+919845011223"
                      className="contact-pill hover:bg-slate-50 hover:border-slate-400 transition"
                      title="Direct passenger contact number"
                    >
                      <Phone size={11} className="text-blue-600" />
                      <span>+91 98450 11223</span>
                    </a>
                  </div>
                </div>
              </div>

              {/* 2. ROUTE PROGRESS TIMELINE */}
              <div className="route-timeline-container px-1">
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

              {/* 3. ASSIGNED DRIVER ENTITY BLOCK (Explicit role, contact info & standardized action buttons) */}
              <div className="entity-card-driver">
                <div className="flex items-center justify-between">
                  <span className="role-tag-driver">
                    <ShieldCheck size={11} />
                    <span>Assigned Chauffeur</span>
                  </span>
                  <span className="text-[11px] text-slate-500 font-medium">
                    HireD Tier-1 Executive &bull; EN / HI / KN
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-3">
                    <div className="relative w-10 h-10 rounded-full bg-slate-200 overflow-hidden border border-slate-300 shrink-0">
                      <img
                        src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80"
                        alt="Chauffeur Rajesh Kumar"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-900">Rajesh Kumar</span>
                        <span className="inline-flex items-center gap-0.5 text-amber-500 font-semibold text-[11px]">
                          <Star size={11} className="fill-amber-400 text-amber-400" />
                          <span>4.9</span>
                        </span>
                        <span className="text-[10.5px] text-slate-400 font-normal">(1,420 trips)</span>
                      </div>
                      <div className="mt-1">
                        <a
                          href="tel:+919845044321"
                          className="contact-pill hover:bg-slate-50 hover:border-slate-400 transition"
                          title="Direct driver phone number"
                        >
                          <Phone size={10} className="text-emerald-600" />
                          <span>+91 98450 44321</span>
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* Standardized Action Buttons with proper spacing and touch target */}
                  <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => onCallDriver('Rajesh Kumar', '+91 98450 44321')}
                      className="btn-action-call"
                    >
                      <Phone size={13} className="text-indigo-600" />
                      <span>Call Driver</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenLiveTracking('TRP-8492')}
                      className="btn-action-track"
                    >
                      <Navigation size={13} />
                      <span>Live Track</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive Route Map Preview Widget */}
            <div className="mini-map-container cursor-pointer group" title="Click to view full live tracking">
              <JourneyMap compact onOpenTracking={() => onOpenLiveTracking('TRP-8492')} />
              <div className="map-eta-badge">
                <strong>7.4 km</strong>
                <span>ETA 18 mins</span>
              </div>
              <div className="absolute inset-0 bg-indigo-900/10 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                <span className="text-[10px] font-bold bg-white text-indigo-600 px-2 py-1 rounded shadow">Expand Map</span>
              </div>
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
                className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 rounded-lg transition shadow-2xs cursor-pointer"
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
        </article>

        {/* ============================================================
            TRIP CARD 2: DRIVER ASSIGNED (#TRP-8490)
            Distinct standalone card box with independent visual boundary
            ============================================================ */}
        <article className="active-trip-card active-trip-card--assigned" aria-label="Active Journey #TRP-8490">
          {/* Card Top Header Strip */}
          <div className="active-trip-header">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold px-2 py-0.5 bg-slate-100 text-slate-800 rounded-md border border-slate-200">
                #TRP-8490
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold border border-indigo-100">
                <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
                <span>Driver Assigned (Pickup in 6 mins)</span>
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <Car size={14} className="text-slate-400" />
              <span>Innova Crysta (Premium MPV)</span>
              <span className="font-mono font-bold px-2 py-0.5 bg-white border border-slate-300 rounded text-[11px] text-slate-900 shadow-2xs">
                KA 04 EA 1102
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            {/* 1. PASSENGER DELEGATION ENTITY BLOCK */}
            <div className="entity-card-passenger">
              <div className="flex items-center justify-between">
                <span className="role-tag-passenger">
                  <User size={11} />
                  <span>Passenger Delegation</span>
                </span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-blue-100 text-blue-800">
                  Executive Delegation (4 Pax)
                </span>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center shrink-0 border border-blue-200">
                    CD
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900 leading-snug">
                      Client Delegation (4 Pax){' '}
                      <span className="font-normal text-slate-500 text-[11px]">
                        &mdash; Host: Alex Morgan (Dir. Product)
                      </span>
                    </p>
                    <div className="inline-flex items-center gap-1.5 text-[11px] text-blue-700 font-semibold mt-0.5">
                      <Plane size={11} />
                      <span>Flight BA-118 Synced (Arrived On Schedule)</span>
                    </div>
                  </div>
                </div>

                {/* Host Contact Pill */}
                <div className="shrink-0">
                  <a
                    href="tel:+919845088234"
                    className="contact-pill hover:bg-slate-50 hover:border-slate-400 transition"
                    title="Direct host contact number"
                  >
                    <Phone size={11} className="text-blue-600" />
                    <span>+91 98450 88234</span>
                  </a>
                </div>
              </div>
            </div>

            {/* 2. ROUTE & PICKUP STAGING COORDINATES */}
            <div className="p-3 bg-slate-50/80 rounded-xl border border-slate-200/60 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-slate-800">
                <MapPin size={14} className="text-indigo-600 shrink-0" />
                <span>
                  <strong>Pickup Staging:</strong> Terminal 1, Arrival Pillar 12
                </span>
              </div>
              <div className="flex items-center gap-2 text-slate-600 text-[11px]">
                <Clock size={13} className="text-slate-400 shrink-0" />
                <span>Target: Corporate Guest House, Indiranagar &bull; ETA 35 mins</span>
              </div>
            </div>

            {/* 3. ASSIGNED DRIVER ENTITY BLOCK (Matching styling & buttons) */}
            <div className="entity-card-driver">
              <div className="flex items-center justify-between">
                <span className="role-tag-driver">
                  <ShieldCheck size={11} />
                  <span>Assigned Chauffeur</span>
                </span>
                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  On Standby at Pickup Curb
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-3">
                  <div className="relative w-10 h-10 rounded-full bg-slate-200 overflow-hidden border border-slate-300 shrink-0">
                    <img
                      src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=80"
                      alt="Chauffeur Amit Sharma"
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-slate-900">Amit Sharma</span>
                      <span className="inline-flex items-center gap-0.5 text-amber-500 font-semibold text-[11px]">
                        <Star size={11} className="fill-amber-400 text-amber-400" />
                        <span>4.85</span>
                      </span>
                    </div>
                    <div className="mt-1">
                      <a
                        href="tel:+919845077112"
                        className="contact-pill hover:bg-slate-50 hover:border-slate-400 transition"
                        title="Direct driver phone number"
                      >
                        <Phone size={10} className="text-emerald-600" />
                        <span>+91 98450 77112</span>
                      </a>
                    </div>
                  </div>
                </div>

                {/* Standardized Action Buttons matching Trip 1 */}
                <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => onCallDriver('Amit Sharma', '+91 98450 77112')}
                    className="btn-action-call"
                  >
                    <Phone size={13} className="text-indigo-600" />
                    <span>Call Driver</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenLiveTracking('TRP-8490')}
                    className="btn-action-track"
                  >
                    <Navigation size={13} />
                    <span>Live Track</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
};

export default ActiveJourneysSection;
