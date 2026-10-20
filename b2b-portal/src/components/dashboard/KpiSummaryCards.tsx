import React from 'react';
import {
  Car,
  Hourglass,
  Calendar,
  IndianRupee,
  ChevronRight,
  Clock,
  ShieldCheck,
} from 'lucide-react';

export interface KpiSummaryCardsProps {
  onCardClick?: (sectionId: string) => void;
}

export const KpiSummaryCards: React.FC<KpiSummaryCardsProps> = ({ onCardClick }) => {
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

  return (
    <section className="kpi-cards-grid" aria-label="Key Operational Performance Indicators">
      {/* KPI 1: Active Trips */}
      <div
        className="kpi-card cursor-pointer"
        onClick={() => scrollTo('active-journeys-section')}
        role="button"
        tabIndex={0}
      >
        <div>
          <div className="kpi-top-row">
            <div className="kpi-icon-container bg-indigo-50 text-[#3B50F0]">
              <Car size={20} />
            </div>
            {/* Live Green Pulsing Indicator */}
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Live</span>
            </div>
          </div>

          <div className="kpi-title">Active Trips</div>
          <div className="kpi-metric-row">
            <span className="kpi-big-value">2</span>
            <span className="kpi-highlight-tag text-emerald-600">In Transit</span>
          </div>
          <p className="kpi-desc">Passengers currently on road</p>
        </div>

        <div className="kpi-footer-row">
          <span>Avg ETA: 14 mins</span>
          <ChevronRight size={14} className="text-slate-400" />
        </div>
      </div>

      {/* KPI 2: Pending Requests */}
      <div
        className="kpi-card cursor-pointer"
        onClick={() => scrollTo('requests-section')}
        role="button"
        tabIndex={0}
      >
        <div>
          <div className="kpi-top-row">
            <div className="kpi-icon-container bg-amber-50 text-amber-600">
              <Hourglass size={20} />
            </div>
            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200/60 text-[10.5px] font-bold">
              Action Required
            </span>
          </div>

          <div className="kpi-title">Pending Requests</div>
          <div className="kpi-metric-row">
            <span className="kpi-big-value">1</span>
            <span className="kpi-highlight-tag text-amber-600">Awaiting Dispatch</span>
          </div>
          <p className="kpi-desc">Submitted to HireD Ops desk</p>
        </div>

        <div className="kpi-footer-row">
          <span className="flex items-center gap-1">
            <Clock size={12} className="text-amber-500" />
            <span>Median triage &lt; 4m</span>
          </span>
          <ChevronRight size={14} className="text-slate-400" />
        </div>
      </div>

      {/* KPI 3: Scheduled Today */}
      <div
        className="kpi-card cursor-pointer"
        onClick={() => scrollTo('schedule-section')}
        role="button"
        tabIndex={0}
      >
        <div>
          <div className="kpi-top-row">
            <div className="kpi-icon-container bg-sky-50 text-sky-600">
              <Calendar size={20} />
            </div>
            <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200/60 text-[10.5px] font-bold">
              4 Upcoming
            </span>
          </div>

          <div className="kpi-title">Scheduled Today</div>
          <div className="kpi-metric-row">
            <span className="kpi-big-value">4</span>
            <span className="kpi-highlight-tag text-slate-600 font-semibold">Reserved Slots</span>
          </div>
          <p className="kpi-desc">Pickups planned for today</p>
        </div>

        <div className="kpi-footer-row">
          <span>Next departure at 16:30</span>
          <ChevronRight size={14} className="text-slate-400" />
        </div>
      </div>

      {/* KPI 4: Month-to-Date Billing */}
      <div
        className="kpi-card cursor-pointer"
        onClick={() => scrollTo('billing-section')}
        role="button"
        tabIndex={0}
      >
        <div>
          <div className="kpi-top-row">
            <div className="kpi-icon-container bg-emerald-50 text-emerald-600">
              <IndianRupee size={20} />
            </div>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60 text-[10.5px] font-bold flex items-center gap-0.5">
              <ShieldCheck size={11} />
              <span>Verified</span>
            </span>
          </div>

          <div className="kpi-title">Month-to-Date Billing</div>
          <div className="kpi-metric-row">
            <span className="kpi-big-value">₹42,500.00</span>
          </div>
          <p className="kpi-desc">September Statement (18 Trips)</p>
        </div>

        <div className="kpi-footer-row">
          <span className="text-emerald-700 font-medium">Dual-Admin Verified</span>
          <ChevronRight size={14} className="text-slate-400" />
        </div>
      </div>
    </section>
  );
};

export default KpiSummaryCards;
