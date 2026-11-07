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
        <span className="th-kpi-label">Total Reconciled</span>
        <div className="th-kpi-val-row">
          <span className="th-kpi-value">{stats.totalReconciled}</span>
        </div>
      </div>
      <div className="th-kpi-icon blue">
        <CreditCard size={16} />
      </div>
    </div>

    {/* Verified via OTP */}
    <div className="th-kpi-card">
      <div className="th-kpi-body">
        <span className="th-kpi-label">Verified via OTP</span>
        <div className="th-kpi-val-row">
          <span className="th-kpi-value">{stats.otpVerifiedPct}%</span>
        </div>
      </div>
      <div className="th-kpi-icon green">
        <CheckCircle2 size={16} />
      </div>
    </div>

    {/* Avg. Trip Duration */}
    <div className="th-kpi-card">
      <div className="th-kpi-body">
        <span className="th-kpi-label">Avg. Duration</span>
        <div className="th-kpi-val-row">
          <span className="th-kpi-value">{stats.avgDurationMins} mins</span>
        </div>
      </div>
      <div className="th-kpi-icon cyan">
        <Clock size={16} />
      </div>
    </div>

    {/* Tolls & Out-of-Pocket */}
    <div className="th-kpi-card">
      <div className="th-kpi-body">
        <span className="th-kpi-label">Tolls &amp; Expenses</span>
        <div className="th-kpi-val-row">
          <span className="th-kpi-value">{stats.tollsTotal}</span>
        </div>
      </div>
      <div className="th-kpi-icon amber">
        <Receipt size={16} />
      </div>
    </div>
  </div>
);
