import React, { useEffect } from 'react';
import {
  Trash2,
  X,
  CarFront,
  Car,
  Users,
  Sparkles,
  Zap,
  Fuel,
  Clock,
  AlertTriangle,
  Loader2,
  Calendar,
  ShieldAlert,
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
      return <Sparkles size={16} className="text-amber-600" />;
    case 'van':
      return <Users size={16} className="text-blue-600" />;
    case 'suv':
      return <Car size={16} className="text-[#3B50F0]" />;
    case 'sedan':
    case 'hatchback':
    default:
      return <CarFront size={16} className="text-[#3B50F0]" />;
  }
};

const getFuelBadge = (fuel: VehicleFuelType) => {
  switch (fuel) {
    case 'electric':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <Zap size={11} className="text-emerald-600" />
          <span>Electric (EV)</span>
        </span>
      );
    case 'cng':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
          <span>CNG</span>
        </span>
      );
    case 'diesel':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
          <Fuel size={11} className="text-amber-600" />
          <span>Diesel</span>
        </span>
      );
    case 'petrol':
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
          <Fuel size={11} className="text-blue-600" />
          <span>Petrol</span>
        </span>
      );
  }
};

const getStatusBadge = (status: VehicleStatus) => {
  switch (status) {
    case 'available':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-2xs">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span>Available</span>
        </span>
      );
    case 'on_trip':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 shadow-2xs">
          <Clock size={11} className="text-blue-600" />
          <span>On Trip</span>
        </span>
      );
    default:
      return null;
  }
};

const formatRegisteredDate = (dateStr?: string) => {
  if (!dateStr) return null;
  try {
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      return new Intl.DateTimeFormat('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(d);
    }
  } catch {}
  return dateStr;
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

  const formattedDate = formatRegisteredDate(vehicle.addedAt);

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
        className="bg-white rounded-2xl shadow-2xl border border-slate-200/90 max-w-md w-full overflow-hidden text-left flex flex-col transition-all animate-in zoom-in-95 duration-150"
        style={{
          boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.25)',
        }}
      >
        {/* Header */}
        <div className="px-6 pt-6 pb-4 flex items-start justify-between gap-4 border-b border-slate-100">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center shrink-0 shadow-xs">
              <Trash2 size={20} strokeWidth={2} />
            </div>
            <div>
              <h2
                id="delete-vehicle-modal-title"
                className="text-base sm:text-lg font-bold text-slate-900 tracking-tight"
              >
                Delete Vehicle
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Confirm removal from corporate fleet roster
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center transition disabled:opacity-40 cursor-pointer"
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 flex flex-col gap-4">
          {/* Active Trip Warning (if on trip) */}
          {vehicle.status === 'on_trip' && (
            <div className="p-3 bg-amber-50/90 border border-amber-200 rounded-xl flex items-start gap-2.5 text-xs text-amber-900">
              <ShieldAlert size={16} className="text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-amber-950">Active Journey in Progress</p>
                <p className="text-amber-800/90 text-[11px] mt-0.5">
                  This vehicle is currently dispatched. Deleting it will decouple real-time tracking for active trips.
                </p>
              </div>
            </div>
          )}

          {/* Vehicle Snapshot Details Card */}
          <div className="bg-slate-50/80 rounded-xl p-4 border border-slate-200/80 flex flex-col gap-3">
            {/* Top row: Icon + Name & Category + Status */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0 shadow-2xs">
                  {renderCategoryIcon(vehicle.vehicleType)}
                </div>
                <div className="min-w-0">
                  <h4
                    className="font-bold text-slate-900 text-sm sm:text-base leading-tight truncate"
                    title={vehicle.makeAndModel}
                  >
                    {vehicle.makeAndModel}
                  </h4>
                  <p className="text-[11.5px] text-slate-500 font-medium mt-0.5">
                    {getCategoryLabel(vehicle.vehicleType)}
                  </p>
                </div>
              </div>

              <div className="shrink-0">
                {getStatusBadge(vehicle.status)}
              </div>
            </div>

            {/* License Plate Row */}
            <div className="pt-0.5 flex items-center justify-between gap-2 flex-wrap">
              <div
                className="hsrp-plate shadow-xs"
                title="High Security Registration Plate (HSRP)"
              >
                <div className="hsrp-plate-strip">
                  <span>IND</span>
                </div>
                <span className="hsrp-plate-number">{vehicle.registrationNumber}</span>
              </div>

              {formattedDate && (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 font-medium">
                  <Calendar size={12} className="text-slate-400" />
                  <span>Added {formattedDate}</span>
                </span>
              )}
            </div>

            {/* Specs Row */}
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200/70">
              {getFuelBadge(vehicle.fuelType)}

              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-white text-slate-700 border border-slate-200 capitalize shadow-2xs">
                {vehicle.transmission}
              </span>
            </div>
          </div>

          {/* Irreversible Caution Notice */}
          <div className="p-3.5 bg-rose-50/60 border border-rose-200/70 rounded-xl text-xs flex items-start gap-3">
            <AlertTriangle size={16} className="text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold text-rose-900">
                This action is permanent and cannot be undone
              </p>
              <p className="text-slate-600 text-[11.5px] leading-relaxed">
                Removing this vehicle unlinks it from corporate dispatch rosters. Future chauffeur booking requests cannot be assigned to this unit.
              </p>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-100 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-xl transition cursor-pointer shadow-2xs disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={() => onConfirm(vehicle)}
            disabled={isDeleting}
            className="px-5 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 active:bg-rose-800 rounded-xl shadow-sm hover:shadow transition flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
          >
            {isDeleting ? (
              <>
                <Loader2 size={13} className="animate-spin" />
                <span>Deleting...</span>
              </>
            ) : (
              <>
                <Trash2 size={13} />
                <span>Delete Vehicle</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DeleteVehicleModal;
