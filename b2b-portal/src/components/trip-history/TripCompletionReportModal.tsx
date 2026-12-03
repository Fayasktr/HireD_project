/**
 * TripCompletionReportModal — Clean preview modal for the single-page Trip Completion Report,
 * supporting Print / Save as PDF without fixed-drawer page duplication.
 */
import React from 'react';
import { X, Printer, Check, MapPin, Car } from 'lucide-react';
import type { HistoryTrip } from './tripHistoryTypes';
import {
  formatINR,
  getApproxKilometers,
  calculateIncidentalExpenses,
} from './tripHistoryUtils';
import {
  resolveTripCategoryDisplay,
  resolveTripStartAndEnd,
  printTripCompletionReport,
} from './tripHistoryExport';

interface Props {
  isOpen: boolean;
  trip: HistoryTrip | null;
  onClose: () => void;
}

export const TripCompletionReportModal: React.FC<Props> = ({
  isOpen,
  trip,
  onClose,
}) => {
  if (!isOpen || !trip) return null;

  const { startedAt, completedAt } = resolveTripStartAndEnd(trip);
  const { incidentalExpenses, totalAmount: totalExpenses } =
    calculateIncidentalExpenses(trip.expenses, trip.fareTotal, trip.fareBase);

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Trip Completion Report ${trip.refCode}`}
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Bar */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Trip Completion Report Preview
            </h3>
            <p className="text-[11px] text-slate-500">
              {trip.refCode} • Single-page A4 printable summary
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-500 hover:text-slate-800 cursor-pointer"
            aria-label="Close report preview"
          >
            <X size={16} />
          </button>
        </div>

        {/* Report Document Sheet */}
        <div className="p-5 overflow-y-auto bg-slate-100/70">
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-5">
            {/* Sheet Header */}
            <div className="flex items-start justify-between gap-4 pb-4 border-b-2 border-[#6F2794]">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#6F2794]">
                  HireD Corporate Fleet
                </p>
                <h4 className="text-lg font-extrabold text-slate-900 mt-0.5">
                  Trip Completion Report
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  {trip.refCode} • {resolveTripCategoryDisplay(trip)}
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-700">
                  <Check size={11} strokeWidth={2.75} />
                  Completed
                </span>
                <p className="text-xs font-mono text-slate-600 mt-1.5">{trip.dateLabel}</p>
              </div>
            </div>

            {/* Schedule & Vehicle/Driver Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Schedule &amp; Completion
                </p>
                <p className="text-xs font-semibold text-slate-800">
                  Started: <span className="font-mono font-normal">{startedAt}</span>
                </p>
                <p className="text-xs font-semibold text-slate-800">
                  Completed: <span className="font-mono font-normal">{completedAt}</span>
                </p>
                <p className="text-xs text-slate-600 flex items-center gap-1 pt-0.5">
                  <MapPin size={12} className="text-[#6F2794]" />
                  <span>Distance: {getApproxKilometers(trip.routeBadge)}</span>
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Vehicle &amp; Driver
                </p>
                <p className="text-xs font-bold text-slate-900">{trip.driver.name}</p>
                <p className="text-xs text-slate-700 flex items-center gap-1.5">
                  <Car size={12} className="text-slate-500" />
                  <span>
                    {trip.vehicle.name} • <span className="font-mono font-semibold">{trip.vehicle.plate}</span>
                  </span>
                </p>
                <p className="text-[11px] text-slate-500">{trip.vehicle.category}</p>
              </div>
            </div>

            {/* Route Locations */}
            <div className="p-3.5 rounded-xl border border-slate-200 space-y-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Route Details
              </p>
              <div>
                <p className="text-[11px] font-bold text-[#6F2794]">Pickup Location</p>
                <p className="text-xs text-slate-800 mt-0.5">{trip.origin.address}</p>
              </div>
              <div className="pt-2 border-t border-slate-100">
                <p className="text-[11px] font-bold text-emerald-700">Destination</p>
                <p className="text-xs text-slate-800 mt-0.5">{trip.destination.address}</p>
              </div>
            </div>

            {/* Fare & Expenses Table */}
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <span>Fare &amp; Expense Breakdown</span>
                <span>Amount</span>
              </div>

              <div className="divide-y divide-slate-100 text-xs">
                <div className="px-3.5 py-2.5 flex items-center justify-between">
                  <span className="font-semibold text-slate-800">Base Fare</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatINR(trip.fareBase)}
                  </span>
                </div>

                {incidentalExpenses.map((exp, idx) => (
                  <div key={idx} className="px-3.5 py-2.5 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-slate-700">{exp.label}</p>
                      {exp.note && (
                        <p className="text-[11px] text-slate-500 mt-0.5">{exp.note}</p>
                      )}
                    </div>
                    <span className="font-mono font-semibold text-slate-800 shrink-0">
                      {formatINR(exp.amount)}
                    </span>
                  </div>
                ))}

                <div className="px-3.5 py-2.5 flex items-center justify-between bg-slate-50/70">
                  <span className="font-semibold text-slate-700">Total Trip Expenses</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatINR(totalExpenses)}
                  </span>
                </div>

                <div className="px-3.5 py-3 flex items-center justify-between bg-[#FBF8FD]">
                  <span className="text-sm font-bold text-slate-900">Total Amount</span>
                  <span className="text-sm font-extrabold font-mono text-[#6F2794]">
                    {formatINR(trip.fareTotal)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-white flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => printTripCompletionReport(trip)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6F2794] hover:bg-[#5B1F7A] text-white text-xs font-semibold cursor-pointer shadow-xs"
          >
            <Printer size={14} />
            <span>Print / Save as PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
};
