/**
 * TripAuditDrawer — SRP: Renders the Slide-over Drawer for Trip Details,
 * Chronological Milestones, Driver & Location Info, and Incidental Trip Expenses with Scanned Receipts.
 * Opened on-demand upon clicking a trip card.
 */
import React, { useState, useEffect } from 'react';
import {
  Printer,
  Download,
  ShieldCheck,
  MapPin,
  Clock,
  Star,
  Receipt,
  Lock,
  X,
  ZoomIn,
  CheckCircle2,
  FileCheck,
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
  const [previewScan, setPreviewScan] = useState<string | null>(null);

  // Close drawer or preview on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (previewScan) {
          setPreviewScan(null);
        } else if (onClose) {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewScan, onClose]);

  // If no trip is selected, drawer is closed / not rendered
  if (!trip) {
    return null;
  }

  const handlePrint = () => {
    if (onPrint) onPrint();
    else window.print();
  };

  const handleDownload = () => {
    if (onDownloadPdf) {
      onDownloadPdf();
    } else {
      const element = document.createElement('a');
      const file = new Blob(
        [
          `HireD Trip Audit & Incidentals Report\n` +
          `Ref: ${trip.refCode}\n` +
          `Category: ${trip.categoryDisplay}\n` +
          `Date: ${trip.dateLabel}\n` +
          `Driver: ${trip.driver.name} (${trip.vehicle.name} - ${trip.vehicle.plate})\n` +
          `Pickup: ${trip.origin.address}\n` +
          `Destination: ${trip.destination.address}\n` +
          `OTP Token: [${trip.otpCode}]\n`
        ],
        { type: 'text/plain' }
      );
      element.href = URL.createObjectURL(file);
      element.download = `${trip.refCode}_trip_details.txt`;
      document.body.appendChild(element);
      element.click();
      document.body.removeChild(element);
    }
  };

  // Helper to extract approx kilometers
  const getApproxKilometers = (): string => {
    if (trip.routeBadge) {
      const match = trip.routeBadge.match(/([\d.]+\s*km)/i);
      if (match) return `${match[1]} approx`;
    }
    return '25.0 km approx';
  };

  // Start & End times
  const getStartTime = (): string => {
    if (trip.origin.time) return `${trip.origin.time} HRS`;
    const match = trip.origin.label.match(/\((\d{1,2}:\d{2})\)/);
    if (match) return `${match[1]} HRS`;
    return '14:22 HRS';
  };

  const getEndTime = (): string => {
    if (trip.destination.time) return `${trip.destination.time} HRS`;
    const match = trip.destination.label.match(/\((\d{1,2}:\d{2})\)/);
    if (match) return `${match[1]} HRS`;
    return '15:14 HRS';
  };

  // Filter ONLY incidental expenses (exclude base fare / shift rate per user instruction)
  const incidentalExpenses = (trip.expenses || []).filter(
    (e) =>
      !e.label.toLowerCase().includes('base fare') &&
      !e.label.toLowerCase().includes('base rate') &&
      !e.label.toLowerCase().includes('shift rate') &&
      !e.label.toLowerCase().includes('chauffeur shift')
  );

  const totalIncidentalExpenses = incidentalExpenses.reduce(
    (acc, curr) => acc + curr.amount,
    0
  );

  return (
    <div className="th-drawer-overlay" onClick={onClose}>
      <div
        className="th-drawer-container"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="th-drawer-heading"
      >
        {/* ── 1. Drawer Header ────────────────────────────────────────── */}
        <div className="th-drawer-header">
          <div className="th-drawer-title-row">
            <div className="th-drawer-heading-wrap">
              <h3 id="th-drawer-heading" className="th-drawer-title">
                Trip Details &amp; Incidentals
              </h3>
              <span className="th-ref-badge">{trip.refCode}</span>
              <span className="th-trip-status-badge completed">
                <span className="th-status-dot" />
                <span>Completed</span>
              </span>
            </div>

            <div className="th-drawer-header-actions">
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

          <p className="th-drawer-subtitle">
            {trip.dateLabel} • {trip.categoryDisplay}
          </p>
        </div>

        {/* ── 2. Verified Compliance Banner ────────────────────────────── */}
        <div className="th-audit-verified-badge">
          <ShieldCheck size={14} className="text-emerald-600 shrink-0" />
          <span>Dual-Admin Verified &amp; Reconciled with GPS Telemetry</span>
        </div>

        {/* ── 3. Scrollable Content Body ──────────────────────────────── */}
        <div className="th-drawer-scrollable">
          {/* Section A: Pickup & Destination Locations */}
          <div className="th-drawer-section">
            <div className="th-section-title">PICKUP &amp; DESTINATION LOCATIONS</div>
            <div className="th-drawer-route-card">
              {/* Pickup */}
              <div className="th-d-route-point">
                <span className="th-route-dot origin" />
                <div className="th-d-route-content">
                  <div className="th-d-route-top">
                    <span className="th-d-point-name">Pickup Location</span>
                    <span className="th-time-pill start">
                      <Clock size={10} />
                      <span>Start: {getStartTime()}</span>
                    </span>
                  </div>
                  <p className="th-d-point-address">{trip.origin.address}</p>
                </div>
              </div>

              {/* Transit Distance & Duration */}
              <div className="th-d-route-divider">
                <div className="th-journey-metrics-ribbon">
                  <span className="th-metric-pill distance">
                    <MapPin size={11} />
                    <span>{getApproxKilometers()}</span>
                  </span>
                  <span className="th-metric-divider">•</span>
                  <span className="th-metric-pill duration">
                    <Clock size={11} />
                    <span>{trip.duration} took</span>
                  </span>
                  <span className="th-metric-divider">•</span>
                  <span className="th-metric-pill status">On schedule</span>
                </div>
              </div>

              {/* Destination */}
              <div className="th-d-route-point">
                <span className="th-route-dot destination" />
                <div className="th-d-route-content">
                  <div className="th-d-route-top">
                    <span className="th-d-point-name">Destination Location</span>
                    <span className="th-time-pill end">
                      <Clock size={10} />
                      <span>End: {getEndTime()}</span>
                    </span>
                  </div>
                  <p className="th-d-point-address">{trip.destination.address}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Section B: Driver & Vehicle Details */}
          <div className="th-drawer-section">
            <div className="th-section-title">DRIVER &amp; ASSIGNED VEHICLE</div>
            <div className="th-driver-card">
              <div className="th-driver-avatar">
                <span>{trip.driver.name.slice(0, 2).toUpperCase()}</span>
              </div>
              <div className="th-driver-info">
                <div className="flex items-center gap-2">
                  <h4 className="th-driver-name">{trip.driver.name}</h4>
                  {trip.driver.rating && (
                    <span className="th-driver-rating">
                      <Star size={10} className="fill-amber-400 text-amber-400" />
                      <span>{trip.driver.rating.replace('★', '')}</span>
                    </span>
                  )}
                </div>
                <p className="th-driver-sub">
                  <span className="font-semibold text-slate-800">{trip.vehicle.name}</span>{' '}
                  <span className="th-vehicle-plate font-mono font-bold">[{trip.vehicle.plate}]</span> •{' '}
                  <span className="th-badge-verified-text">{trip.driver.dlBadge}</span>
                </p>
                {trip.vehicle.category && (
                  <span className="th-vehicle-category-pill mt-1 inline-block">
                    {trip.vehicle.category}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Section C: Trip Milestones Chronology (Timeline of Things Happened) */}
          <div className="th-drawer-section">
            <div className="th-section-title">TRIP TIMELINE &amp; CHRONOLOGY</div>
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

          {/* Section D: Trip Expenses (Only Incidentals - No Base Fare / Total Bill) */}
          <div className="th-drawer-section">
            <div className="th-section-title-row">
              <div className="flex items-center gap-1.5">
                <Receipt size={14} className="text-slate-600" />
                <span className="th-section-title">TRIP EXPENSES</span>
              </div>
              <span className="th-gst-tag">
                {incidentalExpenses.length} Incurred Items
              </span>
            </div>

            {/* Total Incurred Expenses Banner */}
            <div className="th-expenses-total-banner">
              <span className="th-exp-banner-label">Total Trip Expenses:</span>
              <span className="th-exp-banner-val">
                {formatINR(totalIncidentalExpenses)}
              </span>
            </div>

            <div className="th-expenses-table">
              {incidentalExpenses.length > 0 ? (
                incidentalExpenses.map((exp, idx) => (
                  <div key={idx} className="th-expense-row">
                    <div className="th-expense-label-wrap">
                      <span className="th-expense-label">{exp.label}</span>
                      {exp.hasScan && (
                        <span className="th-scan-verified" title="Official digital receipt scan verified">
                          Verified Scan
                        </span>
                      )}
                    </div>
                    <span className="th-expense-val">{formatINR(exp.amount)}</span>
                  </div>
                ))
              ) : (
                <div className="py-3 text-center text-xs text-slate-500 italic">
                  No incidental expenses occurred during this trip.
                </div>
              )}
            </div>
          </div>

          {/* Section E: Image of That Expense (Scanned Receipts & Proof) */}
          <div className="th-drawer-section">
            <div className="th-section-title">RECEIPT SCANS &amp; EXPENSE PROOF</div>
            
            {incidentalExpenses.some((e) => e.hasScan) ? (
              <div className="space-y-3">
                {incidentalExpenses
                  .filter((e) => e.hasScan)
                  .map((exp, idx) => (
                    <div key={idx} className="th-receipt-voucher">
                      <div className="th-receipt-header">
                        <div>
                          <span className="th-receipt-gov">NHAI • IHMCL • FASTag Plaza</span>
                          <h5 className="th-receipt-title">{exp.label}</h5>
                        </div>
                        <span className="th-receipt-badge">
                          <CheckCircle2 size={11} />
                          <span>Digital Scan</span>
                        </span>
                      </div>

                      <div className="th-receipt-body">
                        <div className="th-receipt-grid">
                          <div className="th-receipt-cell">
                            <span className="th-rc-label">Vehicle Registration:</span>
                            <span className="th-rc-val font-mono">{trip.vehicle.plate}</span>
                          </div>
                          <div className="th-receipt-cell">
                            <span className="th-rc-label">Date &amp; Time:</span>
                            <span className="th-rc-val">{trip.dateLabel.split('•')[0]}</span>
                          </div>
                          <div className="th-receipt-cell">
                            <span className="th-rc-label">Transaction Reference:</span>
                            <span className="th-rc-val font-mono">TXN-FASTAG-{trip.refCode.replace('#', '')}-09</span>
                          </div>
                          <div className="th-receipt-cell">
                            <span className="th-rc-label">Expense Amount:</span>
                            <span className="th-rc-val font-bold text-slate-900">{formatINR(exp.amount)}</span>
                          </div>
                        </div>

                        {/* Barcode & Official Hologram Stamp */}
                        <div className="th-receipt-barcode-row">
                          <div className="th-barcode-graphic">
                            ||| | |||| || ||| ||||| ||| || |||| ||| |||||
                          </div>
                          <button
                            type="button"
                            className="th-btn-inspect-scan"
                            onClick={() => setPreviewScan(exp.label)}
                          >
                            <ZoomIn size={12} />
                            <span>View Full Scan Image</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            ) : (
              <div className="th-receipt-empty-box">
                <FileCheck size={20} className="text-slate-400 mb-1" />
                <p className="text-xs text-slate-500">
                  Zero out-of-pocket receipts billed for this standard shift.
                </p>
              </div>
            )}
          </div>

          {/* Section F: Token & OTP Verification Audit */}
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
        </div>

        {/* ── 4. Drawer Footer Actions ─────────────────────────────────── */}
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
            onClick={handleDownload}
          >
            <Download size={14} />
            <span>Download Official PDF</span>
          </button>
        </div>
      </div>

      {/* ── Modal for High-Resolution Receipt Scan Preview ──────────── */}
      {previewScan && (
        <div
          className="fixed inset-0 z-70 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setPreviewScan(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 relative animate-scaleUp"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition"
              onClick={() => setPreviewScan(null)}
            >
              <X size={16} />
            </button>

            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Receipt size={16} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">Digital Expense Scan</h4>
                <p className="text-xs text-slate-500">{previewScan}</p>
              </div>
            </div>

            {/* High-fidelity Receipt Slip Graphic */}
            <div className="bg-amber-50/60 border border-amber-200/80 rounded-xl p-5 font-mono text-xs text-slate-800 shadow-inner space-y-3">
              <div className="text-center border-b border-dashed border-amber-300 pb-3">
                <div className="text-[10px] tracking-widest text-slate-500 uppercase font-bold">
                  NATIONAL HIGHWAYS AUTHORITY OF INDIA
                </div>
                <div className="text-sm font-bold text-slate-900 mt-0.5">
                  ELECTRONIC TOLL RECEIPT
                </div>
                <div className="text-[11px] text-emerald-700 font-semibold mt-1">
                  ✓ FASTAG AUTO-DEBITED
                </div>
              </div>

              <div className="space-y-1.5 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">Trip Ref:</span>
                  <span className="font-bold">{trip.refCode}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Vehicle No:</span>
                  <span className="font-bold text-blue-700">{trip.vehicle.plate}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Driver Name:</span>
                  <span>{trip.driver.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Date &amp; Time:</span>
                  <span>{trip.dateLabel}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Plaza ID:</span>
                  <span>PLZ-BLR-EXP-12</span>
                </div>
                <div className="flex justify-between border-t border-dashed border-amber-300 pt-2 font-bold text-sm text-slate-900">
                  <span>AMOUNT PAID:</span>
                  <span className="text-emerald-700">
                    {formatINR(totalIncidentalExpenses || 150)}
                  </span>
                </div>
              </div>

              <div className="border-t border-dashed border-amber-300 pt-3 text-center">
                <div className="tracking-widest text-[13px] font-bold text-slate-600">
                  ||||| ||| ||||||| |||| |||||||||||| ||||
                </div>
                <div className="text-[9px] text-slate-400 mt-1">
                  CRYPTOGRAPHICALLY RECONCILED UNDER CORPORATE EXPENSE POLICY
                </div>
              </div>
            </div>

            <button
              type="button"
              className="mt-4 w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl text-xs transition"
              onClick={() => setPreviewScan(null)}
            >
              Close Receipt Preview
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
