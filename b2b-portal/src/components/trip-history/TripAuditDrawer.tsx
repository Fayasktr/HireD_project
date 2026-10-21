/**
 * TripAuditDrawer — SRP: Renders the Official Trip Sheet & Audit Dossier inspection sidebar.
 */
import React from 'react';
import {
  Printer,
  Download,
  ShieldCheck,
  FileCheck,
  ExternalLink,
  Lock,
  X,
} from 'lucide-react';
import type { HistoryTrip } from './tripHistoryTypes';
import { formatINR } from './tripHistoryData';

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
  if (!trip) {
    return (
      <div className="th-drawer-empty">
        <FileCheck size={36} className="text-slate-300" />
        <p className="text-sm font-medium text-slate-500">
          Select a trip from the ledger to inspect audit dossier
        </p>
      </div>
    );
  }

  const handlePrint = () => {
    if (onPrint) onPrint();
    else window.print();
  };

  const handleDownload = () => {
    if (onDownloadPdf) {
      onDownloadPdf();
    } else {
      // Create printable sheet or simulate download
      const element = document.createElement('a');
      const file = new Blob(
        [
          `HireD Official Trip Sheet & Audit Dossier\n` +
          `Ref: ${trip.refCode}\n` +
          `Category: ${trip.categoryDisplay}\n` +
          `Date: ${trip.dateLabel}\n` +
          `Passenger: ${trip.passenger.name}\n` +
          `Driver: ${trip.driver.name} (${trip.vehicle.name} - ${trip.vehicle.plate})\n` +
          `OTP Token: [${trip.otpCode}]\n` +
          `Total Reconciled Fare: ${trip.fareLabel}\n`
        ],
        { type: 'text/plain' }
      );
      element.href = URL.createObjectURL(file);
      element.download = `${trip.refCode}_audit_dossier.txt`;
      document.body.appendChild(element);
      element.click();
      document.body.removeChild(element);
    }
  };

  return (
    <div className="th-drawer-panel">
      {/* Dossier Header */}
      <div className="th-drawer-header">
        <div className="th-drawer-title-row">
          <div className="th-drawer-heading-wrap">
            <h3 className="th-drawer-title">Official Trip Sheet &amp; Audit Dossier</h3>
            <span className="th-ref-badge">{trip.refCode}</span>
          </div>

          <div className="th-drawer-header-actions">
            <button
              type="button"
              className="th-icon-btn"
              onClick={handlePrint}
              title="Print Trip Sheet"
              aria-label="Print Trip Sheet"
            >
              <Printer size={15} />
            </button>
            {onClose && (
              <button
                type="button"
                className="th-icon-btn"
                onClick={onClose}
                title="Close Dossier"
                aria-label="Close Dossier"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        <p className="th-drawer-subtitle">
          Reconciliation Record &amp; Token Auth Proof
        </p>
      </div>

      {/* Dual Admin Verified Banner */}
      <div className="th-audit-verified-badge">
        <ShieldCheck size={14} className="text-emerald-600 shrink-0" />
        <span>Dual-Admin Verified &amp; Reconciled with GPS Telemetry</span>
      </div>

      <div className="th-drawer-scrollable">
        {/* Driver Verification Proof */}
        <div className="th-drawer-section">
          <div className="th-section-title">DRIVER VERIFICATION PROOF</div>
          <div className="th-driver-card">
            <div className="th-driver-avatar">
              <span>{trip.driver.name.slice(0, 2).toUpperCase()}</span>
            </div>
            <div className="th-driver-info">
              <h4 className="th-driver-name">{trip.driver.name}</h4>
              <p className="th-driver-sub">
                {trip.vehicle.name} [{trip.vehicle.plate}] •{' '}
                <span className="th-badge-verified-text">{trip.driver.dlBadge}</span>
              </p>
            </div>
          </div>
        </div>

        {/* Trip Milestones Chronology */}
        <div className="th-drawer-section">
          <div className="th-section-title">TRIP MILESTONES CHRONOLOGY</div>
          <div className="th-timeline">
            {trip.milestones.map((m, idx) => (
              <div key={idx} className="th-timeline-item">
                <div className="th-timeline-connector">
                  <span className="th-timeline-dot" />
                  {idx < trip.milestones.length - 1 && <span className="th-timeline-line" />}
                </div>
                <div className="th-timeline-content">
                  <div className="th-timeline-time-event">
                    <span className="th-timeline-time">{m.time}</span>
                    <span className="th-timeline-dash">—</span>
                    <span className="th-timeline-event">{m.event}</span>
                  </div>
                  <p className="th-timeline-detail">{m.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Token Authentication Audit */}
        <div className="th-drawer-section">
          <div className="th-section-title">TOKEN AUTHENTICATION AUDIT</div>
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
        </div>

        {/* Itemized Expenses */}
        <div className="th-drawer-section">
          <div className="th-section-title-row">
            <span className="th-section-title">ITEMIZED EXPENSES</span>
            <span className="th-gst-tag">GST @ 5% Integrated</span>
          </div>

          <div className="th-expenses-table">
            {trip.expenses.map((exp, idx) => (
              <div key={idx} className="th-expense-row">
                <div className="th-expense-label-wrap">
                  <span className="th-expense-label">{exp.label}</span>
                  {exp.hasScan && (
                    <button
                      type="button"
                      className="th-expense-scan-link"
                      onClick={() => alert('FASTag Toll Receipt Verified & Digitally Reconciled.')}
                    >
                      <span>View Scan</span>
                      <ExternalLink size={10} />
                    </button>
                  )}
                </div>
                <span className="th-expense-val">{formatINR(exp.amount)}</span>
              </div>
            ))}

            <div className="th-expense-total-row">
              <span className="th-total-label">Total Reconciled Amount</span>
              <span className="th-total-amount">{trip.fareLabel}</span>
            </div>
          </div>
        </div>

        {/* Corporate Allocation & Compliance */}
        <div className="th-drawer-section">
          <div className="th-section-title">CORPORATE ALLOCATION &amp; COMPLIANCE</div>
          <div className="th-compliance-details">
            <div className="th-comp-row">
              <span className="text-slate-500">Cost Center:</span>
              <span className="font-medium text-slate-800">{trip.costCenter}</span>
            </div>
            <div className="th-comp-row">
              <span className="text-slate-500">Allocation Code:</span>
              <span className="font-mono text-indigo-700 font-semibold">{trip.allocationCode}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer CTAs */}
      <div className="th-drawer-footer">
        <button
          type="button"
          className="th-btn-print"
          onClick={handlePrint}
        >
          <Printer size={14} />
          <span>Print Trip Sheet</span>
        </button>

        <button
          type="button"
          className="th-btn-download-pdf"
          onClick={handleDownload}
        >
          <Download size={14} />
          <span>Download Official PDF</span>
        </button>
      </div>
    </div>
  );
};
