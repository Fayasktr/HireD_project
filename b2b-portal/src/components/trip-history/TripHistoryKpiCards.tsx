/**
 * TripHistoryKpiCards — SRP: Renders the 4 KPI stat metrics at the top of the page.
 */
import React from 'react';
import { CreditCard, CheckCircle2, Clock, Receipt } from 'lucide-react';
import type { TripHistoryStats } from './tripHistoryTypes';

interface Props {
  stats: TripHistoryStats;
}

export const TripHistoryKpiCards: React.FC<Props> = ({ stats }) => (
  <div className="th-kpi-grid">
    {/* Total Reconciled */}
    <div className="th-kpi-card">
      <div className="th-kpi-body">
        <span className="th-kpi-label">TOTAL RECONCILED</span>
        <div className="th-kpi-val-row">
          <span className="th-kpi-value">{stats.totalReconciled}</span>
        </div>
        <div className="th-kpi-sub">
          <span className="th-kpi-sub-icon">↗</span>
          <span>{stats.tripCount} Trips settled this month</span>
        </div>
      </div>
      <div className="th-kpi-icon blue">
        <CreditCard size={18} />
      </div>
    </div>

    {/* Verified via OTP */}
    <div className="th-kpi-card">
      <div className="th-kpi-body">
        <span className="th-kpi-label">VERIFIED VIA OTP</span>
        <div className="th-kpi-val-row">
          <span className="th-kpi-value">{stats.otpVerifiedPct}%</span>
          <span className="th-kpi-badge green">
            {stats.otpVerifiedCount}/{stats.otpTotalCount} Closed
          </span>
        </div>
        <div className="th-kpi-sub green">
          <span className="th-kpi-sub-icon">✓</span>
          <span>Zero security exceptions</span>
        </div>
      </div>
      <div className="th-kpi-icon green">
        <CheckCircle2 size={18} />
      </div>
    </div>

    {/* Avg. Trip Duration */}
    <div className="th-kpi-card">
      <div className="th-kpi-body">
        <span className="th-kpi-label">AVG. TRIP DURATION</span>
        <div className="th-kpi-val-row">
          <span className="th-kpi-value">{stats.avgDurationMins} mins</span>
        </div>
        <div className="th-kpi-sub">
          <span className="th-kpi-sub-icon">⊘</span>
          <span>Avg. distance {stats.avgDistanceKm} km</span>
        </div>
      </div>
      <div className="th-kpi-icon cyan">
        <Clock size={18} />
      </div>
    </div>

    {/* Tolls & Out-of-Pocket */}
    <div className="th-kpi-card">
      <div className="th-kpi-body">
        <span className="th-kpi-label">TOLLS &amp; OUT-OF-POCKET</span>
        <div className="th-kpi-val-row">
          <span className="th-kpi-value">{stats.tollsTotal}</span>
        </div>
        <div className="th-kpi-sub amber">
          <span className="th-kpi-sub-icon">■</span>
          <span>Audited FASTag receipts attached</span>
        </div>
      </div>
      <div className="th-kpi-icon amber">
        <Receipt size={18} />
      </div>
    </div>
  </div>
);
