import React from 'react';
import {
  Car,
  Hourglass,
  Users,
  ChevronRight,
} from 'lucide-react';
import { useDashboardCounts } from '../../hooks/useDashboardCounts';

export interface KpiSummaryCardsProps {
  onCardClick?: (sectionId: string) => void;
}

export const KpiSummaryCards: React.FC<KpiSummaryCardsProps> = ({ onCardClick }) => {
  const { data: counts } = useDashboardCounts();

  const scrollTo = (id: string) => {
    if (onCardClick) {
      onCardClick(id);
    } else {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  const activeTrips = typeof counts?.activeTripsCount === 'number' ? counts.activeTripsCount : 0;
  const pendingRequests = typeof counts?.pendingRequestsCount === 'number' ? counts.pendingRequestsCount : 0;
  const fleetCount = typeof counts?.fleetCount === 'number' ? counts.fleetCount : 0;

  return (
    <section className="kpi-cards-grid kpi-cards-grid-tri" aria-label="Key Operational Performance Indicators">
      {/* Card 1: Active Trips */}
      <div
        className="kpi-card cursor-pointer"
        onClick={() => scrollTo('active-journeys-section')}
        role="button"
        tabIndex={0}
      >
        <div className="flex items-start justify-between">
          <div className="kpi-icon-container bg-blue-50 text-blue-600">
            <Car size={20} />
          </div>
          <ChevronRight size={16} className="text-slate-400 mt-1" />
        </div>

        <div className="mt-3">
          <div className="kpi-title">Active Trips</div>
          <div className="kpi-big-value">{activeTrips}</div>
          <div className="kpi-status-indicator flex items-center gap-1.5 mt-1 text-xs text-slate-600">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>In transit right now</span>
          </div>
        </div>
      </div>

      {/* Card 2: Pending Requests */}
      <div
        className="kpi-card cursor-pointer"
        onClick={() => scrollTo('requests-section')}
        role="button"
        tabIndex={0}
      >
        <div className="flex items-start justify-between">
          <div className="kpi-icon-container bg-amber-50 text-amber-600">
            <Hourglass size={20} />
          </div>
          <ChevronRight size={16} className="text-slate-400 mt-1" />
        </div>

        <div className="mt-3">
          <div className="kpi-title">Pending Requests</div>
          <div className="kpi-big-value">{pendingRequests}</div>
          <div className="kpi-status-indicator flex items-center gap-1.5 mt-1 text-xs text-slate-600">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            <span>Awaiting review</span>
          </div>
        </div>
      </div>

      {/* Card 3: Active Fleet */}
      <div
        className="kpi-card cursor-pointer"
        onClick={() => scrollTo('schedule-section')}
        role="button"
        tabIndex={0}
      >
        <div className="flex items-start justify-between">
          <div className="kpi-icon-container bg-emerald-50 text-emerald-600">
            <Users size={20} />
          </div>
          <ChevronRight size={16} className="text-slate-400 mt-1" />
        </div>

        <div className="mt-3">
          <div className="kpi-title">Active Fleet</div>
          <div className="kpi-big-value">{fleetCount}</div>
          <div className="kpi-status-indicator flex items-center gap-1.5 mt-1 text-xs text-slate-600">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Registered company vehicles</span>
          </div>
        </div>
      </div>
    </section>
  );
};

export default KpiSummaryCards;
