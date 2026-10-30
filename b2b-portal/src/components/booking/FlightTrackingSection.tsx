import React from 'react';
import { Plane, ShieldCheck, FileText } from 'lucide-react';

export interface FlightTrackingSectionProps {
  flightNumber: string;
  onFlightNumberChange: (val: string) => void;
  dispatchInstructions: string;
  onDispatchInstructionsChange: (val: string) => void;
  vipProtocolActive: boolean;
  onToggleVipProtocol: (val: boolean) => void;
}

export const FlightTrackingSection: React.FC<FlightTrackingSectionProps> = ({
  flightNumber,
  onFlightNumberChange,
  dispatchInstructions,
  onDispatchInstructionsChange,
  vipProtocolActive,
  onToggleVipProtocol,
}) => {
  return (
    <section className="booking-section-card" aria-labelledby="section-flight-tracking-title">
      <div className="booking-section-header">
        <h2 id="section-flight-tracking-title" className="booking-section-title">
          4. Flight Tracking &amp; Access Compliance
        </h2>
      </div>

      <div className="flight-grid-row">
        {/* Field 1: Flight / Train Number */}
        <div className="form-field-group">
          <label htmlFor="flight-number-input" className="form-field-label">
            Commercial Flight / Train Number (Optional)
          </label>
          <div className="form-input-container">
            <Plane size={15} className="text-slate-400 shrink-0" />
            <input
              id="flight-number-input"
              type="text"
              value={flightNumber}
              onChange={(e) => onFlightNumberChange(e.target.value)}
              placeholder="BA-118 (Heathrow to BLR)"
            />
          </div>
          <span className="text-[11px] text-slate-500 mt-0.5">
            Silent tracking: auto-adjusts terminal pickup without extra waiting penalties.
          </span>
        </div>

        {/* Field 2: Gate Security Instructions */}
        <div className="form-field-group">
          <label htmlFor="dispatch-instructions-input" className="form-field-label">
            Gate Security &amp; Dispatch Instructions
          </label>
          <div className="form-input-container">
            <FileText size={15} className="text-slate-400 shrink-0" />
            <input
              id="dispatch-instructions-input"
              type="text"
              value={dispatchInstructions}
              onChange={(e) => onDispatchInstructionsChange(e.target.value)}
              placeholder="Report to Executive Gate 2. Visitor gate pass pre-authorized with security concierge."
            />
          </div>
        </div>
      </div>

      {/* VIP Executive Trip Protocol Banner */}
      <div className="vip-protocol-banner">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
            <ShieldCheck size={20} />
          </div>
          <div>
            <div className="text-xs sm:text-sm font-bold text-slate-900">
              VIP Executive Trip Protocol
            </div>
            <div className="text-[11px] sm:text-xs text-slate-500">
              HireD Central Ops assigns senior chauffeur (4.95+ rating, suit+tie, English-fluent)
            </div>
          </div>
        </div>

        {/* Toggle Switch */}
        <button
          type="button"
          role="switch"
          aria-checked={vipProtocolActive}
          onClick={() => onToggleVipProtocol(!vipProtocolActive)}
          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-2 ${
            vipProtocolActive ? 'bg-indigo-600' : 'bg-slate-300'
          }`}
        >
          <span className="sr-only">Toggle VIP Executive Trip Protocol</span>
          <span
            aria-hidden="true"
            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
              vipProtocolActive ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>
    </section>
  );
};
