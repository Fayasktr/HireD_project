import React from 'react';
import {
  Calendar,
  ChevronDown,
  Car,
  Clock,
  Compass,
  Radio,
} from 'lucide-react';
import type { ActiveTripsSummaryMetrics } from './activeTripsTypes';
import { formatEtaDuration } from './activeTripsData';

interface SummaryCardProps {
  metrics: ActiveTripsSummaryMetrics;
}

export const ActiveTripsSummaryCard: React.FC<SummaryCardProps> = ({ metrics }) => {
  return (
    <div className="active-trips-summary-card">
      {/* Header */}
      <div className="summary-card-header">
        <div className="summary-card-title">
          <Calendar size={17} color="#6F2794" />
          <span>Active Trips Summary</span>
        </div>

        <button
          type="button"
          onClick={() => alert('Filtering date range: Today')}
          className="toolbar-dropdown-btn"
          style={{ padding: '4px 10px', fontSize: 11.5 }}
        >
          <span>Today</span>
          <ChevronDown size={13} color="#64748B" />
        </button>
      </div>

      {/* 4 Metrics Grid */}
      <div className="summary-metrics-grid">
        {/* Metric 1: Active Trips */}
        <div className="summary-metric-box">
          <div className="metric-icon-box" style={{ backgroundColor: '#ECFDF5', color: '#10B981' }}>
            <Car size={18} />
          </div>
          <div>
            <div className="metric-number">{metrics.activeVehiclesCount}</div>
            <div className="metric-title">Active Trips</div>
            <div className="metric-subtitle">Vehicles currently on road</div>
          </div>
        </div>

        {/* Metric 2: Avg. ETA */}
        <div className="summary-metric-box">
          <div className="metric-icon-box" style={{ backgroundColor: '#F3E8FA', color: '#6F2794' }}>
            <Clock size={18} />
          </div>
          <div>
            <div className="metric-number">{formatEtaDuration(metrics.averageEtaMinutes)}</div>
            <div className="metric-title">Avg. ETA</div>
            <div className="metric-subtitle">Across all active trips</div>
          </div>
        </div>

        {/* Metric 3: Total Distance Left */}
        <div className="summary-metric-box">
          <div className="metric-icon-box" style={{ backgroundColor: '#FEF3C7', color: '#D97706' }}>
            <Compass size={18} />
          </div>
          <div>
            <div className="metric-number">{metrics.totalDistanceLeftKm} km</div>
            <div className="metric-title">Total Distance Left</div>
            <div className="metric-subtitle">Across all trips</div>
          </div>
        </div>

        {/* Metric 4: Fleet Connectivity */}
        <div className="summary-metric-box">
          <div className="metric-icon-box" style={{ backgroundColor: '#F3E8FF', color: '#9333EA' }}>
            <Radio size={18} />
          </div>
          <div>
            <div className="metric-number">{metrics.fleetConnectivity}</div>
            <div className="metric-title">Fleet Connectivity</div>
            <div className="metric-subtitle">All vehicles online</div>
          </div>
        </div>
      </div>
    </div>
  );
};
