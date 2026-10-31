/**
 * InvoicesKpiCards — Compact, responsive KPI cards in the royal violet brand palette.
 * Low vertical profile, narrow mobile friendly layout.
 */
import React from 'react';
import { Receipt, CheckCircle2, FileText, Landmark, Clock, ArrowUpRight } from 'lucide-react';
import type { InvoicesStats } from './invoicesTypes';

interface Props {
  stats: InvoicesStats;
  onOpenSeptemberTrips?: () => void;
}

export const InvoicesKpiCards: React.FC<Props> = ({ stats, onOpenSeptemberTrips }) => {
  const hasTotal = stats.monthlyTotal && stats.monthlyTotal !== '—' && stats.monthlyTotal !== '₹0.00';
  const hasTrips = stats.completedTripsCount > 0;

  return (
    <div className="inv-kpi-grid">
      {/* 1. September Net Total */}
      <div className="inv-kpi-card inv-kpi-card--primary">
        <div className="inv-kpi-head">
          <div className="inv-kpi-icon-box inv-kpi-icon-box--primary">
            <Receipt size={16} />
          </div>
          {hasTotal && (
            <span className="inv-kpi-badge inv-kpi-badge--due">Due in 10 Days</span>
          )}
        </div>
        <div className="inv-kpi-body">
          <span className="inv-kpi-label">{stats.monthlyTotalLabel ? stats.monthlyTotalLabel.toUpperCase() : 'TOTAL INVOICED'}</span>
          <div className="inv-kpi-value">{stats.monthlyTotal || '—'}</div>
        </div>
        <div className="inv-kpi-footer">
          <Clock size={11} className="text-purple-600 shrink-0" />
          <span>{hasTotal ? 'Verified statement total' : 'No statements recorded'}</span>
        </div>
      </div>

      {/* 2. Completed Trips */}
      <div
        className={`inv-kpi-card ${hasTrips ? 'inv-kpi-card--clickable' : ''}`}
        onClick={hasTrips ? onOpenSeptemberTrips : undefined}
        role={hasTrips ? 'button' : undefined}
        tabIndex={hasTrips ? 0 : undefined}
        title={hasTrips ? 'Click to view all September completed trips' : undefined}
      >
        <div className="inv-kpi-head">
          <div className="inv-kpi-icon-box inv-kpi-icon-box--violet">
            <CheckCircle2 size={16} />
          </div>
          {hasTrips && (
            <span className="inv-kpi-badge inv-kpi-badge--violet">
              View All <ArrowUpRight size={11} />
            </span>
          )}
        </div>
        <div className="inv-kpi-body">
          <span className="inv-kpi-label">COMPLETED TRIPS</span>
          <div className="inv-kpi-value">
            {hasTrips ? `${stats.completedTripsCount} Trips` : '—'}
          </div>
        </div>
        <div className="inv-kpi-footer">
          <span className="inv-kpi-dot" />
          <span>{hasTrips ? `${stats.completedTripsCount} verified corporate journeys` : 'No completed trips'}</span>
        </div>
      </div>

      {/* 3. Agreed Base Total */}
      <div className="inv-kpi-card">
        <div className="inv-kpi-head">
          <div className="inv-kpi-icon-box inv-kpi-icon-box--slate">
            <FileText size={16} />
          </div>
          <span className="inv-kpi-badge inv-kpi-badge--slate">Agreement</span>
        </div>
        <div className="inv-kpi-body">
          <span className="inv-kpi-label">AGREED BASE FARES</span>
          <div className="inv-kpi-value">{stats.agreedBaseTotal || '—'}</div>
        </div>
        <div className="inv-kpi-footer">
          <span>Fixed contract agreement rates</span>
        </div>
      </div>

      {/* 4. Driver-Side Expenses */}
      <div className="inv-kpi-card">
        <div className="inv-kpi-head">
          <div className="inv-kpi-icon-box inv-kpi-icon-box--amber">
            <Landmark size={16} />
          </div>
          <span className="inv-kpi-badge inv-kpi-badge--amber">Itemized</span>
        </div>
        <div className="inv-kpi-body">
          <span className="inv-kpi-label">DRIVER-SIDE EXPENSES</span>
          <div className="inv-kpi-value">{stats.driverExpensesTotal || '—'}</div>
        </div>
        <div className="inv-kpi-footer">
          <span>{stats.driverExpensesTotal === '—' ? 'No expenses recorded' : stats.driverExpensesSubtext}</span>
        </div>
      </div>
    </div>
  );
};
