import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  MapPin,
  Car,
  Phone,
  Star,
  CheckCircle2,
  ArrowRight,
  User,
  ShieldCheck,
} from 'lucide-react';

export interface ScheduledRide {
  id: string;
  tripCode: string;
  pickupTime: string;
  timeRemaining?: string;
  pickupLocation: string;
  pickupLandmark?: string;
  dropLocation: string;
  dropLandmark?: string;
  driver: {
    name: string;
    phone: string;
    rating: number;
    avatarUrl?: string;
    tier?: string;
  };
  car: {
    model: string;
    category: string;
    plateNumber: string;
  };
  status: 'Confirmed' | 'En Route' | 'On Standby' | 'Scheduled';
  statusLabel: string;
  passengerInfo?: string;
}

export interface ScheduleCardProps {
  onCallDriver?: (name: string, phone: string) => void;
}

const SCHEDULED_RIDES: ScheduledRide[] = [
  {
    id: 'SCH-101',
    tripCode: '#TRP-8501',
    pickupTime: '16:30',
    timeRemaining: 'In 1 hr 20m',
    pickupLocation: 'HQ Campus, Gate 2',
    pickupLandmark: 'Executive Pick-up Bay',
    dropLocation: 'Whitefield Tech Hub, Phase 2',
    dropLandmark: 'Tower C Visitor Portico',
    driver: {
      name: 'Suresh Gowda',
      phone: '+91 98451 22345',
      rating: 4.9,
      avatarUrl:
        'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=80',
      tier: 'HireD Tier-1 Executive Chauffeur',
    },
    car: {
      model: 'Toyota Innova Crysta',
      category: 'Premium MPV',
      plateNumber: 'KA 05 MN 3310',
    },
    status: 'Confirmed',
    statusLabel: 'Confirmed & Driver Assigned',
    passengerInfo: 'Dr. Vikram Rao (Chief Architect)',
  },
  {
    id: 'SCH-102',
    tripCode: '#TRP-8504',
    pickupTime: '18:00',
    timeRemaining: 'In 2 hrs 50m',
    pickupLocation: 'Main Office Campus',
    pickupLandmark: 'North Wing Reception',
    dropLocation: 'BLR International Airport T1',
    dropLandmark: 'Departures Ramp 4',
    driver: {
      name: 'Ramesh Kumar',
      phone: '+91 98452 33456',
      rating: 4.85,
      avatarUrl:
        'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100&auto=format&fit=crop&q=80',
      tier: 'Airport Transit Specialist',
    },
    car: {
      model: 'Toyota Etios',
      category: 'Executive Sedan',
      plateNumber: 'KA 01 MJ 7721',
    },
    status: 'En Route',
    statusLabel: 'Chauffeur En Route to Staging',
    passengerInfo: 'Engineering Delegation (4 Pax)',
  },
  {
    id: 'SCH-103',
    tripCode: '#TRP-8512',
    pickupTime: '20:15',
    timeRemaining: 'In 5 hrs 05m',
    pickupLocation: 'The Oberoi Hotel, MG Road',
    pickupLandmark: 'Main Lobby Porch',
    dropLocation: 'CBD Corporate Boardroom, Residency Rd',
    dropLandmark: 'Executive Tower 1',
    driver: {
      name: 'Manoj Patil',
      phone: '+91 98453 44567',
      rating: 4.95,
      avatarUrl:
        'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=100&auto=format&fit=crop&q=80',
      tier: 'VIP Protocol Chauffeur',
    },
    car: {
      model: 'Mercedes-Benz E-Class',
      category: 'Luxury Business Sedan',
      plateNumber: 'KA 03 MX 0099',
    },
    status: 'On Standby',
    statusLabel: 'On Standby at Staging Area',
    passengerInfo: 'Marcus Vance (Board Member)',
  },
  {
    id: 'SCH-104',
    tripCode: '#TRP-8520',
    pickupTime: '22:00',
    timeRemaining: 'Tonight',
    pickupLocation: 'Central Tech Park, Outer Ring Road',
    pickupLandmark: 'Building 4 Lobby',
    dropLocation: 'Indiranagar Metro Station / Hub',
    dropLandmark: 'Exit Gate 2',
    driver: {
      name: 'Anand Verma',
      phone: '+91 98454 55678',
      rating: 4.8,
      avatarUrl:
        'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=100&auto=format&fit=crop&q=80',
      tier: 'Night Operations Specialist',
    },
    car: {
      model: 'Maruti Suzuki Ertiga',
      category: 'Executive MPV',
      plateNumber: 'KA 04 EA 8840',
    },
    status: 'Scheduled',
    statusLabel: 'Scheduled & Vehicle Allocated',
    passengerInfo: 'Late Shift Operations Team (3 Pax)',
  },
];

