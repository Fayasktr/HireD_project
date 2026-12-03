/**
 * TripAuditDrawer — SRP: Clean slide-over drawer for completed trip summary,
 * route details, vehicle & driver details, visual trip timeline, and fare/expense breakdown.
 */
import React, { useEffect, useState } from 'react';
import {
  Printer,
  Download,
  MapPin,
  Clock,
  Receipt,
  Lock,
  X,
  Car,
  Check,
  Navigation,
} from 'lucide-react';
import type { HistoryTrip } from './tripHistoryTypes';
import { TRIP_CATEGORY_META, B2B_TRIP_CATEGORIES, type B2BTripCategory } from '../../constants/tripCategories';
import {
  formatINR,
  getApproxKilometers,
  calculateIncidentalExpenses,
} from './tripHistoryUtils';
import { TripCompletionReportModal } from './TripCompletionReportModal';

interface Props {
  trip: HistoryTrip | null;
  onClose?: () => void;
  onPrint?: () => void;
  onDownloadPdf?: () => void;
}

export const TripAuditDrawer: React.FC<Props> = ({
  trip,
  onClose,
  onPrint,
  onDownloadPdf,
}) => {
  const [isReportPreviewOpen, setIsReportPreviewOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isReportPreviewOpen) {
          setIsReportPreviewOpen(false);
        } else if (onClose) {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isReportPreviewOpen, onClose]);

  if (!trip) {
    return null;
  }

  const handlePrint = () => {
    if (onPrint) onPrint();
    else setIsReportPreviewOpen(true);
  };

  const handleOpenReport = () => {
    if (onDownloadPdf) {
      onDownloadPdf();
    } else {
      setIsReportPreviewOpen(true);
    }
  };

  const { incidentalExpenses, totalAmount: totalIncidentalExpenses } =
    calculateIncidentalExpenses(trip.expenses, trip.fareTotal, trip.fareBase);

  const isDriverAssigned = Boolean(
    trip.driver?.name &&
    !trip.driver.name.toLowerCase().includes('unassigned') &&
    !trip.driver.name.toLowerCase().includes('chauffeur')
  );

  const hasValidPlate = Boolean(
    trip.vehicle?.plate && !trip.vehicle.plate.toLowerCase().includes('unassigned')
  );

  const initials = trip.driver.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  const matchedCategory = (B2B_TRIP_CATEGORIES as readonly string[]).includes(
    String(trip.category).toUpperCase()
  )
    ? TRIP_CATEGORY_META[String(trip.category).toUpperCase() as B2BTripCategory]
    : null;

  const journeyPurposeText = matchedCategory
    ? `${matchedCategory.id === 'DELIVERY' ? 'Vehicle Delivery' : matchedCategory.id === 'RETURN' ? 'Vehicle Return' : matchedCategory.label} · ${matchedCategory.shortTag}`
    : trip.categoryDisplay;

  return (
    <div className="th-drawer-overlay" onClick={onClose}>
      <div
        className="th-drawer-container"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="th-drawer-heading"
      >
        {/* ── 1. Clean Drawer Header ──────────────────────────────────── */}
        <div className="px-5 py-3.5 border-b border-slate-200 bg-white shrink-0 space-y-2.5">
          {/* Row 1: Title + Order Code + Actions */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <h3 id="th-drawer-heading" className="text-[15px] font-bold text-slate-900 leading-none truncate">
                Trip Details
              </h3>
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200/80 font-mono text-[11px] font-semibold text-slate-700 shrink-0">
                {trip.refCode}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                className="th-icon-btn"
                onClick={handlePrint}
                title="Print Trip Details"
                aria-label="Print Trip Details"
              >
                <Printer size={15} />
              </button>
              {onClose && (
                <button
                  type="button"
                  className="th-icon-btn close"
                  onClick={onClose}
                  title="Close Drawer"
                  aria-label="Close Drawer"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>

          {/* Row 2: Compact Status & Date Strip */}
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200/70">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200/80 text-[11px] font-semibold text-emerald-700">
              <Check size={11} strokeWidth={2.75} className="text-emerald-600" />
              <span>Completed</span>
            </span>
            <span className="text-[11px] font-medium text-slate-600 font-mono">
              {trip.dateLabel}
            </span>
          </div>
        </div>

        {/* ── 2. Scrollable Content Body ──────────────────────────────── */}
        <div className="th-drawer-scrollable space-y-5">
          {/* Section A: Route & Distance */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <Navigation size={13} className="text-[#6F2794]" />
                <span>Route Details</span>
              </div>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FBF8FD] text-[#6F2794] border border-[#E9D5F5]">
                {journeyPurposeText}
              </span>
            </div>

            <div className="relative pl-5 space-y-4">
              {/* Vertical road line */}
              <span
                aria-hidden="true"
                className="absolute left-[7px] top-2 bottom-2 w-0.5 bg-gradient-to-b from-[#6F2794] via-slate-300 to-emerald-500 rounded-full"
              />

              {/* Pickup */}
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="absolute -left-5 top-1 w-3.5 h-3.5 rounded-full bg-white border-[3px] border-[#6F2794]"
                />
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Pickup
                </p>
                <p className="text-xs font-medium text-slate-800 leading-relaxed mt-0.5">
                  {trip.origin.address}
                </p>
              </div>

              {/* Destination */}
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="absolute -left-5 top-1 w-3.5 h-3.5 rounded-full bg-white border-[3px] border-emerald-600"
                />
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Destination
                </p>
                <p className="text-xs font-medium text-slate-800 leading-relaxed mt-0.5">
                  {trip.destination.address}
                </p>
              </div>
            </div>

            <div className="mt-3.5 pt-3 border-t border-slate-100 flex items-center gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/80 font-medium text-slate-700">
                <MapPin size={12} className="text-[#6F2794]" />
                {getApproxKilometers(trip.routeBadge)}
              </span>
            </div>
          </section>

          {/* Section B: Vehicle & Driver Details */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-3">
              <Car size={13} className="text-[#6F2794]" />
              <span>Vehicle &amp; Driver Details</span>
            </div>

            <div className="flex flex-col gap-3">
              {/* Company Vehicle Row */}
              <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-600 shrink-0">
                    <Car size={16} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">
                      {trip.vehicle.name}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {trip.vehicle.category}
                    </p>
                  </div>
                </div>
                {hasValidPlate && (
                  <span className="px-2.5 py-1 rounded-md bg-white border border-slate-200 font-mono text-[11px] font-bold text-slate-800 shrink-0">
                    {trip.vehicle.plate}
                  </span>
                )}
              </div>

              {/* Chauffeur Row */}
              <div className="flex items-center justify-between gap-3 px-1">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[#F3E8FA] text-[#6F2794] font-bold text-xs flex items-center justify-center shrink-0">
                    {initials || 'DR'}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">
                      {trip.driver.name}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {isDriverAssigned ? 'Assigned Chauffeur' : 'Driver Unassigned'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Section C: Trip Timeline */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-3.5">
              <Clock size={13} className="text-[#6F2794]" />
              <span>Trip Timeline</span>
            </div>

            {trip.milestones.length > 0 ? (
              <div className="relative pl-6 space-y-3">
                {/* Road track */}
                <span
                  aria-hidden="true"
                  className="absolute left-[9px] top-3 bottom-3 w-0.5 bg-slate-200"
                />

                {trip.milestones.map((m, idx) => {
                  const isLast = idx === trip.milestones.length - 1;
                  return (
                    <div
                      key={idx}
                      className={`relative rounded-xl border p-3 transition-colors ${
                        isLast
                          ? 'bg-emerald-50/60 border-emerald-200/80'
                          : 'bg-slate-50/70 border-slate-200/70'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute -left-6 top-3.5 w-4 h-4 rounded-full flex items-center justify-center border-2 ${
                          isLast
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-white border-[#6F2794]'
                        }`}
                      >
                        {isLast ? (
                          <Check size={9} strokeWidth={3} />
                        ) : (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#6F2794]" />
                        )}
                      </span>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          {m.event}
                        </span>
                        <span className="text-[11px] font-mono font-medium text-slate-500 shrink-0">
                          {m.time}
                        </span>
                      </div>
                      {m.detail && (
                        <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                          {m.detail}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500 italic">
                Journey completed.
              </p>
            )}
          </section>

          {/* Section D: Fare & Trip Expenses */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <Receipt size={13} className="text-[#6F2794]" />
                <span>Fare &amp; Trip Expenses</span>
              </div>
              {incidentalExpenses.length > 0 && (
                <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                  {incidentalExpenses.length} {incidentalExpenses.length === 1 ? 'item' : 'items'}
                </span>
              )}
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span>Base Fare</span>
                <span className="font-semibold text-slate-900 font-mono">
                  {formatINR(trip.fareBase)}
                </span>
              </div>

              {incidentalExpenses.length > 0 && (
                <div className="pt-2.5 border-t border-slate-100 space-y-2">
                  {incidentalExpenses.map((exp, idx) => (
                    <div key={idx} className="flex items-start justify-between gap-3">
                      <div className="flex flex-col">
                        <span className="font-medium text-slate-700">{exp.label}</span>
                        {exp.note && (
                          <span className="text-[11px] text-slate-500 mt-0.5">
                            {exp.note}
                          </span>
                        )}
                      </div>
                      <span className="font-semibold text-slate-800 font-mono shrink-0">
                        {formatINR(exp.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-slate-600">
                <span>Total Trip Expenses</span>
                <span className="font-semibold text-slate-900 font-mono">
                  {formatINR(totalIncidentalExpenses)}
                </span>
              </div>

              <div className="mt-2 p-3 rounded-xl bg-[#FBF8FD] border border-[#E9D5F5] flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">
                  Total Amount
                </span>
                <span className="text-sm font-extrabold text-[#6F2794] font-mono">
                  {formatINR(trip.fareTotal)}
                </span>
              </div>
            </div>
          </section>

          {/* Section E: Token & OTP Verification Audit */}
          {trip.otpCode && trip.otpCode !== '—' && (
            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-3">
                <Lock size={13} className="text-emerald-600" />
                <span>Verification</span>
              </div>
              <div className="th-token-audit-box">
                <div className="th-token-header">
                  <div className="flex items-center gap-1.5">
                    <Lock size={13} className="text-emerald-700" />
                    <span className="font-semibold text-xs text-emerald-800">Verified Token</span>
                  </div>
                  <span className="th-token-pill">OTP: [ {trip.otpCode} ]</span>
                </div>
                <p className="th-token-desc">{trip.otpAuditNote}</p>
              </div>
            </section>
          )}
        </div>

        {/* ── 3. Drawer Footer Actions ─────────────────────────────────── */}
        <div className="th-drawer-footer">
          <button
            type="button"
            className="th-btn-secondary-drawer"
            onClick={onClose}
          >
            Close Drawer
          </button>

          <button
            type="button"
            className="th-btn-download-pdf"
            onClick={handleOpenReport}
          >
            <Download size={14} />
            <span>Trip Completion Report</span>
          </button>
        </div>
      </div>

      <TripCompletionReportModal
        isOpen={isReportPreviewOpen}
        trip={trip}
        onClose={() => setIsReportPreviewOpen(false)}
      />
    </div>
  );
};
