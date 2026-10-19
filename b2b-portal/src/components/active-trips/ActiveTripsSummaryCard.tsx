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

interface SummaryCardProps {
  metrics: ActiveTripsSummaryMetrics;
}

export const ActiveTripsSummaryCard: React.FC<SummaryCardProps> = ({ metrics }) => {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Calendar size={17} className="text-blue-600" />
          <h2 className="font-bold text-slate-900 text-sm">Active Trips Summary</h2>
        </div>

        <button
          type="button"
          onClick={() => alert('Filtering date range: Today')}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition"
        >
          <span>Today</span>
          <ChevronDown size={13} className="text-slate-400" />
        </button>
      </div>

      {/* 4 Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 pt-1">
        {/* Metric 1: Active Trips */}
        <div className="bg-slate-50/70 rounded-xl p-3.5 border border-slate-100 flex flex-col justify-between">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
            <Car size={16} />
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-black text-slate-900 leading-tight">
              {metrics.activeVehiclesCount}
            </p>
            <p className="text-xs font-bold text-slate-800 mt-0.5">Active Trips</p>
            <p className="text-[10px] text-slate-400 mt-0.5">Vehicles currently on road</p>
          </div>
        </div>

        {/* Metric 2: Avg. ETA */}
        <div className="bg-slate-50/70 rounded-xl p-3.5 border border-slate-100 flex flex-col justify-between">
          <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
            <Clock size={16} />
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-black text-slate-900 leading-tight">
              {metrics.averageEtaMinutes} mins
            </p>
            <p className="text-xs font-bold text-slate-800 mt-0.5">Avg. ETA</p>
            <p className="text-[10px] text-slate-400 mt-0.5">Across all active trips</p>
          </div>
        </div>

        {/* Metric 3: Total Distance Left */}
        <div className="bg-slate-50/70 rounded-xl p-3.5 border border-slate-100 flex flex-col justify-between">
          <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center mb-3">
            <Compass size={16} />
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-black text-slate-900 leading-tight">
              {metrics.totalDistanceLeftKm} km
            </p>
            <p className="text-xs font-bold text-slate-800 mt-0.5">Total Distance Left</p>
            <p className="text-[10px] text-slate-400 mt-0.5">Across all trips</p>
          </div>
        </div>

        {/* Metric 4: Fleet Connectivity */}
        <div className="bg-slate-50/70 rounded-xl p-3.5 border border-slate-100 flex flex-col justify-between">
          <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center mb-3">
            <Radio size={16} />
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-black text-slate-900 leading-tight">
              {metrics.fleetConnectivity}
            </p>
            <p className="text-xs font-bold text-slate-800 mt-0.5">Fleet Connectivity</p>
            <p className="text-[10px] text-slate-400 mt-0.5">All vehicles online</p>
          </div>
        </div>
      </div>
    </div>
  );
};