export const ScheduleCard: React.FC<ScheduleCardProps> = ({ onCallDriver }) => {
  const [selectedRide, setSelectedRide] = useState<ScheduledRide | null>(null);

  return (
    <section
      id="schedule-section"
      className="surface-card"
      aria-label="Today's Transportation Schedule"
    >
      {/* Section Global Header */}
      <div className="surface-card-header">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
            <Calendar size={18} />
          </div>
          <div>
            <h2 className="surface-card-title flex items-center gap-2">
              <span>Today&apos;s Schedule</span>
              <span className="px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-700 text-xs font-bold border border-sky-100">
                {SCHEDULED_RIDES.length} Scheduled Rides
              </span>
            </h2>
          </div>
        </div>

        <span className="text-xs font-semibold text-slate-500 hidden sm:inline-flex items-center gap-1.5">
          <Clock size={13} className="text-slate-400" />
          <span>Dispatch &amp; Rostered Rides for Today</span>
        </span>
      </div>

      {/* Schedule Rides Grid */}
      <div className="schedule-cards-grid">
        {SCHEDULED_RIDES.map((ride) => (
          <article
            key={ride.id}
            className="schedule-ride-card"
            aria-label={`Scheduled ride ${ride.tripCode}`}
          >
            {/* 1. Card Top Bar: Trip Code, Pickup Time, Status */}
            <div className="schedule-ride-header">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold px-2 py-0.5 bg-slate-100 text-slate-800 rounded-md border border-slate-200">
                  {ride.tripCode}
                </span>

                {/* Pickup Time Badge */}
                <div className="flex items-center gap-1 text-xs font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-md border border-sky-200/70">
                  <Clock size={12} className="text-sky-600" />
                  <span>{ride.pickupTime}</span>
                </div>

                {ride.timeRemaining && (
                  <span className="text-[11px] font-semibold text-slate-500 hidden sm:inline">
                    ({ride.timeRemaining})
                  </span>
                )}
              </div>

              {/* Status Badge */}
              {ride.status === 'Confirmed' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <CheckCircle2 size={12} className="text-emerald-600" />
                  <span>Confirmed</span>
                </span>
              )}
              {ride.status === 'En Route' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
                  <span>En Route</span>
                </span>
              )}
              {ride.status === 'On Standby' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                  <ShieldCheck size={12} className="text-blue-600" />
                  <span>On Standby</span>
                </span>
              )}
              {ride.status === 'Scheduled' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-50 text-slate-700 border border-slate-200">
                  <Clock size={12} className="text-slate-500" />
                  <span>Scheduled</span>
                </span>
              )}
            </div>

            {/* 2. Route Details: Pickup & Drop */}
            <div className="schedule-ride-route">
              {/* Pickup Point */}
              <div className="flex items-start gap-2 min-w-0">
                <div className="w-2.5 h-2.5 rounded-full bg-[#3B50F0] ring-3 ring-indigo-100 mt-1 shrink-0" />
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Pickup Location ({ride.pickupTime})
                  </span>
                  <p className="text-xs font-bold text-slate-900 truncate">
                    {ride.pickupLocation}
                  </p>
                  {ride.pickupLandmark && (
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {ride.pickupLandmark}
                    </p>
                  )}
                </div>
              </div>

              {/* Connector line */}
              <div className="route-connector-line ml-1 border-l-2 border-dashed border-slate-200 h-2.5 my-0.5" />

              {/* Drop Destination */}
              <div className="flex items-start gap-2 min-w-0">
                <MapPin size={13} className="text-rose-500 mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Drop Destination
                  </span>
                  <p className="text-xs font-bold text-slate-900 truncate">
                    {ride.dropLocation}
                  </p>
                  {ride.dropLandmark && (
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {ride.dropLandmark}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* 3. Allocation Grid: Driver Assigned & Allocated Car */}
            <div className="schedule-allocation-grid">
              {/* Assigned Driver */}
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative w-8 h-8 rounded-full bg-slate-200 overflow-hidden border border-slate-300 shrink-0">
                  <img
                    src={ride.driver.avatarUrl}
                    alt={`Chauffeur ${ride.driver.name}`}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                  <span className="absolute bottom-0 right-0 w-2 h-2 bg-emerald-500 border border-white rounded-full" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Assigned Driver
                  </span>
                  <div className="flex items-center gap-1 truncate">
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {ride.driver.name}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-amber-500 font-semibold text-[10.5px]">
                      <Star size={10} className="fill-amber-400 text-amber-400" />
                      <span>{ride.driver.rating}</span>
                    </span>
                  </div>
                  {onCallDriver ? (
                    <button
                      type="button"
                      onClick={() => onCallDriver(ride.driver.name, ride.driver.phone)}
                      className="text-[11px] text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-1 mt-0.5 cursor-pointer"
                    >
                      <Phone size={10} />
                      <span>{ride.driver.phone}</span>
                    </button>
                  ) : (
                    <a
                      href={`tel:${ride.driver.phone.replace(/\s+/g, '')}`}
                      className="text-[11px] text-indigo-600 font-semibold flex items-center gap-1 mt-0.5"
                    >
                      <Phone size={10} />
                      <span>{ride.driver.phone}</span>
                    </a>
                  )}
                </div>
              </div>

              {/* Allocated Car */}
              <div className="flex items-center gap-2.5 min-w-0 border-l border-slate-200/80 pl-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 text-[#3B50F0] flex items-center justify-center shrink-0 border border-indigo-100">
                  <Car size={16} />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Allocated Vehicle
                  </span>
                  <p className="text-xs font-bold text-slate-900 truncate">
                    {ride.car.model}
                  </p>
                  <span className="font-mono font-bold px-1.5 py-0.5 bg-white border border-slate-300 rounded text-[10px] text-slate-800 shadow-2xs inline-block mt-0.5">
                    {ride.car.plateNumber}
                  </span>
                </div>
              </div>
            </div>

            {/* 4. Footer: Passenger note & Details action */}
            <div className="schedule-ride-footer">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-600 truncate max-w-[240px]">
                <User size={12} className="text-slate-400 shrink-0" />
                <span className="truncate">{ride.passengerInfo}</span>
              </div>

              <button
                type="button"
                onClick={() => setSelectedRide(ride)}
                className="btn-request-details cursor-pointer shrink-0"
              >
                <span>View Details</span>
                <ArrowRight size={13} />
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Ride Details Modal */}
      {selectedRide && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-5 text-left">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div>
                <span className="font-mono text-xs font-bold text-slate-500">
                  {selectedRide.tripCode}
                </span>
                <h3 className="font-bold text-base text-slate-900">Schedule Details</h3>
              </div>
              <div className="text-right">
                <span className="font-mono text-sm font-bold px-2.5 py-1 bg-sky-50 text-sky-700 rounded-md border border-sky-100">
                  {selectedRide.pickupTime}
                </span>
              </div>
            </div>

            <div className="space-y-3.5 text-xs mb-5">
              {/* Route */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div className="flex items-start gap-2 mb-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-[#3B50F0] mt-1 shrink-0" />
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase">
                      Pickup Point
                    </span>
                    <p className="font-bold text-slate-900">{selectedRide.pickupLocation}</p>
                    {selectedRide.pickupLandmark && (
                      <p className="text-slate-500 text-[11px]">
                        {selectedRide.pickupLandmark}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-2 pt-2 border-t border-slate-200/60">
                  <MapPin size={13} className="text-rose-500 mt-0.5 shrink-0" />
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase">
                      Drop Destination
                    </span>
                    <p className="font-bold text-slate-900">{selectedRide.dropLocation}</p>
                    {selectedRide.dropLandmark && (
                      <p className="text-slate-500 text-[11px]">
                        {selectedRide.dropLandmark}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Driver & Vehicle */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">
                    Assigned Driver
                  </span>
                  <p className="font-bold text-slate-900 mt-0.5">
                    {selectedRide.driver.name}
                  </p>
                  <p className="text-amber-500 font-semibold text-[11px] flex items-center gap-0.5">
                    <Star size={10} className="fill-amber-400" />
                    <span>{selectedRide.driver.rating} &bull; {selectedRide.driver.tier}</span>
                  </p>
                  <p className="text-slate-600 text-[11px] mt-1 font-mono">
                    {selectedRide.driver.phone}
                  </p>
                </div>

                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">
                    Allocated Vehicle
                  </span>
                  <p className="font-bold text-slate-900 mt-0.5">
                    {selectedRide.car.model}
                  </p>
                  <p className="text-slate-500 text-[11px]">{selectedRide.car.category}</p>
                  <span className="font-mono font-bold px-1.5 py-0.5 bg-white border border-slate-300 rounded text-[10px] text-slate-900 inline-block mt-1">
                    {selectedRide.car.plateNumber}
                  </span>
                </div>
              </div>

              {/* Status & Passenger */}
              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">
                    Passenger Info
                  </span>
                  <p className="font-semibold text-slate-800">
                    {selectedRide.passengerInfo}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">
                    Current Status
                  </span>
                  <span className="text-emerald-700 font-bold text-xs">
                    {selectedRide.statusLabel}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedRide(null)}
              className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl transition cursor-pointer"
            >
              Close Details
            </button>
          </div>
        </div>
      )}
    </section>
  );
};

export default ScheduleCard;
