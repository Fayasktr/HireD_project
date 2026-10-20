import React, { useEffect } from 'react';
import {
  AlertTriangle,
  Trash2,
  X,
  CarFront,
  Car,
  Users,
  Sparkles,
  Zap,
  Fuel,
  Clock,
  AlertCircle,
} from 'lucide-react';
import type { CompanyVehicle, VehicleCategory, VehicleFuelType, VehicleStatus } from './fleetTypes';

export interface DeleteVehicleModalProps {
  isOpen: boolean;
  vehicle: CompanyVehicle | null;
  onClose: () => void;
  onConfirm: (vehicle: CompanyVehicle) => void;
  isDeleting?: boolean;
}

const getCategoryLabel = (cat: VehicleCategory) => {
  switch (cat) {
    case 'sedan':
      return 'Executive Sedan';
    case 'suv':
      return 'SUV / MUV';
    case 'luxury':
      return 'Luxury / Premium';
    case 'hatchback':
      return 'Hatchback / Compact';
    case 'van':
      return 'Commercial Van';
    default:
      return cat;
  }
};

const renderCategoryIcon = (cat: VehicleCategory) => {
  switch (cat) {
    case 'luxury':
      return <Sparkles size={12} className="text-[#3B50F0]" />;
    case 'van':
      return <Users size={12} className="text-[#3B50F0]" />;
    case 'suv':
      return <Car size={12} className="text-[#3B50F0]" />;
    case 'sedan':
    case 'hatchback':
    default:
      return <CarFront size={12} className="text-[#3B50F0]" />;
  }
};

const getFuelBadge = (fuel: VehicleFuelType) => {
  switch (fuel) {
    case 'electric':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <Zap size={11} className="text-emerald-600" /> EV
        </span>
      );
    case 'cng':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
          CNG
        </span>
      );
    case 'diesel':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
          <Fuel size={11} className="text-amber-600" /> Diesel
        </span>
      );
    case 'petrol':
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
          <Fuel size={11} className="text-blue-600" /> Petrol
        </span>
      );
  }
};

const getStatusBadge = (status: VehicleStatus) => {
  switch (status) {
    case 'available':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          Available
        </span>
      );
    case 'on_trip':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
          <Clock size={11} className="text-blue-500" />
          On Trip
        </span>
      );
    default:
      return null;
  }
};

export const DeleteVehicleModal: React.FC<DeleteVehicleModalProps> = ({
  isOpen,
  vehicle,
  onClose,
  onConfirm,
  isDeleting = false,
}) => {
  // Close modal on Escape key press
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isDeleting, onClose]);

  if (!isOpen || !vehicle) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-vehicle-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDeleting) {
          onClose();
        }
      }}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200/90 max-w-md w-full overflow-hidden text-left transition-all animate-in zoom-in-95 duration-150"
        style={{
          boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.25)',
        }}
      >
        {/* Subtle destructive top stripe */}
        <div className="h-1.5 w-full bg-gradient-to-r from-rose-500 via-rose-600 to-red-600" />

        <div className="p-5 sm:p-6">
          {/* Header Row */}
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-rose-50 border border-rose-200/80 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle size={22} strokeWidth={2.2} />
              </div>
              <div>
                <h3
                  id="delete-vehicle-modal-title"
                  className="text-base sm:text-lg font-bold text-slate-900 leading-tight"
                >
                  Delete Vehicle from Fleet
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Confirm permanent removal from company roster
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={isDeleting}
              className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition disabled:opacity-50"
              aria-label="Close dialog"
            >
              <X size={18} />
            </button>
          </div>

          {/* Vehicle Snapshot Details Card */}
          <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/80 mb-4 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  Vehicle Details
                </p>
                <h4
                  className="font-bold text-slate-900 text-sm sm:text-base truncate mt-0.5"
                  title={vehicle.makeAndModel}
                >
                  {vehicle.makeAndModel}
                </h4>
              </div>

              {getStatusBadge(vehicle.status)}
            </div>

            {/* Indian HSRP License Plate */}
            <div className="pt-0.5">
              <div
                className="hsrp-plate"
                title="High Security Registration Plate (HSRP)"
              >
                <div className="hsrp-plate-strip">
                  <span>IND</span>
                </div>
                <span className="hsrp-plate-number">{vehicle.registrationNumber}</span>
              </div>
            </div>

            {/* Chips Row: Category, Fuel, Transmission */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/60">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-white text-slate-700 border border-slate-200 shadow-2xs">
                {renderCategoryIcon(vehicle.vehicleType)}
                <span>{getCategoryLabel(vehicle.vehicleType)}</span>
              </span>

              {getFuelBadge(vehicle.fuelType)}

              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-white text-slate-700 border border-slate-200 capitalize shadow-2xs">
                {vehicle.transmission}
              </span>

              {vehicle.addedAt && (
                <span className="text-[10.5px] text-slate-400 ml-auto font-medium">
                  Registered {vehicle.addedAt}
                </span>
              )}
            </div>
          </div>

          {/* Destructive Warning Callout */}
          <div className="p-3 bg-rose-50/70 border border-rose-200/70 rounded-xl text-xs text-rose-800 flex items-start gap-2.5 mb-5">
            <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <p className="font-semibold text-rose-900">This action cannot be undone.</p>
              <p className="text-rose-700/90 text-[11.5px] mt-0.5">
                Removing this vehicle unlinks it from company dispatch rosters. Future chauffeur booking requests cannot be assigned to this unit.
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isDeleting}
              className="w-full py-2.5 px-4 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-semibold text-xs rounded-xl transition cursor-pointer shadow-2xs disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={() => onConfirm(vehicle)}
              disabled={isDeleting}
              className="w-full py-2.5 px-4 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer shadow-md shadow-rose-600/25 disabled:opacity-50"
            >
              <Trash2 size={14} />
              <span>{isDeleting ? 'Deleting...' : 'Proceed & Delete'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DeleteVehicleModal;
