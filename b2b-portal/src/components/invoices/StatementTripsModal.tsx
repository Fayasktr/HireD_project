/**
 * StatementTripsModal.tsx — Responsive pop-up modal displaying the itemized
 * September completed trips and driver-side expenses sheet.
 * Shows agreed base amount, separated toll/parking/other expenses, trip total,
 * and monthly invoice total breakdown at the bottom.
 */
import React, { useState, useMemo } from 'react';
import {
  X,
  CheckCircle2,
  Search,
  Download,
  Printer,
  FileSpreadsheet,
  Receipt,
  CarFront,
} from 'lucide-react';
import type { InvoiceStatement } from './invoicesTypes';
import { downloadTripsCsv, printOrDownloadTaxInvoice } from './invoiceDownloader';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  statement: InvoiceStatement | null;
  companyName?: string;
}

export const StatementTripsModal: React.FC<Props> = ({
  isOpen,
  onClose,
  statement,
  companyName = 'ABC Technologies Pvt Ltd',
}) => {
  const [search, setSearch] = useState('');

  const filteredTrips = useMemo(() => {
    if (!statement) return [];
    if (!search.trim()) return statement.trips;
    const q = search.toLowerCase();
    return statement.trips.filter(
      (t) =>
        t.tripCode.toLowerCase().includes(q) ||
        t.driverName.toLowerCase().includes(q) ||
        t.passengerName.toLowerCase().includes(q) ||
        t.pickup.toLowerCase().includes(q) ||
        t.destination.toLowerCase().includes(q) ||
        t.vehiclePlate.toLowerCase().includes(q) ||
        t.vehicle.toLowerCase().includes(q)
    );
  }, [statement, search]);

  if (!isOpen || !statement) return null;

  return (
    <div className="inv-modal-backdrop" onClick={onClose}>
      <div
        className="inv-modal-box inv-trips-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="trips-modal-title"
      >
        {/* ── Modal Header ────────────────────────────────────────── */}
        <div className="inv-modal-header">
          <div className="inv-modal-header-left">
            <div className="inv-modal-icon-badge">
              <Receipt size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 id="trips-modal-title" className="inv-modal-title">
                  {statement.batchName} Reconciled Completed Trips
                </h3>
                <span className="inv-batch-code-pill">{statement.statementCode}</span>
                <span className="inv-pill-verified">
                  <CheckCircle2 size={11} /> 100% Verified
                </span>
              </div>
              <p className="inv-modal-subtitle">
                Showing {filteredTrips.length} of {statement.reconciledTripsCount} verified corporate journeys with itemized driver expenses
              </p>
            </div>
          </div>

          <div className="inv-modal-header-actions">
            <button
              type="button"
              className="inv-btn-icon-export"
              onClick={() => downloadTripsCsv(statement)}
              title="Download CSV"
            >
              <FileSpreadsheet size={14} />
              <span className="hidden sm:inline">Export CSV</span>
            </button>
            <button
              type="button"
              className="inv-btn-icon-print"
              onClick={() => printOrDownloadTaxInvoice(statement, companyName)}
              title="Print Tax Invoice"
            >
              <Printer size={14} />
              <span className="hidden sm:inline">Print Invoice</span>
            </button>
            <button
              type="button"
              className="inv-modal-close-btn"
              onClick={onClose}
              aria-label="Close modal"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* ── Search & Filter Bar ──────────────────────────────────── */}
        <div className="inv-trips-search-bar">
          <div className="inv-search-wrap flex-1">
            <Search size={14} className="text-slate-400 shrink-0" />
            <input
              type="text"
              placeholder="Search by Trip ID, Chauffeur, Passenger, Route, or Plate..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="inv-search-input"
            />
          </div>
          {search && (
            <button
              type="button"
              className="inv-clear-search-btn"
              onClick={() => setSearch('')}
            >
              Clear
            </button>
          )}
        </div>

        {/* ── Modal Body: Itemized Trips Sheet ─────────────────────── */}
        <div className="inv-modal-body inv-trips-modal-body">
          {filteredTrips.length === 0 ? (
            <div className="inv-trips-empty">
              <CarFront size={36} className="text-slate-300 mb-2" />
              <p className="font-semibold text-slate-700 text-sm">No matching trips found</p>
              <p className="text-xs text-slate-500">Try adjusting your search query</p>
            </div>
          ) : (
            <div className="inv-trips-table-container">
              <table className="inv-trips-table">
                <thead>
                  <tr>
                    <th>Trip ID &amp; Date</th>
                    <th>Passenger &amp; Route</th>
                    <th>Vehicle &amp; Chauffeur</th>
                    <th className="text-right">Agreed Amount</th>
                    <th className="text-right">Toll</th>
                    <th className="text-right">Parking</th>
                    <th className="text-right">Other/Permit</th>
                    <th className="text-right">Total Expenses</th>
                    <th className="text-right">Trip Total</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTrips.map((trip) => (
                    <tr key={trip.id} className="inv-trip-row">
                      {/* Trip ID & Date */}
                      <td className="inv-td-meta">
                        <div className="flex items-center gap-1.5">
                          <span className="inv-trip-code">{trip.tripCode}</span>
                          <span className="inv-otp-pill" title="Passenger Drop OTP Verified">
                            OTP {trip.otp}
                          </span>
                        </div>
                        <div className="inv-trip-date">{trip.date}</div>
                      </td>

                      {/* Passenger & Route */}
                      <td className="inv-td-route">
                        <div className="inv-passenger-name">{trip.passengerName}</div>
                        <div className="inv-route-text">
                          <span className="inv-pickup">{trip.pickup}</span>
                          <span className="inv-route-arrow">→</span>
                          <span className="inv-destination">{trip.destination}</span>
                        </div>
                      </td>

                      {/* Vehicle & Chauffeur */}
                      <td className="inv-td-vehicle">
                        <div className="inv-vehicle-name">{trip.vehicle}</div>
                        <div className="inv-driver-meta">
                          <span>{trip.driverName}</span>
                          <span className="inv-plate-pill">{trip.vehiclePlate}</span>
                        </div>
                      </td>

                      {/* Agreed Base Amount */}
                      <td className="inv-td-amount text-right">
                        <span className="inv-agreed-amount">
                          ₹{trip.agreedBaseAmount.toLocaleString('en-IN')}.00
                        </span>
                        <div className="inv-agreement-tag">Agreed Fare</div>
                      </td>

                      {/* Itemized Driver Expenses */}
                      <td className="inv-td-expense text-right">
                        {trip.expenses.toll > 0 ? (
                          <span className="inv-expense-val toll">
                            ₹{trip.expenses.toll.toLocaleString('en-IN')}.00
                          </span>
                        ) : (
                          <span className="inv-expense-dash">—</span>
                        )}
                      </td>
                      <td className="inv-td-expense text-right">
                        {trip.expenses.parking > 0 ? (
                          <span className="inv-expense-val parking">
                            ₹{trip.expenses.parking.toLocaleString('en-IN')}.00
                          </span>
                        ) : (
                          <span className="inv-expense-dash">—</span>
                        )}
                      </td>
                      <td className="inv-td-expense text-right">
                        {trip.expenses.permitOrOther > 0 ? (
                          <span className="inv-expense-val other">
                            ₹{trip.expenses.permitOrOther.toLocaleString('en-IN')}.00
                          </span>
                        ) : (
                          <span className="inv-expense-dash">—</span>
                        )}
                      </td>

                      {/* Total Driver Expenses */}
                      <td className="inv-td-total-exp text-right">
                        <span className="inv-driver-exp-total">
                          ₹{trip.totalExpenses.toLocaleString('en-IN')}.00
                        </span>
                        {trip.expenses.details && (
                          <div className="inv-expense-details-hint" title={trip.expenses.details}>
                            {trip.expenses.details}
                          </div>
                        )}
                      </td>

                      {/* Total Trip Amount */}
                      <td className="inv-td-trip-total text-right">
                        <span className="inv-trip-final-total">
                          ₹{trip.tripTotal.toLocaleString('en-IN')}.00
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ── Monthly Invoice Total Breakdown (Bottom Sticky) ──────── */}
        <div className="inv-modal-footer-breakdown">
          <div className="inv-breakdown-stats-grid">
            <div className="inv-breakdown-stat-item">
              <span className="inv-bstat-label">Agreed Fares Total:</span>
              <span className="inv-bstat-val">
                ₹{statement.breakdown.baseFare.toLocaleString('en-IN')}.00
              </span>
            </div>
            <div className="inv-breakdown-stat-item">
              <span className="inv-bstat-label">Total Tolls:</span>
              <span className="inv-bstat-val">
                ₹{statement.breakdown.tollTotal.toLocaleString('en-IN')}.00
              </span>
            </div>
            <div className="inv-breakdown-stat-item">
              <span className="inv-bstat-label">Total Parking:</span>
              <span className="inv-bstat-val">
                ₹{statement.breakdown.parkingTotal.toLocaleString('en-IN')}.00
              </span>
            </div>
            <div className="inv-breakdown-stat-item">
              <span className="inv-bstat-label">Total Driver Expenses:</span>
              <span className="inv-bstat-val text-amber-700 font-bold">
                ₹{statement.breakdown.tollsParking.toLocaleString('en-IN')}.00
              </span>
            </div>
            <div className="inv-breakdown-stat-item grand-total">
              <span className="inv-bstat-label">Monthly Invoice Total:</span>
              <span className="inv-bstat-val grand">
                {statement.netTotalFormatted}
              </span>
            </div>
          </div>

          <div className="inv-modal-footer-btn-row">
            <button
              type="button"
              className="inv-btn-export"
              onClick={() => downloadTripsCsv(statement)}
            >
              <Download size={13} />
              <span>Download Expense Sheet (CSV)</span>
            </button>
            <button
              type="button"
              className="inv-btn-wire"
              onClick={() => printOrDownloadTaxInvoice(statement, companyName)}
            >
              <Printer size={13} />
              <span>Download / Print Tax Invoice</span>
            </button>
            <button
              type="button"
              className="inv-btn-close-modal"
              onClick={onClose}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
