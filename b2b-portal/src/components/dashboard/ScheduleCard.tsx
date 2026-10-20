import React, { useState } from 'react';
import { Calendar, ChevronRight, MapPin } from 'lucide-react';

export interface ScheduledRide {
  id: string;
  time: string;
  title: string;
  category: string;
  pickupLocation: string;
  status: string;
}

const SCHEDULED_RIDES: ScheduledRide[] = [
  {
    id: 'SCH-101',
    time: '16:30',
    title: 'John Doe • Executive Sedan',
    category: 'Executive Sedan',
    pickupLocation: 'HQ Campus (Scheduled)',
    status: 'Confirmed Driver Assigned',
  },
  {
    id: 'SCH-102',
    time: '18:00',
    title: 'Airport Shuttle • 7-Seater Innova',
    category: 'Premium MPV',
    pickupLocation: 'Client Site Gate 3',
    status: 'Routing Optimization Active',
  },
  {
    id: 'SCH-103',
    time: '21:15',
    title: 'Late Shift Ops Team • Executive Hatch',
    category: 'Executive Hatchback',
    pickupLocation: 'Central Office',
    status: 'Chauffeur Standby',
  },
];

export const ScheduleCard: React.FC = () => {
  const [selectedRide, setSelectedRide] = useState<ScheduledRide | null>(null);

  return (
    <div id="schedule-section" className="surface-card p-5" aria-label="Today's Schedule">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
            <Calendar size={15} />
          </div>
          <h3 className="font-bold text-sm text-slate-900">Today's Schedule</h3>
        </div>
        <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
          4 Rides
        </span>
      </div>

      {/* Rides List */}
      <div className="divide-y divide-slate-100">
        {SCHEDULED_RIDES.map((ride) => (
          <div
            key={ride.id}
            onClick={() => setSelectedRide(ride)}
            className="py-2.5 flex items-center justify-between cursor-pointer hover:bg-slate-50/80 rounded-xl px-1.5 transition"
            role="button"
            tabIndex={0}
          >
            <div className="flex items-center gap-3">
              <span className="px-2 py-1 bg-blue-50 border border-blue-100 text-blue-700 font-mono font-bold text-xs rounded-lg shrink-0">
                {ride.time}
              </span>
              <div>
                <p className="text-xs font-bold text-slate-900 leading-snug">{ride.title}</p>
                <p className="text-[11px] text-slate-500 flex items-center gap-1">
                  <MapPin size={10} className="text-slate-400" />
                  <span>Pickup: {ride.pickupLocation}</span>
                </p>
              </div>
            </div>

            <ChevronRight size={14} className="text-slate-400 shrink-0" />
          </div>
        ))}
      </div>

      {/* Ride Details Mini Modal */}
      {selectedRide && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-sm w-full p-5 text-left">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-3">
              <h4 className="font-bold text-sm text-slate-900">Schedule Details ({selectedRide.id})</h4>
              <span className="text-xs font-mono font-bold px-2 py-0.5 bg-blue-50 text-blue-700 rounded-md">
                {selectedRide.time}
              </span>
            </div>
            <div className="space-y-2 text-xs mb-4">
              <p className="font-bold text-slate-800">{selectedRide.title}</p>
              <p className="text-slate-500">Category: <strong className="text-slate-700">{selectedRide.category}</strong></p>
              <p className="text-slate-500">Pickup: <strong className="text-slate-700">{selectedRide.pickupLocation}</strong></p>
              <p className="text-slate-500">Status: <strong className="text-emerald-600">{selectedRide.status}</strong></p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedRide(null)}
              className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl transition"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ScheduleCard;
